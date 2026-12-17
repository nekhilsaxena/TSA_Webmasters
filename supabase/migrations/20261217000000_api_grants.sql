-- Newer Supabase projects no longer grant the API roles access to new tables, so grant it here.
-- Row-level security from the earlier migrations still decides which rows each role sees.

grant usage on schema public to anon, authenticated;

grant select on public.trips, public.visitors, public.rooms, public.exhibits to anon, authenticated;
grant insert, update, delete on public.trips, public.rooms, public.exhibits to authenticated;
grant update, delete on public.visitors to authenticated; -- students join only through join_trip()

-- Policies and column defaults call these as the signed-in role.
grant execute on function public.is_trip_teacher(uuid), public.is_trip_member(uuid), public.is_demo_trip(uuid),
  public.is_anonymous(), public.new_trip_code() to anon, authenticated;
