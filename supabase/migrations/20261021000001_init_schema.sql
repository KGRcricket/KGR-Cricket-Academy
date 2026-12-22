-- =============================================================================
-- Cricket Academy Management — initial schema
-- BRD: Cricket_Academy_Management_BRD.docx v1.0 (STU, FEE, DSC, INV, NFR)
--
-- Design rules
--   * Money is numeric(10,2). Months are stored as the 1st day of the month.
--   * Nothing is ever deleted: corrections are "void + new entry" (FEE-08, INV).
--   * All writes to money/stock tables go through SECURITY DEFINER functions
--     that check the caller's role, so the UI cannot bypass business rules.
--   * Row Level Security (RLS) is enabled on every table.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role        as enum ('admin', 'staff', 'viewer');
create type public.student_status  as enum ('active', 'inactive');
create type public.fee_status      as enum ('unpaid', 'partial', 'paid', 'void');
create type public.payment_mode    as enum ('cash', 'upi', 'bank_transfer', 'card', 'other');
create type public.discount_type   as enum ('fixed', 'percent');
create type public.discount_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.stock_txn_type  as enum ('stock_in', 'issue', 'sale', 'usage', 'adjustment');

-- ---------------------------------------------------------------------------
-- Profiles & roles (linked 1:1 to Supabase Auth users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text not null default '',
  role        public.app_role not null default 'viewer',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Role helpers. SECURITY DEFINER so they can read profiles regardless of RLS.
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.active
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

create or replace function public.is_staff()  -- admin or staff (can write)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('admin', 'staff'), false)
$$;

create or replace function public.is_member() -- any active user (can read)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.current_app_role() is not null
$$;

-- Create a profile for every new auth user. The very first user becomes admin
-- (bootstrap); everyone after that starts as 'viewer' until an admin changes it.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when exists (select 1 from public.profiles where role = 'admin')
         then 'viewer'::public.app_role
         else 'admin'::public.app_role end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill users created (e.g. in the Supabase dashboard) before this migration
-- ran: the earliest becomes admin, the rest viewers.
insert into public.profiles (id, email, full_name, role)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', ''),
       (case when row_number() over (order by u.created_at, u.id) = 1
             then 'admin' else 'viewer' end)::public.app_role
  from auth.users u
 where not exists (select 1 from public.profiles p where p.id = u.id);

-- Never allow the academy to lose its last active admin.
create or replace function public.protect_last_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'admin' and old.active
     and (new.role <> 'admin' or not new.active)
     and not exists (
       select 1 from public.profiles
       where role = 'admin' and active and id <> old.id
     ) then
    raise exception 'Cannot remove the last active admin';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_protect_last_admin
  before update on public.profiles
  for each row execute function public.protect_last_admin();

-- ---------------------------------------------------------------------------
-- Academy settings (single row)
-- ---------------------------------------------------------------------------
create table public.academy_settings (
  id              boolean primary key default true check (id),
  academy_name    text not null default 'Cricket Academy',
  fee_due_day     smallint not null default 10 check (fee_due_day between 1 and 28),
  receipt_prefix  text not null default 'RCPT' check (receipt_prefix ~ '^[A-Z0-9]{1,8}$'),
  currency        text not null default 'INR',
  timezone        text not null default 'Asia/Kolkata',
  updated_at      timestamptz not null default now()
);
insert into public.academy_settings (id) values (true);

-- "Today" in the academy's timezone (the database itself runs in UTC).
create or replace function public.academy_today()
returns date
language sql stable security definer set search_path = ''
as $$
  select (now() at time zone coalesce(
            (select timezone from public.academy_settings where id), 'Asia/Kolkata'))::date
$$;

