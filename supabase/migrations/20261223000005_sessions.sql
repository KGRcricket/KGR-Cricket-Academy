-- =============================================================================
-- Training sessions: morning, evening, or both.
-- A student belongs to one session or to both. Attendance is marked separately
-- for each session, so a student in both can have two marks on one day.
-- =============================================================================

-- Empty = nobody has chosen yet (students added before sessions existed).
alter table public.students
  add column session text check (session in ('morning', 'evening', 'both'));

-- Marks saved before sessions existed count as morning.
alter table public.attendance
  add column session text not null default 'morning' check (session in ('morning', 'evening'));
alter table public.attendance alter column session drop default;
alter table public.attendance drop constraint attendance_pkey;
alter table public.attendance add primary key (student_id, day, session);

-- "s.*" is fixed when a view is made, so this one is made again to include the session.
drop view public.v_students;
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
revoke all on public.v_students from anon, authenticated;
grant select on public.v_students to authenticated;

-- Now one row per student, month and session.
create or replace view public.v_attendance_months with (security_invoker = true) as
select
  a.student_id,
  date_trunc('month', a.day)::date as month,
  count(*) filter (where a.status = 'present')::integer as present,
  count(*) filter (where a.status = 'absent')::integer as absent,
  jsonb_object_agg(extract(day from a.day)::integer::text, a.status) as marks,
  a.session
from public.attendance a
group by a.student_id, date_trunc('month', a.day), a.session;

-- Save marks for one session of one day: [{"student_id": "…", "status": "present" | "absent" | null}].
-- null clears a mark. Only the students in the list are touched, so two people can
-- mark different groups at the same time. Returns how many marks changed.
-- The activity log gets one entry per save, listing who changed from what to what.
drop function public.save_attendance(date, jsonb);
create function public.save_attendance(p_day date, p_marks jsonb, p_session text default 'morning')
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m        record;
  v_label  text;
  v_name   text;
  v_before jsonb := '{}';
  v_after  jsonb := '{}';
  v_count  integer := 0;
  v_first  boolean;
begin
  if not public.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_day is null or p_day > public.academy_today() then
    raise exception 'Attendance can be marked for today or an earlier day only';
  end if;
  if p_session is null or p_session not in ('morning', 'evening') then
    raise exception 'Choose the morning or the evening session';
  end if;
  v_first := not exists (select 1 from public.attendance a where a.day = p_day and a.session = p_session);

  for m in
    select x.status, s.id, s.full_name, s.student_code, s.join_date, a.status as old_status
      from jsonb_to_recordset(p_marks) as x (student_id uuid, status text)
      left join public.students s on s.id = x.student_id
      left join public.attendance a on a.student_id = x.student_id and a.day = p_day and a.session = p_session
  loop
    if m.id is null then
      raise exception 'Student not found';
    end if;
    if m.status is not distinct from m.old_status then
      continue;
    end if;
    if m.status is null then
      delete from public.attendance where student_id = m.id and day = p_day and session = p_session;
    else
      if p_day < m.join_date then
        raise exception '% had not joined yet on this day', m.full_name;
      end if;
      insert into public.attendance (student_id, day, session, status)
      values (m.id, p_day, p_session, m.status)
      on conflict (student_id, day, session) do update set status = excluded.status, updated_at = now();
    end if;
    v_label  := m.full_name || ' (' || m.student_code || ')';
    v_before := v_before || jsonb_build_object(v_label, coalesce(initcap(m.old_status), 'Not marked'));
    v_after  := v_after  || jsonb_build_object(v_label, coalesce(initcap(m.status), 'Not marked'));
    v_count  := v_count + 1;
  end loop;

  if v_count > 0 then
    v_name := to_char(p_day, 'DD Mon YYYY') || ', ' || p_session;
    insert into public.audit_log (table_name, row_id, action, old_data, new_data)
    values (
      'attendance', p_day::text,
      case when v_first then 'INSERT' else 'UPDATE' end,
      case when not v_first then v_before || jsonb_build_object('name', v_name) end,
      v_after || jsonb_build_object('name', v_name));
  end if;
  return v_count;
end;
$$;

revoke execute on function public.save_attendance(date, jsonb, text) from public, anon;
grant execute on function public.save_attendance(date, jsonb, text) to authenticated;
