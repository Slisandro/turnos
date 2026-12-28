-- Plataforma de turnos: esquema inicial.
-- Toda la lógica pasa por la API (NestJS). Las apps usan Supabase solo para el login.

create extension if not exists btree_gist with schema extensions;
create extension if not exists unaccent with schema extensions; -- buscar "olavarria" encuentra "Olavarría"

create type public.rol_miembro as enum ('dueno', 'empleado');
create type public.estado_turno as enum ('pendiente', 'confirmado', 'cancelado', 'completado', 'ausente');
create type public.origen_turno as enum ('app', 'panel');

-- Un perfil por cada usuario de Supabase Auth
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  telefono text,
  creado_en timestamptz not null default now()
);

create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, nombre, telefono)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', ''), new.raw_user_meta_data ->> 'telefono');
  return new;
end $$;

create trigger al_crear_usuario after insert on auth.users
for each row execute function public.crear_perfil();

-- Por si el proyecto ya tenía usuarios
insert into public.perfiles (id, nombre)
select id, coalesce(raw_user_meta_data ->> 'nombre', '') from auth.users;

create table public.negocios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null,
  descripcion text not null default '',
  direccion text not null default '',
  ciudad text not null default '',
  telefono text not null default '',
  zona_horaria text not null default 'America/Argentina/Buenos_Aires',
  intervalo_min int not null default 30 check (intervalo_min between 5 and 240),
  anticipacion_min int not null default 60 check (anticipacion_min >= 0),
  cancelacion_min int not null default 120 check (cancelacion_min >= 0),
  max_dias int not null default 60 check (max_dias between 1 and 365),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.miembros (
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  rol public.rol_miembro not null,
  primary key (negocio_id, usuario_id)
);
create index on public.miembros (usuario_id);

create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null,
  descripcion text not null default '',
  duracion_min int not null check (duracion_min between 5 and 1440),
  precio int not null default 0 check (precio >= 0), -- pesos enteros
  activo boolean not null default true,
  unique (id, negocio_id)
);
create index on public.servicios (negocio_id);

-- Quien (o lo que) se reserva: una persona, una cancha, un consultorio
create table public.profesionales (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  nombre text not null,
  activo boolean not null default true,
  unique (id, negocio_id)
);
create index on public.profesionales (negocio_id);

-- Las claves compuestas impiden mezclar datos de dos negocios
create table public.profesional_servicios (
  negocio_id uuid not null,
  profesional_id uuid not null,
  servicio_id uuid not null,
  primary key (profesional_id, servicio_id),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade,
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id) on delete cascade
);
create index on public.profesional_servicios (servicio_id);

create table public.horarios (
  id uuid primary key default gen_random_uuid(),
  profesional_id uuid not null references public.profesionales (id) on delete cascade,
  dia_semana int not null check (dia_semana between 1 and 7), -- 1 = lunes, 7 = domingo
  desde time not null,
  hasta time not null,
  check (hasta > desde)
);
create index on public.horarios (profesional_id);

-- Feriados, vacaciones, etc. Sin profesional = afecta a todo el negocio
create table public.bloqueos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid,
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text not null default '',
  check (fin > inicio),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id) on delete cascade
);
create index on public.bloqueos (negocio_id, inicio);

-- usuario_id es null cuando el negocio carga a mano a alguien sin cuenta
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  usuario_id uuid references public.perfiles (id) on delete set null,
  nombre text not null,
  telefono text,
  unique (negocio_id, usuario_id),
  unique (id, negocio_id)
);
create index on public.clientes (usuario_id);

create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  profesional_id uuid not null,
  servicio_id uuid not null,
  cliente_id uuid not null,
  inicio timestamptz not null,
  fin timestamptz not null,
  estado public.estado_turno not null default 'confirmado',
  origen public.origen_turno not null,
  precio int not null, -- copia del precio al momento de reservar
  nota text not null default '',
  creado_en timestamptz not null default now(),
  cancelado_en timestamptz,
  check (fin > inicio),
  foreign key (profesional_id, negocio_id) references public.profesionales (id, negocio_id),
  foreign key (servicio_id, negocio_id) references public.servicios (id, negocio_id),
  foreign key (cliente_id, negocio_id) references public.clientes (id, negocio_id),
  -- La garantía contra reservas dobles, aunque lleguen dos pedidos a la vez
  constraint turnos_sin_superposicion exclude using gist (
    profesional_id with =,
    tstzrange(inicio, fin) with &&
  ) where (estado in ('pendiente', 'confirmado'))
);
create index on public.turnos (negocio_id, inicio);
create index on public.turnos (cliente_id);

-- RLS activado y sin políticas: con la clave pública no se puede leer ni escribir nada.
-- La API se conecta como dueña de las tablas, así que no la afecta.
alter table public.perfiles enable row level security;
alter table public.negocios enable row level security;
alter table public.miembros enable row level security;
alter table public.servicios enable row level security;
alter table public.profesionales enable row level security;
alter table public.profesional_servicios enable row level security;
alter table public.horarios enable row level security;
alter table public.bloqueos enable row level security;
alter table public.clientes enable row level security;
alter table public.turnos enable row level security;
