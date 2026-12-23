-- =============================================================================
-- Student photos: one small square JPEG per student.
--
-- Most students are children, so a photo is never a public file. It sits in a
-- table under row-level security: the academy's users see every photo, a
-- student sees only their own. It is also part of the nightly database backup.
-- The app shrinks the picture first (about 50 KB); 400,000 characters of
-- base64 (about 300 KB) is the most the database accepts.
-- =============================================================================
create table public.student_photos (
  student_id  uuid primary key references public.students (id) on delete cascade,
  image       text not null
              check (length(image) <= 400000 and image like '/9j/%' and image ~ '^[A-Za-z0-9+/]+={0,2}$'), -- base64 JPEG
  updated_at  timestamptz not null default now()
);

alter table public.student_photos enable row level security;

create policy "members read photos" on public.student_photos
  for select to authenticated using (public.is_member());
create policy "student reads own photo" on public.student_photos
  for select to authenticated using (student_id = (select public.my_student_id()));

-- Changes only go through the functions below.
revoke all on public.student_photos from anon, authenticated;
grant select on public.student_photos to authenticated;

-- Staff can change any student's photo; a student only their own.
create or replace function public.can_change_photo(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.is_staff() or public.my_student_id() = p_student_id, false);
$$;

-- The activity log records who changed a photo and when, never the picture.
create or replace function public.set_student_photo(p_student_id uuid, p_image text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name     text;
  v_replaced boolean;
begin
  if not public.can_change_photo(p_student_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select s.full_name into v_name from public.students s where s.id = p_student_id for update;
  if not found then
    raise exception 'Student not found';
  end if;

  v_replaced := exists (select 1 from public.student_photos p where p.student_id = p_student_id);
  insert into public.student_photos as p (student_id, image)
  values (p_student_id, p_image)
  on conflict (student_id) do update set image = excluded.image, updated_at = clock_timestamp();

  insert into public.audit_log (table_name, row_id, action, old_data, new_data)
  values (
    'student_photos', p_student_id::text,
    case when v_replaced then 'UPDATE' else 'INSERT' end,
    case when v_replaced then jsonb_build_object('full_name', v_name, 'photo', 'Earlier photo') end,
    jsonb_build_object('full_name', v_name, 'photo', 'New photo'));
end;
$$;

create or replace function public.remove_student_photo(p_student_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_change_photo(p_student_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from public.student_photos where student_id = p_student_id;
  if not found then
    return; -- already removed
  end if;
  insert into public.audit_log (table_name, row_id, action, old_data)
  select 'student_photos', s.id::text, 'DELETE', jsonb_build_object('full_name', s.full_name)
    from public.students s where s.id = p_student_id;
end;
$$;

revoke execute on function
  public.can_change_photo(uuid), public.set_student_photo(uuid, text), public.remove_student_photo(uuid)
  from public, anon;
grant execute on function
  public.can_change_photo(uuid), public.set_student_photo(uuid, text), public.remove_student_photo(uuid)
  to authenticated;
