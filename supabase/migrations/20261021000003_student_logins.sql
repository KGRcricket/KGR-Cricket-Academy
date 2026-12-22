-- =============================================================================
-- Student logins: a student (or their parent) signs in with their Student ID
-- and sees ONLY their own details, fees, payments, approved discounts and kit.
--
-- Written so it can run in a single transaction: the new enum value is never
-- used as an enum literal here (comparisons use role::text), which Postgres
-- forbids in the same transaction that adds it.
-- =============================================================================

alter type public.app_role add value if not exists 'student';

-- Link a login to a student (one login per student).
alter table public.profiles
  add column if not exists student_id uuid unique references public.students (id);

alter table public.profiles
  add constraint student_role_needs_student
  check ((role::text = 'student') = (student_id is not null));

-- Staff, admins and read-only users are "members" (see academy-wide data).
-- Students are NOT members.
create or replace function public.is_member()
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  return coalesce(public.current_app_role()::text in ('admin', 'staff', 'viewer'), false);
end;
$$;

-- The student record linked to the signed-in student login (null otherwise).
create or replace function public.my_student_id()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  return (
    select p.student_id from public.profiles p
     where p.id = auth.uid() and p.active and p.role::text = 'student'
  );
end;
$$;

-- New auth users: if the trusted server set app_metadata.student_id (only the
-- secret key can set app_metadata, never the user), create a student profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_student uuid := nullif(new.raw_app_meta_data ->> 'student_id', '')::uuid;
begin
  if v_student is not null then
    insert into public.profiles (id, email, full_name, role, student_id)
    values (
      new.id, new.email,
      coalesce(new.raw_user_meta_data ->> 'full_name',
               (select s.full_name from public.students s where s.id = v_student), ''),
      'student'::text::public.app_role, v_student);
    return new;
  end if;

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

-- Staff can switch a student's login off/on (audited under their name).
create or replace function public.set_student_login_active(p_student_id uuid, p_active boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.profiles
     set active = p_active
   where student_id = p_student_id and role::text = 'student';
  if not found then
    raise exception 'This student has no login yet';
  end if;
end;
$$;

revoke execute on function public.my_student_id(), public.set_student_login_active(uuid, boolean) from public, anon;
grant execute on function public.my_student_id(), public.set_student_login_active(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Read access for students: their own rows only.
-- ---------------------------------------------------------------------------
create policy "student reads own record" on public.students
  for select to authenticated using (id = (select public.my_student_id()));

create policy "student reads own fees" on public.fee_records
  for select to authenticated using (student_id = (select public.my_student_id()));

create policy "student reads own payments" on public.payments
  for select to authenticated using (
    exists (select 1 from public.fee_records f
             where f.id = fee_record_id and f.student_id = (select public.my_student_id())));

create policy "student reads own approved discounts" on public.discounts
  for select to authenticated using (
    student_id = (select public.my_student_id()) and status::text = 'approved');

create policy "student reads own kit" on public.stock_transactions
  for select to authenticated using (student_id = (select public.my_student_id()));

create policy "student reads items they bought" on public.stock_items
  for select to authenticated using (
    exists (select 1 from public.stock_transactions x
             where x.item_id = stock_items.id and x.student_id = (select public.my_student_id())));

create policy "student reads training types" on public.training_types
  for select to authenticated using ((select public.my_student_id()) is not null);

create policy "student reads academy settings" on public.academy_settings
  for select to authenticated using ((select public.my_student_id()) is not null);
