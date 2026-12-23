-- =============================================================================
-- Payment screenshots: a student pays by UPI or bank, then sends the screenshot
-- with the payment's own number (UTR, UPI or transaction ID).
--
-- A screenshot is easy to fake, so it never marks a fee as paid by itself.
-- Staff compare it with the academy's account; accepting it records the payment
-- through record_payment(), which makes the receipt with that number on it.
--
-- The picture can show bank details, so only the student it belongs to and
-- admin/staff can see it, never view-only logins. The app shrinks it first
-- (usually under 150 KB); 300,000 bytes is the most the database accepts.
-- =============================================================================
create table public.payment_proofs (
  id             uuid primary key default gen_random_uuid(),
  fee_record_id  uuid not null references public.fee_records (id),
  amount         numeric(10,2) not null check (amount > 0),
  mode           public.payment_mode not null default 'upi' check (mode <> 'cash'),
  paid_on        date not null,
  reference      text not null check (reference ~ '^[A-Za-z0-9][A-Za-z0-9_/-]{5,49}$'),
  image          bytea not null check (octet_length(image) <= 300000 and substring(image from 1 for 3) = '\xffd8ff'::bytea), -- JPEG
  status         text not null default 'waiting' check (status in ('waiting', 'accepted', 'rejected')),
  reject_reason  text,
  payment_id     uuid unique references public.payments (id),
  created_by     uuid default auth.uid() references public.profiles (id),
  created_at     timestamptz not null default now(),
  decided_by     uuid references public.profiles (id),
  decided_at     timestamptz,
  constraint accepted_has_payment check ((status = 'accepted') = (payment_id is not null)),
  constraint rejected_has_reason check (status <> 'rejected' or coalesce(length(trim(reject_reason)), 0) > 0)
);
-- One screenshot at a time per fee, so nothing is checked twice.
create unique index payment_proofs_one_waiting on public.payment_proofs (fee_record_id) where status = 'waiting';
create index payment_proofs_status_idx on public.payment_proofs (status, created_at);

alter table public.payment_proofs enable row level security;

create policy "staff read payment proofs" on public.payment_proofs
  for select to authenticated using (public.is_staff());
create policy "student reads own payment proofs" on public.payment_proofs
  for select to authenticated using (
    exists (select 1 from public.fee_records f
             where f.id = fee_record_id and f.student_id = (select public.my_student_id())));

-- Changes only go through the functions below.
revoke all on public.payment_proofs from anon, authenticated;
grant select on public.payment_proofs to authenticated;

-- "4345 1234 5678" and "434512345678" are the same number.
create or replace function public.plain_reference(p_reference text)
returns text
language sql immutable set search_path = ''
as $$
  select nullif(upper(regexp_replace(coalesce(p_reference, ''), '[^A-Za-z0-9]', '', 'g')), '');
$$;

-- Everything except the picture. also_used_on lists other live receipts with the
-- same number: one transfer may cover two children, but it may also be a repeat.
create view public.v_payment_proofs with (security_invoker = true) as
select
  p.id, p.fee_record_id, p.amount, p.mode, p.paid_on, p.reference, p.status, p.reject_reason,
  p.payment_id, p.created_at, p.decided_at,
  f.fee_month,
  f.payable - f.amount_paid as outstanding,
  f.student_id,
  s.student_code,
  s.full_name as student_name,
  (select string_agg(x.receipt_no, ', ' order by x.receipt_no)
     from public.payments x
    where not x.voided
      and x.id is distinct from p.payment_id
      and public.plain_reference(x.reference) = public.plain_reference(p.reference)) as also_used_on
from public.payment_proofs p
join public.fee_records f on f.id = p.fee_record_id
join public.students s on s.id = f.student_id;

revoke all on public.v_payment_proofs from anon, authenticated;
grant select on public.v_payment_proofs to authenticated;

