-- four tables and one bucket keep track of field trips
-- teachers use an email link. students join anonymously with a code and nickname

create extension if not exists pgcrypto;

-- little bits we reuse below

create or replace function public.new_trip_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- skip letters and numbers that look alike when you type the code
  result text := '';
begin
  for i in 1..6 loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end $$;

create or replace function public.is_anonymous() returns boolean
language sql stable as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;

-- what we save for each trip

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  code text not null unique default public.new_trip_code() check (code ~ '^[A-Z0-9]{6}$'),
  route text[] not null default '{}',
  house_rules jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.visitors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id),
  unique (trip_id, nickname)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table public.exhibits (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  visitor_id uuid not null references public.visitors (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  data jsonb not null default '{}'::jsonb,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index visitors_trip_idx on public.visitors (trip_id);
create index rooms_trip_idx on public.rooms (trip_id);
create index exhibits_trip_idx on public.exhibits (trip_id);

-- run these checks as the owner so the rules don't keep calling each other
create or replace function public.is_trip_teacher(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and teacher_id = auth.uid())
$$;

create or replace function public.is_trip_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from visitors where trip_id = t and user_id = auth.uid())
$$;

create or replace function public.is_demo_trip(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and is_demo)
$$;

-- who can see or change each row

alter table public.trips enable row level security;
alter table public.visitors enable row level security;
alter table public.rooms enable row level security;
alter table public.exhibits enable row level security;

-- teachers manage their trips, students see the one they joined and anyone can try the demo
create policy "trips read" on public.trips for select
  using (is_demo or teacher_id = auth.uid() or public.is_trip_member(id));
create policy "trips create" on public.trips for insert to authenticated
  with check (teacher_id = auth.uid() and not public.is_anonymous() and not is_demo);
create policy "trips update" on public.trips for update to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid() and not is_demo);
create policy "trips delete" on public.trips for delete to authenticated
  using (teacher_id = auth.uid());

-- students can read and change their own row. teachers can see the whole roster
create policy "visitors read" on public.visitors for select
  using (user_id = auth.uid() or public.is_trip_teacher(trip_id) or public.is_demo_trip(trip_id));
create policy "visitors update own" on public.visitors for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "visitors removed by teacher" on public.visitors for delete to authenticated
  using (public.is_trip_teacher(trip_id));
-- join_trip() handles adding students so we don't allow direct inserts

-- the teacher builds the rooms and the class can read them
create policy "rooms read" on public.rooms for select
  using (public.is_trip_teacher(trip_id) or public.is_trip_member(trip_id) or public.is_demo_trip(trip_id));
create policy "rooms write" on public.rooms for all to authenticated
  using (public.is_trip_teacher(trip_id)) with check (public.is_trip_teacher(trip_id));

-- students make exhibits and the teacher decides which ones the class sees
create policy "exhibits read" on public.exhibits for select
  using (
    public.is_trip_teacher(trip_id)
    or public.is_demo_trip(trip_id)
    or exists (select 1 from public.visitors v where v.id = visitor_id and v.user_id = auth.uid())
    or (approved and public.is_trip_member(trip_id))
  );
create policy "exhibits create" on public.exhibits for insert to authenticated
  with check (exists (select 1 from public.visitors v where v.id = visitor_id and v.trip_id = exhibits.trip_id and v.user_id = auth.uid()) and not approved);
create policy "exhibits review" on public.exhibits for update to authenticated
  using (public.is_trip_teacher(trip_id)) with check (public.is_trip_teacher(trip_id));
create policy "exhibits delete" on public.exhibits for delete to authenticated
  using (public.is_trip_teacher(trip_id));

-- keep the teacher's roster up to date without a refresh
alter publication supabase_realtime add table public.visitors;

-- how a student gets into the trip

create or replace function public.join_trip(p_code text, p_nickname text)
returns table (trip_id uuid, trip_name text, route text[], house_rules jsonb, visitor_id uuid, nickname text)
language plpgsql security definer set search_path = public as $$
declare
  t trips%rowtype;
  v visitors%rowtype;
  nick text := btrim(p_nickname);
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if char_length(nick) not between 1 and 24 then raise exception 'Nicknames are 1 to 24 characters.' using errcode = '22023'; end if;
  select * into t from trips where code = upper(btrim(p_code)) and not is_demo;
  if not found then raise exception 'No trip has that code. Check it with your teacher.' using errcode = 'P0002'; end if;

  select * into v from visitors where visitors.trip_id = t.id and user_id = auth.uid();
  if not found then
    if exists (select 1 from visitors where visitors.trip_id = t.id and lower(visitors.nickname) = lower(nick)) then
      raise exception 'Someone on this trip already has that nickname. Try another.' using errcode = '23505';
    end if;
    insert into visitors (user_id, trip_id, nickname) values (auth.uid(), t.id, nick) returning * into v;
  end if;

  return query select t.id, t.name, t.route, t.house_rules, v.id, v.nickname;
end $$;

revoke all on function public.join_trip(text, text) from public, anon;
grant execute on function public.join_trip(text, text) to authenticated;

-- keep the teacher's pictures and readings private to this trip. 5 MB per file

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'text/plain'])
on conflict (id) do nothing;

-- give each trip its own folder under <trip id>/<file name>
create policy "uploads read by trip" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (public.is_trip_teacher(((storage.foldername(name))[1])::uuid) or public.is_trip_member(((storage.foldername(name))[1])::uuid)));
create policy "uploads added by teacher" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and public.is_trip_teacher(((storage.foldername(name))[1])::uuid));
create policy "uploads removed by teacher" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and public.is_trip_teacher(((storage.foldername(name))[1])::uuid));

-- let anyone try the judges' demo

with demo as (
  insert into public.trips (teacher_id, name, code, route, house_rules, is_demo)
  values (null, 'Demo trip: Ms. Rivera''s 8th grade (sample data)', 'DEMO00',
          array['I.1', 'I.4', 'I.6', 'II.1', 'II.3', 'III.1', 'III.5'],
          '["Use AI to explain, not to answer for you.", "Say when you used AI and how.", "Check every fact AI gives you against a real source.", "Never paste in anyone''s personal information."]'::jsonb,
          true)
  returning id
)
insert into public.visitors (user_id, trip_id, nickname, progress)
select null, demo.id, v.nickname, v.progress::jsonb
from demo, (values
  ('Comet',   '{"rooms":["I.1","I.4","I.6","II.1","II.3","III.1","III.5"],"xp":520,"stuck":[]}'),
  ('Maple',   '{"rooms":["I.1","I.4","I.6","II.1"],"xp":300,"stuck":["II.3"]}'),
  ('Pixel',   '{"rooms":["I.1","I.4"],"xp":140,"stuck":["I.6"]}'),
  ('Juniper', '{"rooms":["I.1","I.4","I.6","II.1","II.3"],"xp":380,"stuck":[]}'),
  ('Orbit',   '{"rooms":["I.1"],"xp":60,"stuck":["I.4"]}'),
  ('Sparrow', '{"rooms":["I.1","I.4","I.6","II.1","II.3","III.1"],"xp":450,"stuck":["III.5"]}'),
  ('Quartz',  '{"rooms":[],"xp":0,"stuck":["I.1"]}'),
  ('Fable',   '{"rooms":["I.1","I.4","I.6"],"xp":210,"stuck":[]}')
) as v (nickname, progress);
