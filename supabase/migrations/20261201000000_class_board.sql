-- add a scoreboard and a goal the class works on together
-- show nicknames, XP and rooms finished within the trip and let students opt out
-- everyone's finished rooms count toward the same target

alter table public.visitors add column if not exists show_on_board boolean not null default true;
alter table public.trips add column if not exists class_goal int not null default 50 check (class_goal between 1 and 10000);

create or replace function public._arr_len(j jsonb) returns int
language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then jsonb_array_length(j) else 0 end
$$;

-- only the class and teacher can check the scores unless it's the demo
create or replace function public.trip_board(p_trip uuid)
returns table (nickname text, xp int, rooms int, latches int, is_me boolean)
language sql stable security definer set search_path = public as $$
  select v.nickname,
         coalesce((v.progress ->> 'xp')::int, 0),
         public._arr_len(v.progress -> 'rooms'),
         public._arr_len(v.progress -> 'latches'),
         coalesce(v.user_id = auth.uid(), false)
  from visitors v
  where v.trip_id = p_trip
    and (v.show_on_board or v.user_id = auth.uid())
    and (public.is_trip_member(p_trip) or public.is_trip_teacher(p_trip) or public.is_demo_trip(p_trip))
  order by 2 desc, 3 desc, 1
  limit 50
$$;

-- compare the class total to the trip goal
create or replace function public.trip_goal(p_trip uuid)
returns table (total int, goal int, visitors int)
language sql stable security definer set search_path = public as $$
  select coalesce(sum(public._arr_len(v.progress -> 'rooms')), 0)::int,
         t.class_goal,
         count(v.id)::int
  from trips t
  left join visitors v on v.trip_id = t.id
  where t.id = p_trip
    and (public.is_trip_member(p_trip) or public.is_trip_teacher(p_trip) or t.is_demo)
  group by t.class_goal
$$;

revoke all on function public.trip_board(uuid) from public;
revoke all on function public.trip_goal(uuid) from public;
grant execute on function public.trip_board(uuid) to anon, authenticated;
grant execute on function public.trip_goal(uuid) to anon, authenticated;

-- set the demo goal close enough that judges can see the bar almost full
update public.trips set class_goal = 30 where is_demo;
