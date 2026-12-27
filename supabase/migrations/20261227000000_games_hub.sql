-- The existing Paircast rooms are temporary. This schema stores durable groups
-- and completed replays only. No grants, policies or triggers on existing objects.
create schema games_hub;
revoke all on schema games_hub from public, anon, authenticated;

-- Match String.trim() even when the database locale treats Unicode spaces differently.
create function games_hub.trim_name(value text) returns text
language sql immutable strict set search_path = '' as $$
  select btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
$$;

create table games_hub.groups (
  id uuid primary key,
  name text not null check (char_length(games_hub.trim_name(name)) between 1 and 100)
);

create table games_hub.members (
  group_id uuid references games_hub.groups on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (group_id, user_id)
);
create index members_by_user on games_hub.members(user_id);

-- A name is never an account identifier. A guest can play before claiming.
create table games_hub.players (
  group_id uuid references games_hub.groups on delete cascade,
  id uuid,
  name text not null check (char_length(games_hub.trim_name(name)) between 1 and 100),
  user_id uuid references auth.users on delete set null,
  primary key (group_id, id),
  unique (group_id, user_id)
);

create table games_hub.claims (
  group_id uuid,
  player_id uuid,
  user_id uuid,
  primary key (group_id, user_id),
  foreign key (group_id, user_id) references games_hub.members on delete cascade,
  foreign key (group_id, player_id) references games_hub.players on delete cascade
);

create table games_hub.invites (
  token_hash bytea primary key,
  group_id uuid not null references games_hub.groups on delete cascade,
  expires_at timestamptz not null
);
create index invites_by_group on games_hub.invites(group_id);

create table games_hub.sessions (
  id uuid primary key,
  seq bigint generated always as identity unique,
  owner_id uuid not null,
  group_id uuid references games_hub.groups on delete cascade,
  data jsonb not null check (
    jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1048576
    and (data->>'id') is not distinct from id::text
    and (data->>'game' in ('manic-minute','mafia','night-shift','paircast')) is true
    and jsonb_typeof(data->'events') is not distinct from 'array'
    and jsonb_typeof(data->'players') is not distinct from 'array'
  ),
  saved_at timestamptz not null default now()
);
create index sessions_by_group on games_hub.sessions(group_id);
create index personal_sessions on games_hub.sessions(owner_id) where group_id is null;

-- Default deny. Only the narrow RPCs below can access these tables. All
-- privileged functions have a fixed search path and take identity from auth.
alter table games_hub.groups enable row level security;
alter table games_hub.members enable row level security;
alter table games_hub.players enable row level security;
alter table games_hub.claims enable row level security;
alter table games_hub.invites enable row level security;
alter table games_hub.sessions enable row level security;
revoke all on all tables in schema games_hub from public, anon, authenticated;

create function games_hub.caller() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Sign in to sync games';
  end if;
  return auth.uid();
end $$;