-- ---------------------------------------------------------------------------
-- Training types (Regular / Special) with standard monthly fee
-- ---------------------------------------------------------------------------
create table public.training_types (
  id           smallint generated always as identity primary key,
  name         text not null unique,
  monthly_fee  numeric(10,2) not null check (monthly_fee >= 0),
  description  text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- Fee amounts are placeholders — change them in Settings.
insert into public.training_types (name, monthly_fee, description) values
  ('Regular', 1500.00, 'Standard batch training'),
  ('Special', 3000.00, 'Special / advanced coaching');

-- ---------------------------------------------------------------------------
-- Students (STU-01 … STU-07)
-- ---------------------------------------------------------------------------
create sequence public.student_code_seq;

create table public.students (
  id                uuid primary key default gen_random_uuid(),
  student_code      text not null unique
                    default ('STU-' || lpad(nextval('public.student_code_seq')::text, 4, '0')),
  full_name         text not null check (length(trim(full_name)) > 0),
  date_of_birth     date,
  guardian_name     text not null check (length(trim(guardian_name)) > 0),
  guardian_phone    text not null check (guardian_phone ~ '^\+?[0-9][0-9 -]{6,14}$'),
  alt_phone         text check (alt_phone is null or alt_phone ~ '^\+?[0-9][0-9 -]{6,14}$'),
  email             text,
  address           text,
  training_type_id  smallint not null references public.training_types (id),
  fee_override      numeric(10,2) check (fee_override is null or fee_override >= 0),
  join_date         date not null default public.academy_today(),
  status            public.student_status not null default 'active',
  guardian_consent  boolean not null default false,
  notes             text,
  created_by        uuid default auth.uid() references public.profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index students_name_idx on public.students (lower(full_name));
create index students_status_idx on public.students (status, training_type_id);

-- ---------------------------------------------------------------------------
-- Fee records (FEE-01 … FEE-08): one per student per month
-- ---------------------------------------------------------------------------
create table public.fee_records (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id),
  fee_month        date not null check (fee_month = date_trunc('month', fee_month)::date),
  base_fee         numeric(10,2) not null check (base_fee >= 0),
  discount_amount  numeric(10,2) not null default 0 check (discount_amount >= 0),
  payable          numeric(10,2) generated always as (greatest(base_fee - discount_amount, 0)) stored,
  amount_paid      numeric(10,2) not null default 0 check (amount_paid >= 0),
  status           public.fee_status not null default 'unpaid',
  due_date         date,
  notes            text,
  void_reason      text,
  voided_by        uuid references public.profiles (id),
  voided_at        timestamptz,
  created_by       uuid default auth.uid() references public.profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint discount_not_above_base check (discount_amount <= base_fee),
  constraint void_needs_reason check (status <> 'void' or coalesce(length(trim(void_reason)), 0) > 0)
);
-- Only one live (non-void) fee record per student per month.
create unique index fee_records_one_per_month
  on public.fee_records (student_id, fee_month) where status <> 'void';
create index fee_records_month_idx on public.fee_records (fee_month, status);

-- ---------------------------------------------------------------------------
-- Payments (supports partial payments; never deleted, only voided)
-- ---------------------------------------------------------------------------
create sequence public.receipt_seq;

create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  fee_record_id  uuid not null references public.fee_records (id),
  amount         numeric(10,2) not null check (amount > 0),
  mode           public.payment_mode not null default 'cash',
  paid_on        date not null default public.academy_today(),
  reference      text,
  receipt_no     text not null unique,
  notes          text,
  voided         boolean not null default false,
  void_reason    text,
  voided_by      uuid references public.profiles (id),
  voided_at      timestamptz,
  recorded_by    uuid default auth.uid() references public.profiles (id),
  created_at     timestamptz not null default now(),
  constraint void_needs_reason check (not voided or coalesce(length(trim(void_reason)), 0) > 0)
);
create index payments_fee_idx on public.payments (fee_record_id);
create index payments_paid_on_idx on public.payments (paid_on);

-- ---------------------------------------------------------------------------
-- Discounts (DSC-01 … DSC-06): approval workflow, month range
-- ---------------------------------------------------------------------------
create table public.discounts (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.students (id),
  discount_type  public.discount_type not null,
  value          numeric(10,2) not null check (value > 0),
  reason         text not null check (length(trim(reason)) > 0),
  from_month     date not null check (from_month = date_trunc('month', from_month)::date),
  to_month       date not null check (to_month = date_trunc('month', to_month)::date),
  status         public.discount_status not null default 'pending',
  requested_by   uuid default auth.uid() references public.profiles (id),
  requested_at   timestamptz not null default now(),
  decided_by     uuid references public.profiles (id),
  decided_at     timestamptz,
  decision_note  text,
  constraint month_range check (to_month >= from_month),
  constraint percent_max check (discount_type <> 'percent' or value <= 100)
);
create index discounts_student_idx on public.discounts (student_id, status);

