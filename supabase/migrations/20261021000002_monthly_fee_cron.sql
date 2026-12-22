-- Automatically generate fee records at 00:05 UTC (05:35 IST) on the 1st of
-- every month using pg_cron (free on Supabase). The UI also has a manual
-- "Generate fees" button, and generation is idempotent, so running both is safe.
--
-- If pg_cron is not available (e.g. some local test setups) this is skipped.
do $outer$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule(
      'generate-monthly-fees',
      '5 0 1 * *',
      $$select public.generate_monthly_fees(date_trunc('month', now() at time zone 'Asia/Kolkata')::date)$$
    );
  else
    raise notice 'pg_cron not available; skipping monthly fee schedule';
  end if;
end
$outer$;
