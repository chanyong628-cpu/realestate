-- 통계 전용 Supabase(ANALYTICS_SUPABASE_URL) 에서 실행합니다. (매물 DB 아님)
-- 과다열람 제어 + 이용자 허락 + 방문자별 열람 내역
begin;

-- 1) 이용자 허락 요청 (성함·연락처는 이 테이블에만 저장, 공개 접근 불가)
create table if not exists public.access_requests (
  id bigint generated always as identity primary key,
  visitor_hash text check (visitor_hash is null or char_length(visitor_hash) = 64),
  network_hash text check (network_hash is null or char_length(network_hash) = 64),
  visitor_key text not null check (char_length(visitor_key) = 64),
  name text not null check (char_length(name) between 1 and 40),
  phone text not null check (phone ~ '^[0-9]{2,3}-?[0-9]{3,4}-?[0-9]{4}$'),
  status text not null default 'pending' check (status in ('pending', 'free', 'blocked')),
  viewed_count integer not null default 0,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  updated_at timestamptz not null default now(),
  check (visitor_hash is not null or network_hash is not null)
);

create unique index if not exists access_requests_visitor_key_idx
  on public.access_requests (visitor_key);
create index if not exists access_requests_visitor_hash_idx
  on public.access_requests (visitor_hash) where visitor_hash is not null;
create index if not exists access_requests_network_hash_idx
  on public.access_requests (network_hash) where network_hash is not null;
create index if not exists access_requests_status_idx
  on public.access_requests (status, requested_at desc);

alter table public.access_requests enable row level security;
revoke all on table public.access_requests from anon, authenticated;
revoke all on sequence public.access_requests_id_seq from anon, authenticated;