-- Lock the group for mutations, so membership changes, invite redemption
-- and competing claims check the latest committed state in the same order.
create function games_hub.require_member(p_group uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from games_hub.groups where id = p_group for update;
  if not exists (select from games_hub.members
                 where group_id = p_group and user_id = games_hub.caller()) then
    raise insufficient_privilege using message = 'Group membership required';
  end if;
end $$;

create function public.hub_add_player(p_group uuid, p_player uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform games_hub.require_member(p_group);
  if (select count(*) from games_hub.players where group_id = p_group) >= 128
    and not exists (select from games_hub.players where group_id = p_group and id = p_player)
  then raise invalid_parameter_value using message = 'Roster is full'; end if;
  insert into games_hub.players(group_id, id, name)
  values (p_group, p_player, games_hub.trim_name(p_name)) on conflict (group_id, id) do nothing;
  return p_player;
end $$;

create function public.hub_create_group(p_group uuid, p_name text, p_players jsonb default '[]')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := games_hub.caller();
  player record;
begin
  if jsonb_array_length(p_players) > 128
  then raise invalid_parameter_value using message = 'Roster is full'; end if;
  insert into games_hub.groups(id, name) values (p_group, games_hub.trim_name(p_name))
  on conflict do nothing;
  if not found then
    if exists (select from games_hub.members where group_id = p_group and user_id = me)
    then return p_group; end if;
    raise unique_violation using message = 'Group ID unavailable';
  end if;
  insert into games_hub.members values (p_group, me);
  for player in select * from jsonb_to_recordset(p_players) as p(id uuid, name text)
  loop
    perform public.hub_add_player(p_group, player.id, player.name);
  end loop;
  return p_group;
end $$;

create function public.hub_invite(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text := gen_random_uuid()::text;
begin
  perform games_hub.require_member(p_group);
  delete from games_hub.invites where group_id = p_group and expires_at <= clock_timestamp();
  insert into games_hub.invites values
    (sha256(convert_to(token, 'UTF8')), p_group, clock_timestamp() + interval '7 days');
  return token;
end $$;

create function public.hub_join(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := games_hub.caller();
  token_digest bytea := sha256(convert_to(p_token, 'UTF8'));
  target uuid;
begin
  select g.id into target from games_hub.groups g
  join games_hub.invites i on i.group_id = g.id
  where i.token_hash = token_digest for update of g;
  if target is null or not exists (
    select from games_hub.invites where token_hash = token_digest and expires_at > clock_timestamp()
  ) then
    raise invalid_parameter_value using message = 'Invalid or expired invitation';
  end if;
  insert into games_hub.members values (target, me) on conflict do nothing;
  return target;
end $$;

create function public.hub_remove_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform games_hub.require_member(p_group);
  if not exists (select from games_hub.members where group_id = p_group and user_id <> p_user)
  then raise invalid_parameter_value using message = 'A group needs at least one member'; end if;
  delete from games_hub.members where group_id = p_group and user_id = p_user;
  if found then
    -- Otherwise someone just removed could immediately rejoin on the old link.
    delete from games_hub.invites where group_id = p_group;
  end if;
end $$;

create function public.hub_claim(p_group uuid, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := games_hub.caller();
begin
  perform games_hub.require_member(p_group);
  if not exists (select from games_hub.players
                 where group_id = p_group and id = p_player and user_id is null)
     or exists (select from games_hub.players where group_id = p_group and user_id = me)
  then raise invalid_parameter_value using message = 'Profile already linked or unavailable'; end if;
  insert into games_hub.claims values (p_group, p_player, me)
    on conflict (group_id, user_id) do update set player_id = excluded.player_id;
end $$;

create function public.hub_approve(p_group uuid, p_player uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform games_hub.require_member(p_group);
  if p_user = auth.uid() then
    raise insufficient_privilege using message = 'Another member must approve your claim';
  end if;
  update games_hub.players set user_id = p_user
  where group_id = p_group and id = p_player and user_id is null
    and exists (select from games_hub.claims
                where group_id = p_group and player_id = p_player and user_id = p_user);
  if not found then raise invalid_parameter_value using message = 'No matching claim'; end if;
  delete from games_hub.claims where group_id = p_group and player_id = p_player;
end $$;

-- Replays are immutable. A retry after an acknowledged or lost write must
-- never overwrite an earlier result or undo a later assignment to a group.
create function public.hub_save(p_id uuid, p_data jsonb, p_group uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := games_hub.caller();
begin
  if p_group is not null then perform games_hub.require_member(p_group); end if;
  insert into games_hub.sessions(id, owner_id, group_id, data)
    values (p_id, me, p_group, p_data) on conflict do nothing;
  if not found and not exists (
    select from games_hub.sessions where id = p_id and owner_id = me
    and (p_group is null or group_id = p_group) and data = p_data
  ) then
    raise unique_violation using message = 'Session ID unavailable';
  end if;
  return p_id;
end $$;

create function public.hub_assign(p_id uuid, p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform games_hub.require_member(p_group);
  update games_hub.sessions set group_id = p_group
  where id = p_id and owner_id = auth.uid() and (group_id is null or group_id = p_group);
  if not found then raise insufficient_privilege using message = 'Personal game required'; end if;
end $$;

-- The extra row distinguishes an exact page from a page with older replays.
-- The cursor is exclusive and never relies on contiguous IDs or unique times.
create function public.hub_snapshot(p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := games_hub.caller();
begin
  return (
    with mine as (select group_id from games_hub.members where user_id = me),
    visible as (
      select s.* from games_hub.sessions s
      where (p_before is null or s.seq < p_before)
        and ((s.group_id is null and s.owner_id = me) or s.group_id in (select group_id from mine))
      order by s.seq desc limit 21
    )
    select jsonb_build_object(
      'groups', array(
        select jsonb_build_object(
          'id', g.id, 'name', g.name,
          'members', array(select m.user_id from games_hub.members m where m.group_id = g.id order by m.user_id),
          'players', array(
            select jsonb_build_object('id', p.id, 'name', p.name, 'userId', p.user_id)
            from games_hub.players p where p.group_id = g.id order by p.name, p.id),
          'claims', array(
            select jsonb_build_object('playerId', c.player_id, 'userId', c.user_id)
            from games_hub.claims c where c.group_id = g.id order by c.user_id)
        ) from games_hub.groups g
        where p_before is null and g.id in (select group_id from mine) order by g.name, g.id
      ),
      'sessions', array(
        select jsonb_build_object('id', s.id, 'groupId', s.group_id, 'ownerId', s.owner_id, 'data', s.data)
        from visible s order by s.seq desc limit 20
      ),
      'next', case when (select count(*) from visible) > 20 then
        (select seq from visible order by seq desc limit 1 offset 19)
      end
    )
  );
end $$;

-- Supabase installations may grant explicit defaults to anon as well as PUBLIC.
do $$
declare f regprocedure;
begin
  foreach f in array array[
    'public.hub_add_player(uuid,uuid,text)'::regprocedure,
    'public.hub_create_group(uuid,text,jsonb)'::regprocedure,
    'public.hub_invite(uuid)'::regprocedure,
    'public.hub_join(text)'::regprocedure,
    'public.hub_remove_member(uuid,uuid)'::regprocedure,
    'public.hub_claim(uuid,uuid)'::regprocedure,
    'public.hub_approve(uuid,uuid,uuid)'::regprocedure,
    'public.hub_save(uuid,jsonb,uuid)'::regprocedure,
    'public.hub_assign(uuid,uuid)'::regprocedure,
    'public.hub_snapshot(bigint)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