-- ---------------------------------------------------------------------------
-- Stock (INV-01 … INV-08)
-- ---------------------------------------------------------------------------
create sequence public.item_code_seq;

create table public.stock_items (
  id             uuid primary key default gen_random_uuid(),
  sku            text not null unique
                 default ('ITM-' || lpad(nextval('public.item_code_seq')::text, 4, '0')),
  name           text not null unique check (length(trim(name)) > 0),
  category       text not null default 'General',
  unit           text not null default 'pcs',
  cost_price     numeric(10,2) check (cost_price is null or cost_price >= 0),
  sale_price     numeric(10,2) check (sale_price is null or sale_price >= 0),
  reorder_level  integer not null default 0 check (reorder_level >= 0),
  active         boolean not null default true,
  notes          text,
  created_by     uuid default auth.uid() references public.profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.stock_transactions (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.stock_items (id),
  txn_type     public.stock_txn_type not null,
  qty_change   integer not null check (qty_change <> 0),  -- signed: +in, -out
  unit_price   numeric(10,2) check (unit_price is null or unit_price >= 0),
  student_id   uuid references public.students (id),
  issued_to    text,          -- staff member / coach name for issue & usage
  supplier     text,          -- for stock_in
  reference    text,          -- bill / invoice number
  txn_date     date not null default public.academy_today(),
  notes        text,
  voided       boolean not null default false,
  void_reason  text,
  voided_by    uuid references public.profiles (id),
  voided_at    timestamptz,
  created_by   uuid default auth.uid() references public.profiles (id),
  created_at   timestamptz not null default now(),
  constraint direction check (
    (txn_type = 'stock_in' and qty_change > 0) or
    (txn_type in ('issue', 'sale', 'usage') and qty_change < 0) or
    (txn_type = 'adjustment')
  ),
  constraint void_needs_reason check (not voided or coalesce(length(trim(void_reason)), 0) > 0)
);
create index stock_txn_item_idx on public.stock_transactions (item_id, txn_date);

-- ---------------------------------------------------------------------------
-- Audit log (NFR: track who changed what and when)
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  row_id      text,
  action      text not null,
  old_data    jsonb,
  new_data    jsonb,
  changed_by  uuid default auth.uid(),
  changed_at  timestamptz not null default now()
);
create index audit_log_table_idx on public.audit_log (table_name, row_id);
create index audit_log_time_idx on public.audit_log (changed_at desc);

create or replace function public.audit_trigger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_log (table_name, row_id, action, old_data, new_data)
  values (
    tg_table_name,
    coalesce(
      case when tg_op = 'DELETE' then to_jsonb(old) ->> 'id' else to_jsonb(new) ->> 'id' end,
      ''
    ),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'academy_settings', 'training_types', 'students', 'fee_records',
    'payments', 'discounts', 'stock_items', 'stock_transactions'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.audit_trigger()',
      t || '_audit', t);
  end loop;
end $$;

-- Generic updated_at maintenance
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['academy_settings', 'training_types', 'students', 'fee_records', 'stock_items'] loop
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.touch_updated_at()',
      t || '_touch', t);
  end loop;
end $$;

-- =============================================================================
-- Business logic
-- =============================================================================

-- Fee status from paid vs payable.
create or replace function public.derive_fee_status(p_paid numeric, p_payable numeric)
returns public.fee_status
language sql immutable set search_path = ''
as $$
  select case
    when p_paid >= p_payable then 'paid'::public.fee_status
    when p_paid > 0          then 'partial'::public.fee_status
    else                          'unpaid'::public.fee_status
  end
$$;

