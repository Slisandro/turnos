-- Invitaciones pendientes para sumar empleados al panel.
-- Se convierten en miembros cuando la persona entra con ese email.
create table public.invitaciones_miembros (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios (id) on delete cascade,
  email text not null check (email = lower(email)),
  creado_en timestamptz not null default now(),
  unique (negocio_id, email)
);
create index on public.invitaciones_miembros (email);

alter table public.invitaciones_miembros enable row level security;
