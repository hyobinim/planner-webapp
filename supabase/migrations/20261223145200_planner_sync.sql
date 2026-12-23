create table public.daycirclet_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision between 1 and 9007199254740991),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot)='object' and snapshot->>'schema'='1'
    and jsonb_typeof(snapshot->'days')='object' and jsonb_typeof(snapshot->'settings')='object'
    and octet_length(snapshot::text)<=800000
  ),
  updated_at timestamptz not null default now()
);
alter table public.daycirclet_snapshots enable row level security;
revoke all on public.daycirclet_snapshots from public, anon, authenticated;
grant select, insert, update on public.daycirclet_snapshots to authenticated;
create policy "Read own planner" on public.daycirclet_snapshots for select to authenticated
  using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy "Insert own planner" on public.daycirclet_snapshots for insert to authenticated
  with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create policy "Update own planner" on public.daycirclet_snapshots for update to authenticated
  using ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false')
  with check ((select auth.uid())=user_id and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