-- Recalculate discount, amount paid and status for one fee record.
-- Discount = sum of APPROVED discounts covering that month, capped at base fee
-- (so payable is never negative — DSC requirement).
create or replace function public.recalc_fee_record(p_fee_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  f public.fee_records;
  v_discount numeric(10,2);
  v_paid numeric(10,2);
begin
  select * into f from public.fee_records where id = p_fee_id for update;
  if not found or f.status = 'void' then
    return;
  end if;

  select coalesce(sum(
           case d.discount_type
             when 'fixed'   then d.value
             when 'percent' then round(f.base_fee * d.value / 100, 2)
           end), 0)
    into v_discount
    from public.discounts d
   where d.student_id = f.student_id
     and d.status = 'approved'
     and f.fee_month between d.from_month and d.to_month;

  v_discount := least(v_discount, f.base_fee);

  select coalesce(sum(amount), 0) into v_paid
    from public.payments
   where fee_record_id = p_fee_id and not voided;

  update public.fee_records
     set discount_amount = v_discount,
         amount_paid     = v_paid,
         status          = public.derive_fee_status(v_paid, greatest(f.base_fee - v_discount, 0))
   where id = p_fee_id;
end;
$$;

-- Create a single fee record (manual: mid-month joiners, re-issue after void).
create or replace function public.create_fee_record(
  p_student_id uuid,
  p_fee_month  date,
  p_base_fee   numeric default null,
  p_notes      text default null
)
returns public.fee_records
language plpgsql security definer set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_fee_month)::date;
  v_base  numeric(10,2);
  v_due_day smallint;
  r public.fee_records;
begin
  if auth.uid() is not null and not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select coalesce(p_base_fee, s.fee_override, t.monthly_fee)
    into v_base
    from public.students s
    join public.training_types t on t.id = s.training_type_id
   where s.id = p_student_id;
  if v_base is null then
    raise exception 'Student not found';
  end if;

  select fee_due_day into v_due_day from public.academy_settings where id;

  insert into public.fee_records (student_id, fee_month, base_fee, due_date, notes)
  values (p_student_id, v_month, v_base, v_month + (coalesce(v_due_day, 10) - 1), p_notes)
  returning * into r;

  perform public.recalc_fee_record(r.id);
  select * into r from public.fee_records where id = r.id;
  return r;
exception
  when unique_violation then
    raise exception 'A fee record already exists for this student for %', to_char(v_month, 'Mon YYYY');
end;
$$;

-- Generate fee records for every active student for a month (idempotent).
-- Called from the UI ("Generate fees") or by pg_cron on the 1st of each month.
create or replace function public.generate_monthly_fees(p_fee_month date)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_month date := date_trunc('month', p_fee_month)::date;
  v_count integer := 0;
  s record;
begin
  -- auth.uid() is null only for trusted server-side callers (pg_cron / service role),
  -- because EXECUTE is revoked from anon below.
  if auth.uid() is not null and not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  for s in
    select st.id
      from public.students st
     where st.status = 'active'
       and st.join_date < (v_month + interval '1 month')::date
       and not exists (
         select 1 from public.fee_records f
          where f.student_id = st.id and f.fee_month = v_month and f.status <> 'void')
  loop
    perform public.create_fee_record(s.id, v_month);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Void a fee record (FEE-08). Payments must be voided first.
