begin;

-- 등록 방식: auto(자동등록, 기존 방식) / manual(수동등록, 직접 쓴 서식 그대로 표시)
-- description_html: 수동등록 매물의 매물설명(서버에서 정리된 HTML)
alter table public.properties
  add column if not exists registration_mode text not null default 'auto',
  add column if not exists description_html text;

alter table public.property_archive
  add column if not exists registration_mode text not null default 'auto',
  add column if not exists description_html text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.properties'::regclass
      and conname = 'properties_registration_mode_check'
  ) then
    alter table public.properties
      add constraint properties_registration_mode_check
      check (registration_mode in ('auto', 'manual'));
  end if;
end $$;

-- 공개 사이트(anon)는 컬럼 단위로만 읽을 수 있다.
grant select (registration_mode, description_html)
  on public.properties to anon, authenticated;

commit;
