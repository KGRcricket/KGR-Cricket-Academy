-- Give signed-in users table access explicitly instead of relying on Supabase's
-- automatic grants, which a project may not have. Row-level security still
-- decides which rows each role can see or change. Safe to run more than once.
grant usage on schema public to authenticated;

-- Tables and views (the views are security_invoker, so row-level security applies).
grant select on all tables in schema public to authenticated;

-- Direct writes: only the tables that have insert/update policies. No deletes.
grant update on public.profiles, public.academy_settings to authenticated;
grant insert, update on public.training_types, public.students, public.stock_items to authenticated;

-- Needed for generated codes such as STU-0001 and ITM-0001.
grant usage on all sequences in schema public to authenticated;