-- The activity log records what was sent and decided, never the picture.
create or replace function public.log_payment_proof(p_proof public.payment_proofs, p_action text, p_before text, p_after text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_log (table_name, row_id, action, old_data, new_data)
  select
    'payment_proofs', p_proof.id::text, p_action,
    case when p_before is not null then d.base || jsonb_build_object('status', p_before) end,
    case when p_after is not null then d.base || jsonb_build_object('status', p_after, 'reject_reason', p_proof.reject_reason) end
  from public.fee_records f
  join public.students s on s.id = f.student_id
  cross join lateral (
    select jsonb_build_object(
      'full_name', s.full_name, 'fee_month', f.fee_month, 'amount', p_proof.amount,
      'paid_on', p_proof.paid_on, 'reference', p_proof.reference) as base
  ) d
  where f.id = p_proof.fee_record_id;
$$;

create or replace function public.submit_payment_proof(
  p_fee_id     uuid,
  p_amount     numeric,
  p_mode       public.payment_mode,
  p_paid_on    date,
  p_reference  text,
  p_image      text -- base64 JPEG
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  f public.fee_records;
  p public.payment_proofs;
begin
  select * into f from public.fee_records
   where id = p_fee_id and student_id = public.my_student_id() for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if f.status = 'void' or f.payable - f.amount_paid <= 0 then
    raise exception 'Nothing is due for this month';
  end if;
  if exists (select 1 from public.payment_proofs x where x.fee_record_id = p_fee_id and x.status = 'waiting') then
    raise exception 'You already sent a screenshot for this month. The academy is checking it.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;
  if p_amount > f.payable - f.amount_paid then
    raise exception 'Amount % is more than the % due for this month', p_amount, f.payable - f.amount_paid;
  end if;
  if p_paid_on > public.academy_today() then
    raise exception 'Payment date cannot be in the future';
  end if;
  -- Same number, same month, already on a receipt: sent twice.
  if exists (select 1 from public.payments x
              where x.fee_record_id = p_fee_id and not x.voided
                and public.plain_reference(x.reference) = public.plain_reference(p_reference)) then
    raise exception 'This payment is already on a receipt for this month';
  end if;

  insert into public.payment_proofs (fee_record_id, amount, mode, paid_on, reference, image)
  values (p_fee_id, p_amount, p_mode, p_paid_on, trim(p_reference), decode(p_image, 'base64'))
  returning * into p;
  perform public.log_payment_proof(p, 'INSERT', null, 'waiting');
  return p.id;
end;
$$;

-- A student can take back a screenshot sent by mistake, until it is decided.
create or replace function public.withdraw_payment_proof(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p public.payment_proofs;
begin
  select x.* into p
    from public.payment_proofs x
    join public.fee_records f on f.id = x.fee_record_id
   where x.id = p_id and f.student_id = public.my_student_id()
   for update of x;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p.status <> 'waiting' then
    raise exception 'The academy has already checked this screenshot';
  end if;
  delete from public.payment_proofs where id = p_id;
  perform public.log_payment_proof(p, 'DELETE', 'waiting', null);
end;
$$;

-- Staff confirm (and correct, if needed) the details. This makes the receipt.
create or replace function public.accept_payment_proof(
  p_id         uuid,
  p_amount     numeric,
  p_mode       public.payment_mode,
  p_paid_on    date,
  p_reference  text
)
returns public.payments
language plpgsql security definer set search_path = ''
as $$
declare
  p   public.payment_proofs;
  pay public.payments;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select * into p from public.payment_proofs where id = p_id for update;
  if not found then
    raise exception 'The student took this screenshot back';
  end if;
  if p.status <> 'waiting' then
    raise exception 'This screenshot has already been checked';
  end if;

  pay := public.record_payment(p.fee_record_id, p_amount, p_mode, p_paid_on, p_reference, null);

  update public.payment_proofs
     set status = 'accepted', payment_id = pay.id, amount = p_amount, mode = p_mode, paid_on = p_paid_on,
         reference = trim(p_reference), decided_by = auth.uid(), decided_at = now()
   where id = p_id
  returning * into p;
  perform public.log_payment_proof(p, 'UPDATE', 'waiting', 'accepted');
  return pay;
end;
$$;

create or replace function public.reject_payment_proof(p_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p public.payment_proofs;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) < 3 then
    raise exception 'A reason is required';
  end if;
  update public.payment_proofs
     set status = 'rejected', reject_reason = trim(p_reason), decided_by = auth.uid(), decided_at = now()
   where id = p_id and status = 'waiting'
  returning * into p;
  if not found then
    raise exception 'This screenshot has already been checked or taken back';
  end if;
  perform public.log_payment_proof(p, 'UPDATE', 'waiting', 'rejected');
end;
$$;

revoke execute on function
  public.plain_reference(text),
  public.log_payment_proof(public.payment_proofs, text, text, text),
  public.submit_payment_proof(uuid, numeric, public.payment_mode, date, text, text),
  public.withdraw_payment_proof(uuid),
  public.accept_payment_proof(uuid, numeric, public.payment_mode, date, text),
  public.reject_payment_proof(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.plain_reference(text),
  public.submit_payment_proof(uuid, numeric, public.payment_mode, date, text, text),
  public.withdraw_payment_proof(uuid),
  public.accept_payment_proof(uuid, numeric, public.payment_mode, date, text),
  public.reject_payment_proof(uuid, text)
  to authenticated;