create or replace function public.void_fee_record(p_fee_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can void a fee record' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) = 0 then
    raise exception 'A reason is required';
  end if;
  if exists (select 1 from public.payments where fee_record_id = p_fee_id and not voided) then
    raise exception 'Void the payments on this fee record first';
  end if;
  update public.fee_records
     set status = 'void', void_reason = trim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_fee_id and status <> 'void';
  if not found then
    raise exception 'Fee record not found or already void';
  end if;
end;
$$;

-- Record a payment (full or partial). Overpayment is blocked.
create or replace function public.record_payment(
  p_fee_id     uuid,
  p_amount     numeric,
  p_mode       public.payment_mode default 'cash',
  p_paid_on    date default null,
  p_reference  text default null,
  p_notes      text default null
)
returns public.payments
language plpgsql security definer set search_path = ''
as $$
declare
  f public.fee_records;
  v_prefix text;
  v_outstanding numeric(10,2);
  p public.payments;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;
  if p_paid_on > public.academy_today() then
    raise exception 'Payment date cannot be in the future';
  end if;

  select * into f from public.fee_records where id = p_fee_id for update;
  if not found then
    raise exception 'Fee record not found';
  end if;
  if f.status = 'void' then
    raise exception 'Cannot pay a void fee record';
  end if;

  v_outstanding := f.payable - f.amount_paid;
  if p_amount > v_outstanding then
    raise exception 'Amount % is more than the outstanding balance %', p_amount, v_outstanding;
  end if;

  select receipt_prefix into v_prefix from public.academy_settings where id;

  insert into public.payments (fee_record_id, amount, mode, paid_on, reference, notes, receipt_no)
  values (
    p_fee_id, p_amount, coalesce(p_mode, 'cash'), coalesce(p_paid_on, public.academy_today()),
    nullif(trim(p_reference), ''), nullif(trim(p_notes), ''),
    coalesce(v_prefix, 'RCPT') || '-' || to_char(public.academy_today(), 'YYYY') || '-'
      || lpad(nextval('public.receipt_seq')::text, 5, '0')
  )
  returning * into p;

  perform public.recalc_fee_record(p_fee_id);
  return p;
end;
$$;

-- Void a payment (correction instead of delete).
create or replace function public.void_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_fee uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can void a payment' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) = 0 then
    raise exception 'A reason is required';
  end if;
  update public.payments
     set voided = true, void_reason = trim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_payment_id and not voided
  returning fee_record_id into v_fee;
  if v_fee is null then
    raise exception 'Payment not found or already void';
  end if;
  perform public.recalc_fee_record(v_fee);
end;
$$;

-- Recalculate all live fee records a discount touches.
create or replace function public.recalc_discount_range(p_discount_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  d public.discounts;
  f record;
begin
  select * into d from public.discounts where id = p_discount_id;
  for f in
    select id from public.fee_records
     where student_id = d.student_id and status <> 'void'
       and fee_month between d.from_month and d.to_month
  loop
    perform public.recalc_fee_record(f.id);
  end loop;
end;
$$;

-- Request a discount. Admin requests are approved immediately; staff requests
-- wait for admin approval (DSC approval rule).
create or replace function public.request_discount(
  p_student_id     uuid,
  p_discount_type  public.discount_type,
  p_value          numeric,
  p_reason         text,
  p_from_month     date,
  p_to_month       date default null
)
returns public.discounts
language plpgsql security definer set search_path = ''
as $$
declare
  d public.discounts;
  v_admin boolean := public.is_admin();
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.discounts (
    student_id, discount_type, value, reason, from_month, to_month,
    status, decided_by, decided_at, decision_note)
  values (
    p_student_id, p_discount_type, p_value, trim(p_reason),
    date_trunc('month', p_from_month)::date,
    date_trunc('month', coalesce(p_to_month, p_from_month))::date,
    case when v_admin then 'approved'::public.discount_status else 'pending'::public.discount_status end,
    case when v_admin then auth.uid() end,
    case when v_admin then now() end,
    case when v_admin then 'Auto-approved (created by admin)' end)
  returning * into d;

  if v_admin then
    perform public.recalc_discount_range(d.id);
  end if;
  return d;
end;
$$;

-- Approve or reject a pending discount (admin only).
create or replace function public.decide_discount(p_discount_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can approve or reject discounts' using errcode = '42501';
  end if;
  update public.discounts
     set status = case when p_approve then 'approved'::public.discount_status
                       else 'rejected'::public.discount_status end,
         decided_by = auth.uid(), decided_at = now(), decision_note = nullif(trim(p_note), '')
   where id = p_discount_id and status = 'pending';
  if not found then
    raise exception 'Discount not found or not pending';
  end if;
  if p_approve then
    perform public.recalc_discount_range(p_discount_id);
  end if;
end;
$$;

-- Cancel a pending/approved discount (admin only); fee records are recalculated.
create or replace function public.cancel_discount(p_discount_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can cancel discounts' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) = 0 then
    raise exception 'A reason is required';
  end if;
  update public.discounts
     set status = 'cancelled', decided_by = auth.uid(), decided_at = now(), decision_note = trim(p_reason)
   where id = p_discount_id and status in ('pending', 'approved');
  if not found then
    raise exception 'Discount not found or already closed';
  end if;
  perform public.recalc_discount_range(p_discount_id);
end;
$$;

-- Current stock balance of an item (sum of non-void movements).
create or replace function public.stock_balance(p_item_id uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(qty_change), 0)::integer
    from public.stock_transactions
   where item_id = p_item_id and not voided
$$;

-- Record a stock movement. p_quantity is always positive; the sign is derived
-- from the type. Adjustments take a signed quantity and are admin-only.
create or replace function public.record_stock_txn(
  p_item_id     uuid,
  p_txn_type    public.stock_txn_type,
  p_quantity    integer,
  p_unit_price  numeric default null,
  p_student_id  uuid default null,
  p_issued_to   text default null,
  p_supplier    text default null,
  p_reference   text default null,
  p_txn_date    date default null,
  p_notes       text default null
)
returns public.stock_transactions
language plpgsql security definer set search_path = ''
as $$
declare
  v_change integer;
  v_balance integer;
  v_item public.stock_items;
  t public.stock_transactions;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity = 0 then
    raise exception 'Quantity is required';
  end if;
  if p_txn_type = 'adjustment' then
    if not public.is_admin() then
      raise exception 'Only an admin can make stock adjustments' using errcode = '42501';
    end if;
    if coalesce(length(trim(p_notes)), 0) = 0 then
      raise exception 'A note is required for adjustments';
    end if;
    v_change := p_quantity;
  elsif p_quantity < 0 then
    raise exception 'Quantity must be positive';
  elsif p_txn_type = 'stock_in' then
    v_change := p_quantity;
  else
    v_change := -p_quantity;
  end if;

  -- Lock the item so concurrent movements cannot oversell.
  select * into v_item from public.stock_items where id = p_item_id for update;
  if not found then
    raise exception 'Item not found';
  end if;
  if not v_item.active and v_change < 0 then
    raise exception 'Item is inactive';
  end if;

  v_balance := public.stock_balance(p_item_id);
  if v_balance + v_change < 0 then
    raise exception 'Not enough stock: % available, % requested', v_balance, abs(v_change);
  end if;

  insert into public.stock_transactions (
    item_id, txn_type, qty_change, unit_price, student_id, issued_to, supplier,
    reference, txn_date, notes)
  values (
    p_item_id, p_txn_type, v_change,
    coalesce(p_unit_price, case when p_txn_type = 'sale' then v_item.sale_price
                                when p_txn_type = 'stock_in' then v_item.cost_price end),
    p_student_id, nullif(trim(p_issued_to), ''), nullif(trim(p_supplier), ''),
    nullif(trim(p_reference), ''), coalesce(p_txn_date, public.academy_today()), nullif(trim(p_notes), ''))
  returning * into t;
  return t;
end;
$$;

-- Void a stock movement (admin only). Blocked if it would make stock negative.
create or replace function public.void_stock_txn(p_txn_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  t public.stock_transactions;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can void stock entries' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_reason)), 0) = 0 then
    raise exception 'A reason is required';
  end if;
  select * into t from public.stock_transactions where id = p_txn_id and not voided;
  if not found then
    raise exception 'Stock entry not found or already void';
  end if;
  perform 1 from public.stock_items where id = t.item_id for update;
  if public.stock_balance(t.item_id) - t.qty_change < 0 then
    raise exception 'Voiding this entry would make stock negative';
  end if;
  update public.stock_transactions
     set voided = true, void_reason = trim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_txn_id;
end;
$$;

-- =============================================================================
-- Read models (views run with the caller's permissions → RLS applies)
-- =============================================================================

create view public.v_fee_records with (security_invoker = true) as
select
  f.*,
  (f.payable - f.amount_paid)::numeric(10,2) as outstanding,
  s.student_code,
  s.full_name       as student_name,
  s.guardian_name,
  s.guardian_phone,
  s.status          as student_status,
  t.name            as training_type
from public.fee_records f
join public.students s on s.id = f.student_id
join public.training_types t on t.id = s.training_type_id;

create view public.v_students with (security_invoker = true) as
select
  s.*,
  t.name as training_type,
  coalesce(s.fee_override, t.monthly_fee) as monthly_fee,
  coalesce(sum(f.payable - f.amount_paid) filter (where f.status <> 'void'), 0)::numeric(10,2) as outstanding,
  count(f.id) filter (where f.status in ('unpaid', 'partial')) as unpaid_months
from public.students s
join public.training_types t on t.id = s.training_type_id
left join public.fee_records f on f.student_id = s.id
group by s.id, t.name, t.monthly_fee;

create view public.v_stock_items with (security_invoker = true) as
select
  i.*,
  coalesce(sum(x.qty_change) filter (where not x.voided), 0)::integer as balance,
  (coalesce(sum(x.qty_change) filter (where not x.voided), 0) <= i.reorder_level) as is_low_stock
from public.stock_items i
left join public.stock_transactions x on x.item_id = i.id
group by i.id;

create view public.v_stock_transactions with (security_invoker = true) as
select
  x.*,
  i.name  as item_name,
  i.sku,
  i.unit,
  s.student_code,
  s.full_name as student_name
from public.stock_transactions x
join public.stock_items i on i.id = x.item_id
left join public.students s on s.id = x.student_id;

create view public.v_payments with (security_invoker = true) as
select
  p.*,
  f.fee_month,
  f.student_id,
  s.student_code,
  s.full_name as student_name,
  pr.full_name as recorded_by_name
from public.payments p
join public.fee_records f on f.id = p.fee_record_id
join public.students s on s.id = f.student_id
left join public.profiles pr on pr.id = p.recorded_by;

create view public.v_discounts with (security_invoker = true) as
select
  d.*,
  s.student_code,
  s.full_name   as student_name,
  rq.full_name  as requested_by_name,
  dc.full_name  as decided_by_name
from public.discounts d
join public.students s on s.id = d.student_id
left join public.profiles rq on rq.id = d.requested_by
left join public.profiles dc on dc.id = d.decided_by;

-- Dashboard figures for a month (§5.5).
create or replace function public.dashboard_summary(p_month date)
returns jsonb
language sql stable set search_path = ''
as $$
  with m as (select date_trunc('month', p_month)::date as month),
  fr as (
    select f.* from public.fee_records f, m
     where f.fee_month = m.month and f.status <> 'void'
  ),
  trend as (
    select gs::date as month,
           coalesce(sum(f.payable) filter (where f.status <> 'void'), 0) as expected,
           coalesce(sum(f.amount_paid) filter (where f.status <> 'void'), 0) as collected
      from m,
           generate_series(m.month - interval '5 months', m.month, interval '1 month') gs
      left join public.fee_records f on f.fee_month = gs::date
     group by gs
     order by gs
  )
  select jsonb_build_object(
    'month',               (select month from m),
    'active_students',     (select count(*) from public.students where status = 'active'),
    'inactive_students',   (select count(*) from public.students where status = 'inactive'),
    'by_training_type',    (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'count', c.n) order by t.name), '[]'::jsonb)
                              from public.training_types t
                              join lateral (select count(*) n from public.students s
                                             where s.training_type_id = t.id and s.status = 'active') c on true),
    'expected',            (select coalesce(sum(payable), 0) from fr),
    'collected',           (select coalesce(sum(amount_paid), 0) from fr),
    'outstanding',         (select coalesce(sum(payable - amount_paid), 0) from fr),
    'discounts_given',     (select coalesce(sum(discount_amount), 0) from fr),
    'paid_count',          (select count(*) from fr where status = 'paid'),
    'partial_count',       (select count(*) from fr where status = 'partial'),
    'unpaid_count',        (select count(*) from fr where status = 'unpaid'),
    'fee_records_count',   (select count(*) from fr),
    'total_arrears',       (select coalesce(sum(payable - amount_paid), 0)
                              from public.fee_records f, m
                             where f.status in ('unpaid', 'partial') and f.fee_month <= m.month),
    'pending_discounts',   (select count(*) from public.discounts where status = 'pending'),
    'low_stock_count',     (select count(*) from public.v_stock_items where active and is_low_stock),
    'trend',               (select coalesce(jsonb_agg(jsonb_build_object(
                                 'month', month, 'expected', expected, 'collected', collected)), '[]'::jsonb)
                              from trend)
  )
$$;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles            enable row level security;
alter table public.academy_settings    enable row level security;
alter table public.training_types      enable row level security;
alter table public.students            enable row level security;
alter table public.fee_records         enable row level security;
alter table public.payments            enable row level security;
alter table public.discounts           enable row level security;
alter table public.stock_items         enable row level security;
alter table public.stock_transactions  enable row level security;
alter table public.audit_log           enable row level security;

-- Everyone signed in and active can read operational data.
create policy "members read profiles"   on public.profiles           for select to authenticated using (public.is_member() or id = auth.uid());
create policy "members read settings"   on public.academy_settings   for select to authenticated using (public.is_member());
create policy "members read types"      on public.training_types     for select to authenticated using (public.is_member());
create policy "members read students"   on public.students           for select to authenticated using (public.is_member());
create policy "members read fees"       on public.fee_records        for select to authenticated using (public.is_member());
create policy "members read payments"   on public.payments           for select to authenticated using (public.is_member());
create policy "members read discounts"  on public.discounts          for select to authenticated using (public.is_member());
create policy "members read items"      on public.stock_items        for select to authenticated using (public.is_member());
create policy "members read stock txns" on public.stock_transactions for select to authenticated using (public.is_member());
create policy "admins read audit"       on public.audit_log          for select to authenticated using (public.is_admin());

-- Direct writes allowed only for master data. Money and stock movements are
-- written exclusively through the functions above (no insert/update policies).
create policy "admins update profiles"  on public.profiles         for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins update settings"  on public.academy_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins insert types"     on public.training_types   for insert to authenticated with check (public.is_admin());
create policy "admins update types"     on public.training_types   for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "staff insert students"   on public.students         for insert to authenticated with check (public.is_staff());
create policy "staff update students"   on public.students         for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff insert items"      on public.stock_items      for insert to authenticated with check (public.is_staff());
create policy "staff update items"      on public.stock_items      for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- No DELETE policies anywhere: records are voided/deactivated, never deleted.

-- Identity/audit columns can never be changed by an update.
create or replace function public.keep_immutable_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.id := old.id;
  new.created_at := old.created_at;
  if tg_table_name = 'students' then
    new.student_code := old.student_code;
    new.created_by := old.created_by;
  elsif tg_table_name = 'stock_items' then
    new.sku := old.sku;
    new.created_by := old.created_by;
  elsif tg_table_name = 'profiles' then
    new.email := old.email;
  end if;
  return new;
end;
$$;
create trigger students_immutable    before update on public.students    for each row execute function public.keep_immutable_columns();
create trigger stock_items_immutable before update on public.stock_items for each row execute function public.keep_immutable_columns();
create trigger profiles_immutable    before update on public.profiles    for each row execute function public.keep_immutable_columns();

-- Anonymous visitors get nothing.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Functions: callable by signed-in users only (each checks the role itself).
revoke execute on all functions in schema public from public, anon, authenticated;
grant  execute on function
  public.academy_today(),
  public.current_app_role(), public.is_admin(), public.is_staff(), public.is_member(),
  public.create_fee_record(uuid, date, numeric, text),
  public.generate_monthly_fees(date),
  public.void_fee_record(uuid, text),
  public.record_payment(uuid, numeric, public.payment_mode, date, text, text),
  public.void_payment(uuid, text),
  public.request_discount(uuid, public.discount_type, numeric, text, date, date),
  public.decide_discount(uuid, boolean, text),
  public.cancel_discount(uuid, text),
  public.stock_balance(uuid),
  public.record_stock_txn(uuid, public.stock_txn_type, integer, numeric, uuid, text, text, text, date, text),
  public.void_stock_txn(uuid, text),
  public.dashboard_summary(date),
  public.derive_fee_status(numeric, numeric)
to authenticated;
-- Internal helpers (recalc_*, trigger functions) stay non-callable by users.
