-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  bonds.sim_mep — Símbolo en dólar MEP de las provincias nuevas        ║
-- ║  Ejecutar UNA VEZ en el SQL Editor de Supabase                        ║
-- ║  https://supabase.com/dashboard/project/wctnzrceulkskucejwjo/sql/new  ║
-- ╚══════════════════════════════════════════════════════════════════════╝
--
-- "+ Nuevo bono" carga también provincias y soberanos en la tabla `bonds` (el sector dice qué
-- son). Los soberanos toman el precio MEP solos (GD35 → GD35D), pero las provincias tienen un
-- símbolo propio en data912 que no sale del ticker (BA37D → BA7DD): va en esta columna.
-- Sin la columna la página anda igual: la provincia queda con precio en pesos o a mano.
-- No cambia la seguridad: la tabla sigue con su RLS (lectura pública, escritura con sesión).

alter table public.bonds add column if not exists sim_mep text;
