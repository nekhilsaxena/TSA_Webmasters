-- give the API roles access here since newer Supabase projects skip that step
-- the earlier rules still control which rows you can see

grant usage on schema public to anon, authenticated;

grant select on public.trips, public.visitors, public.rooms, public.exhibits to anon, authenticated;
grant insert, update, delete on public.trips, public.rooms, public.exhibits to authenticated;
grant update, delete on public.visitors to authenticated; -- go through join_trip() to add a student

-- these run as whoever's signed in when a rule or default needs them
grant execute on function public.is_trip_teacher(uuid), public.is_trip_member(uuid), public.is_demo_trip(uuid),
  public.is_anonymous(), public.new_trip_code() to anon, authenticated;
