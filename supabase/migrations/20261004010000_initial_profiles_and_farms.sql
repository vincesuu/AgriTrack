create type public.bohol_location as enum (
  'Tagbilaran City',
  'Alburquerque',
  'Alicia',
  'Anda',
  'Antequera',
  'Baclayon',
  'Balilihan',
  'Batuan',
  'Bien Unido',
  'Bilar',
  'Buenavista',
  'Calape',
  'Candijay',
  'Carmen',
  'Catigbian',
  'Clarin',
  'Corella',
  'Cortes',
  'Dagohoy',
  'Danao',
  'Dauis',
  'Dimiao',
  'Duero',
  'Garcia Hernandez',
  'Getafe',
  'Guindulman',
  'Inabanga',
  'Jagna',
  'Lila',
  'Loay',
  'Loboc',
  'Loon',
  'Mabini',
  'Maribojoc',
  'Panglao',
  'Pilar',
  'President Carlos P. Garcia',
  'Sagbayan',
  'San Isidro',
  'San Miguel',
  'Sevilla',
  'Sierra Bullones',
  'Sikatuna',
  'Talibon',
  'Trinidad',
  'Tubigon',
  'Ubay',
  'Valencia'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  municipality public.bohol_location,
  province text not null default 'Bohol',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  farm_name text not null,
  municipality public.bohol_location not null,
  province text not null default 'Bohol',
  area_hectares numeric(12, 3) not null check (area_hectares > 0),
  primary_crop text not null,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index farms_owner_id_idx on public.farms (owner_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger farms_set_updated_at
before update on public.farms
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.farms enable row level security;

create policy "Farmers can read their own profile"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

create policy "Farmers can create their own profile"
on public.profiles
for insert
to authenticated
with check ((select auth.uid()) = id);

create policy "Farmers can update their own profile"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Farmers can delete their own profile"
on public.profiles
for delete
to authenticated
using ((select auth.uid()) = id);

create policy "Farmers can read their own farms"
on public.farms
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Farmers can create their own farms"
on public.farms
for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Farmers can update their own farms"
on public.farms
for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Farmers can delete their own farms"
on public.farms
for delete
to authenticated
using ((select auth.uid()) = owner_id);

revoke all on table public.profiles, public.farms from public, anon;
grant select, insert, update, delete on table public.profiles, public.farms
to authenticated;
