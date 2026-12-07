begin;

-- 광고현황판 2단계: 광고프로그램(API)이 상태를 자동으로 기록할 수 있게 한다.
-- external_key : 프로그램이 매물마다 정해 두는 작업 키(CYAD-YYYYMMDD-XXXXXX). 같은 매물이면 한 행만 갱신한다.
-- *_source     : 해당 칸을 마지막에 바꾼 쪽(manual = 관리자 화면에서 직접, auto = 프로그램).
-- ad_status 행만 건드린다. properties / property_archive / 사진 저장소와는 연결하지 않는다.
alter table public.ad_status add column if not exists external_key text;
alter table public.ad_status add column if not exists naver_source text not null default 'manual';
alter table public.ad_status add column if not exists cy_source text not null default 'manual';
alter table public.ad_status add column if not exists karrot_source text not null default 'manual';
alter table public.ad_status add column if not exists blog_source text not null default 'manual';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ad_status_naver_source_check') then
    alter table public.ad_status add constraint ad_status_naver_source_check check (naver_source in ('manual','auto'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ad_status_cy_source_check') then
    alter table public.ad_status add constraint ad_status_cy_source_check check (cy_source in ('manual','auto'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ad_status_karrot_source_check') then
    alter table public.ad_status add constraint ad_status_karrot_source_check check (karrot_source in ('manual','auto'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ad_status_blog_source_check') then
    alter table public.ad_status add constraint ad_status_blog_source_check check (blog_source in ('manual','auto'));
  end if;
end $$;

create unique index if not exists ad_status_external_key_idx
  on public.ad_status (external_key)
  where external_key is not null;

commit;
