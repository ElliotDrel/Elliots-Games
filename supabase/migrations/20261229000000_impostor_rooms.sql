-- Impostor rooms hold every player's secret. Only the server can read or update
-- one. Clients receive a version number and ask the server for their own view.
create table public.impostor_rooms (
  id uuid primary key,
  code text not null unique,
  state jsonb not null,
  version bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.impostor_rooms enable row level security;
revoke all on public.impostor_rooms from anon, authenticated, public;
grant select, insert, update, delete on public.impostor_rooms to service_role;
create index impostor_rooms_updated_at_idx on public.impostor_rooms (updated_at);

-- Paircast's trigger bumps the version and sends only that number to room:<id>.
create trigger notify_impostor_room_change before insert or update on public.impostor_rooms
for each row execute function public.room_changed();

-- Let finished games join the shared history. Everything but the list is unchanged.
alter table games_hub.sessions drop constraint sessions_check;
alter table games_hub.sessions add constraint sessions_check check (
  jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1048576
  and (data->>'id') is not distinct from id::text
  and (data->>'game' in ('manic-minute','mafia','night-shift','paircast','impostor')) is true
  and jsonb_typeof(data->'events') is not distinct from 'array'
  and jsonb_typeof(data->'players') is not distinct from 'array'
);
