-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  bonos_ocultos — Soberanos y provincias que un admin sacó de la lista ║
-- ║  Ejecutar UNA VEZ en el SQL Editor de Supabase                        ║
-- ║  https://supabase.com/dashboard/project/wctnzrceulkskucejwjo/sql/new  ║
-- ╚══════════════════════════════════════════════════════════════════════╝
--
-- Los soberanos y las provincias no están en la tabla `bonds`: sus condiciones van en el
-- código (SOBERANOS y PROVINCIAS en index.html). Para sacar uno de Crédito USD sin tocar el
-- código, el admin lo marca acá con el ✕ de la tabla; desde "+ Nuevo bono" se vuelve a poner.
-- Sin esta tabla la página anda igual: el ✕ de esos bonos avisa que falta correr este archivo.

-- ────────── 1) Tabla ──────────
create table if not exists public.bonos_ocultos (
  ticker     text primary key,          -- el ticker de SOBERANOS o PROVINCIAS (GD30, BA37D)
  fecha      date not null default current_date,
  created_at timestamptz default now()
);

-- ────────── 2) Row Level Security: lectura pública, escritura con sesión (como bonds) ──────────
alter table public.bonos_ocultos enable row level security;

drop policy if exists "anyone can read bonos_ocultos" on public.bonos_ocultos;
create policy "anyone can read bonos_ocultos"
  on public.bonos_ocultos for select
  to anon, authenticated
  using (true);

drop policy if exists "auth users can write bonos_ocultos" on public.bonos_ocultos;
create policy "auth users can write bonos_ocultos"
  on public.bonos_ocultos for insert
  to authenticated
  with check (true);

drop policy if exists "auth users can delete bonos_ocultos" on public.bonos_ocultos;
create policy "auth users can delete bonos_ocultos"
  on public.bonos_ocultos for delete
  to authenticated
  using (true);
