-- 在 Supabase 项目的 SQL Editor 粘贴并执行本文件，可重复执行。
-- 在站点部署环境配置 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY 后重新部署。
-- 同一口令关联同一份进度，请使用长且唯一的个人口令。

begin;

create table if not exists public.study_sync_records (
  sync_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.study_sync_records enable row level security;
revoke all on table public.study_sync_records from public, anon, authenticated;

create or replace function public.get_study_sync_record(p_sync_key text)
returns table (payload jsonb, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_sync_key is null or char_length(p_sync_key) < 32 then
    raise exception 'Invalid sync key' using errcode = '22023';
  end if;

  return query
    select records.payload, records.updated_at
    from public.study_sync_records as records
    where records.sync_key = p_sync_key;
end;
$$;

create or replace function public.upsert_study_sync_record(p_sync_key text, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_sync_key is null or char_length(p_sync_key) < 32 then
    raise exception 'Invalid sync key' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Invalid progress payload' using errcode = '22023';
  end if;

  -- 客户端随写入携带拉取时的行时间戳。并发写入冲突后重新拉取并合并。
  insert into public.study_sync_records as records (sync_key, payload)
  values (p_sync_key, p_payload - '_syncExpectedUpdatedAt')
  on conflict (sync_key) do update
    set payload = excluded.payload,
        updated_at = greatest(clock_timestamp(), records.updated_at + interval '1 microsecond')
    where not (p_payload ? '_syncExpectedUpdatedAt')
       or records.updated_at = (p_payload ->> '_syncExpectedUpdatedAt')::timestamptz;

  if not found then
    raise exception 'Sync record was updated' using errcode = '40001';
  end if;
end;
$$;

revoke all on function public.get_study_sync_record(text) from public;
revoke all on function public.upsert_study_sync_record(text, jsonb) from public;
grant execute on function public.get_study_sync_record(text) to anon, authenticated;
grant execute on function public.upsert_study_sync_record(text, jsonb) to anon, authenticated;

commit;