-- 2) 열람 판정: ok / limited(제어 화면) / pending(접수 대기) / blocked(차단)
--    기준: 최근 24시간 동안 서로 다른 매물 상세 20건 이상(현재 보는 매물 포함)
create or replace function public.check_view_access(
  p_secret text,
  p_visitor_hash text,
  p_network_hash text,
  p_property_number text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_count integer;
begin
  if p_secret is null or not exists (
    select 1 from private.analytics_config
    where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;

  select r.status into v_status
  from public.access_requests r
  where (p_visitor_hash is not null and r.visitor_hash = p_visitor_hash)
     or (p_network_hash is not null and r.network_hash = p_network_hash)
  order by case r.status when 'blocked' then 0 when 'free' then 1 else 2 end
  limit 1;

  if v_status = 'blocked' then
    return jsonb_build_object('status', 'blocked', 'viewed_count', 0);
  elsif v_status = 'free' then
    return jsonb_build_object('status', 'ok', 'viewed_count', 0);
  elsif v_status = 'pending' then
    return jsonb_build_object('status', 'pending', 'viewed_count', 0);
  end if;

  select count(*)::integer into v_count
  from (
    select sv.property_number
    from public.site_visits sv
    where sv.visited_at >= now() - interval '24 hours'
      and sv.property_number is not null
      and ((p_visitor_hash is not null and sv.visitor_hash = p_visitor_hash)
        or (p_network_hash is not null and sv.network_hash = p_network_hash))
    union
    select p_property_number where p_property_number is not null
  ) viewed;

  return jsonb_build_object(
    'status', case when v_count >= 20 then 'limited' else 'ok' end,
    'viewed_count', v_count
  );
end;
$$;

-- 3) 성함·연락처 접수 (제어 대상일 때만 접수, 같은 방문자는 중복 접수 불가)
create or replace function public.submit_access_request(
  p_secret text,
  p_visitor_hash text,
  p_network_hash text,
  p_property_number text,
  p_name text,
  p_phone text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_key text := coalesce(p_network_hash, p_visitor_hash);
begin
  v_state := public.check_view_access(p_secret, p_visitor_hash, p_network_hash, p_property_number);
  if v_state->>'status' <> 'limited' then
    return v_state;
  end if;
  if v_key is null
    or char_length(v_name) not between 1 and 40
    or v_phone !~ '^[0-9]{2,3}-?[0-9]{3,4}-?[0-9]{4}$' then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  insert into public.access_requests (
    visitor_hash, network_hash, visitor_key, name, phone, viewed_count
  ) values (
    p_visitor_hash, p_network_hash, v_key, v_name, v_phone,
    coalesce((v_state->>'viewed_count')::integer, 0)
  )
  on conflict (visitor_key) do nothing;

  return jsonb_build_object('status', 'pending', 'viewed_count', v_state->'viewed_count');
end;
$$;

-- 4) 관리자: 요청 목록 (대기 → 최신순)
create or replace function public.list_access_requests(p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if p_secret is null or not exists (
    select 1 from private.analytics_config
    where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(item) order by item.sort_order, item.requested_at desc), '[]'::jsonb)
  into v_result
  from (
    select r.id,
      r.visitor_key,
      r.name,
      r.phone,
      r.status,
      r.viewed_count,
      r.requested_at,
      r.decided_at,
      case r.status when 'pending' then 0 when 'blocked' then 1 else 2 end as sort_order,
      src.source_name,
      src.referrer_host,
      src.search_query
    from public.access_requests r
    left join lateral (
      select sv.source_name, sv.referrer_host, sv.search_query
      from public.site_visits sv
      where sv.is_entry
        and ((r.visitor_hash is not null and sv.visitor_hash = r.visitor_hash)
          or (r.network_hash is not null and sv.network_hash = r.network_hash))
      order by sv.visited_at desc
      limit 1
    ) src on true
    order by sort_order, r.requested_at desc
    limit 200
  ) item;

  return v_result;
end;
$$;

-- 5) 관리자: 허용 / 차단 / 대기 상태 변경
create or replace function public.set_access_status(
  p_secret text,
  p_id bigint,
  p_status text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is null or not exists (
    select 1 from private.analytics_config
    where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_status not in ('pending', 'free', 'blocked') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  update public.access_requests
  set status = p_status,
      decided_at = case when p_status = 'pending' then null else now() end,
      updated_at = now()
  where id = p_id;
end;
$$;

-- 6) 관리자: 방문자별 열람 내역 (매물별 조회수·마지막 조회·유입경로)
create or replace function public.get_visitor_views(
  p_secret text,
  p_visitor_key text,
  p_days integer default 90
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since timestamptz;
  v_views jsonb;
  v_sources jsonb;
begin
  if p_secret is null or not exists (
    select 1 from private.analytics_config
    where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_visitor_key is null or char_length(p_visitor_key) <> 64 then
    raise exception 'invalid_key' using errcode = '22023';
  end if;
  if p_days not in (7, 30, 90, 365) then
    p_days := 90;
  end if;
  v_since := now() - (p_days * interval '1 day');

  select coalesce(jsonb_agg(to_jsonb(item) order by item.last_viewed_at desc), '[]'::jsonb)
  into v_views
  from (
    select sv.property_number,
      count(*)::integer as view_count,
      max(sv.visited_at) as last_viewed_at,
      (array_agg(sv.source_name order by sv.visited_at desc))[1] as source_name,
      (array_agg(sv.referrer_host order by sv.visited_at desc))[1] as referrer_host,
      (array_agg(sv.search_query order by sv.visited_at desc))[1] as search_query
    from public.site_visits sv
    where sv.visited_at >= v_since
      and sv.property_number is not null
      and (sv.visitor_hash = p_visitor_key or sv.network_hash = p_visitor_key)
    group by sv.property_number
    order by max(sv.visited_at) desc
    limit 300
  ) item;

  select coalesce(jsonb_agg(to_jsonb(item) order by item.last_seen desc), '[]'::jsonb)
  into v_sources
  from (
    select sv.source_name,
      sv.referrer_host,
      sv.search_query,
      count(*)::integer as visit_count,
      max(sv.visited_at) as last_seen
    from public.site_visits sv
    where sv.visited_at >= v_since
      and sv.is_entry
      and (sv.visitor_hash = p_visitor_key or sv.network_hash = p_visitor_key)
    group by sv.source_name, sv.referrer_host, sv.search_query
    order by max(sv.visited_at) desc
    limit 20
  ) item;

  return jsonb_build_object('days', p_days, 'views', v_views, 'sources', v_sources);
end;
$$;

-- 7) 방문 기록: 차단·접수 대기 중인 방문자의 매물 상세 열람은 쌓지 않는다 (기존 함수 교체, 서명 동일)
create or replace function public.record_site_visit(
  p_secret text,
  p_visitor_hash text,
  p_network_hash text,
  p_pathname text,
  p_property_number text,
  p_is_entry boolean,
  p_source_type text,
  p_source_name text,
  p_referrer_host text,
  p_search_query text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is null or not exists (
    select 1 from private.analytics_config
    where secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_property_number is not null and exists (
    select 1 from public.access_requests r
    where r.status in ('blocked', 'pending')
      and ((p_visitor_hash is not null and r.visitor_hash = p_visitor_hash)
        or (p_network_hash is not null and r.network_hash = p_network_hash))
  ) then
    return;
  end if;
  insert into public.site_visits (
    visitor_hash, network_hash, pathname, property_number, is_entry,
    source_type, source_name, referrer_host, search_query
  ) values (
    p_visitor_hash, p_network_hash, p_pathname, p_property_number, p_is_entry,
    p_source_type, p_source_name, p_referrer_host, p_search_query
  );
end;
$$;

revoke all on function public.check_view_access(text,text,text,text) from public;
revoke all on function public.submit_access_request(text,text,text,text,text,text) from public;
revoke all on function public.list_access_requests(text) from public;
revoke all on function public.set_access_status(text,bigint,text) from public;
revoke all on function public.get_visitor_views(text,text,integer) from public;
grant execute on function public.check_view_access(text,text,text,text) to anon, authenticated, service_role;
grant execute on function public.submit_access_request(text,text,text,text,text,text) to anon, authenticated, service_role;
grant execute on function public.list_access_requests(text) to anon, authenticated, service_role;
grant execute on function public.set_access_status(text,bigint,text) to anon, authenticated, service_role;
grant execute on function public.get_visitor_views(text,text,integer) to anon, authenticated, service_role;

commit;
