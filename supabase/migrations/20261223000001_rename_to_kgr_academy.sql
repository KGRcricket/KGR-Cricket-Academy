-- Rebrand: the academy is now called "KGR Academy". Only replaces the old
-- default name, so a name typed in Settings is never overwritten.
alter table public.academy_settings alter column academy_name set default 'KGR Academy';

update public.academy_settings
   set academy_name = 'KGR Academy', updated_at = now()
 where academy_name = 'Cricket Academy';
