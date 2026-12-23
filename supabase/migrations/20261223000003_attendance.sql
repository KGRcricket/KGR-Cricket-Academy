-- =============================================================================
-- Attendance: one mark (present or absent) per student per day.
-- Admins and staff mark it, read-only users see everything, and a student sees
-- only their own. A day without a mark means nobody marked it (no training).
-- =============================================================================
create table public.attendance (
  student_id  uuid not null references public.students (id),
  day         date not null,
  status      text not null check (status in ('present', 'absent')),
  updated_at  timestamptz not null default now(),
  primary key (student_id, day)
);
create index attendance_day_idx on public.attendance (day);

alter table public.attendance enable row level security;

create policy "members read attendance" on public.attendance
  for select to authenticated using (public.is_member());
create policy "student reads own attendance" on public.attendance
  for select to authenticated using (student_id = (select public.my_student_id()));

-- One row per student per month: totals, and the marks by day of the month, e.g. {"3": "present"}.
create view public.v_attendance_months with (security_invoker = true) as
select
  a.student_id,
  date_trunc('month', a.day)::date as month,
  count(*) filter (where a.status = 'present')::integer as present,
  count(*) filter (where a.status = 'absent')::integer as absent,
  jsonb_object_agg(extract(day from a.day)::integer::text, a.status) as marks
from public.attendance a
group by a.student_id, date_trunc('month', a.day);

-- Changes only go through the function below.
revoke all on public.attendance, public.v_attendance_months from anon, authenticated;
grant select on public.attendance, public.v_attendance_months to authenticated;

-- Save marks for one day: [{"student_id": "…", "status": "present" | "absent" | null}].
-- null clears a mark. Only the students in the list are touched, so two people can
-- mark different groups at the same time. Returns how many marks changed.
-- The activity log gets one entry per save, listing who changed from what to what.
create or replace function public.save_attendance(p_day date, p_marks jsonb)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m        record;
  v_label  text;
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
  v_first := not exists (select 1 from public.attendance a where a.day = p_day);

  for m in
    select x.status, s.id, s.full_name, s.student_code, s.join_date, a.status as old_status
      from jsonb_to_recordset(p_marks) as x (student_id uuid, status text)
      left join public.students s on s.id = x.student_id
      left join public.attendance a on a.student_id = x.student_id and a.day = p_day
  loop
    if m.id is null then
      raise exception 'Student not found';
    end if;
    if m.status is not distinct from m.old_status then
      continue;
    end if;
    if m.status is null then
      delete from public.attendance where student_id = m.id and day = p_day;
    else
      if p_day < m.join_date then
        raise exception '% had not joined yet on this day', m.full_name;
      end if;
      insert into public.attendance (student_id, day, status)
      values (m.id, p_day, m.status)
      on conflict (student_id, day) do update set status = excluded.status, updated_at = now();
    end if;
    v_label  := m.full_name || ' (' || m.student_code || ')';
    v_before := v_before || jsonb_build_object(v_label, coalesce(initcap(m.old_status), 'Not marked'));
    v_after  := v_after  || jsonb_build_object(v_label, coalesce(initcap(m.status), 'Not marked'));
    v_count  := v_count + 1;
  end loop;

  if v_count > 0 then
    insert into public.audit_log (table_name, row_id, action, old_data, new_data)
    values (
      'attendance', p_day::text,
      case when v_first then 'INSERT' else 'UPDATE' end,
      case when not v_first then v_before || jsonb_build_object('name', to_char(p_day, 'DD Mon YYYY')) end,
      v_after || jsonb_build_object('name', to_char(p_day, 'DD Mon YYYY')));
  end if;
  return v_count;
end;
$$;

revoke execute on function public.save_attendance(date, jsonb) from public, anon;
grant execute on function public.save_attendance(date, jsonb) to authenticated;
