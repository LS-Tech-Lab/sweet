-- ============================================================================
-- Sweet Mila's · esquema de la nube (Supabase / Postgres)
-- GENERADO con: npx tsx scripts/generar-supabase.ts  (no lo edites a mano)
-- Ejecútalo completo en Supabase → SQL Editor → New query → Run.
-- Una sola cuenta: cada fila pertenece a negocio_id = auth.uid() (tu usuario).
-- ============================================================================

create table if not exists public.categorias (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null,
  nombre text not null,
  entra_costeo integer not null default 1,
  check (tipo in ('material', 'producto', 'receta'))
);
create index if not exists categorias_negocio_idx on public.categorias (negocio_id);

create table if not exists public.proveedores (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  telefono text,
  notas text,
  creado_en text not null
);
create index if not exists proveedores_negocio_idx on public.proveedores (negocio_id);

create table if not exists public.clientes (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  telefono text,
  notas text,
  creado_en text not null
);
create index if not exists clientes_negocio_idx on public.clientes (negocio_id);

create table if not exists public.materiales (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  categoria_id uuid references public.categorias(id) on delete set null,
  unidad_base text not null,
  politica_costo text not null default 'ultimo',
  notas text,
  activo integer not null default 1,
  codigo_legado text,
  creado_en text not null,
  actualizado_en text not null,
  check (unidad_base in ('g', 'ml', 'un')),
  check (politica_costo in ('ultimo', 'promedio3', 'maximo'))
);
create index if not exists materiales_negocio_idx on public.materiales (negocio_id);
create index if not exists materiales_categoria_id_idx on public.materiales (categoria_id);

create table if not exists public.material_presentaciones (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  material_id uuid not null references public.materiales(id) on delete cascade,
  descripcion text not null,
  cantidad_base double precision not null,
  precio_ref double precision,
  es_default integer not null default 0,
  check (cantidad_base > 0)
);
create index if not exists material_presentaciones_negocio_idx on public.material_presentaciones (negocio_id);
create index if not exists material_presentaciones_material_id_idx on public.material_presentaciones (material_id);

create table if not exists public.material_alias (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  texto text not null,
  material_id uuid not null references public.materiales(id) on delete cascade,
  presentacion_id uuid references public.material_presentaciones(id) on delete set null
);
create index if not exists material_alias_negocio_idx on public.material_alias (negocio_id);
create index if not exists material_alias_material_id_idx on public.material_alias (material_id);
create index if not exists material_alias_presentacion_id_idx on public.material_alias (presentacion_id);

create table if not exists public.material_equivalencias (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  material_id uuid not null references public.materiales(id) on delete cascade,
  unidad text not null,
  factor_base double precision not null,
  check (factor_base > 0)
);
create index if not exists material_equivalencias_negocio_idx on public.material_equivalencias (negocio_id);
create index if not exists material_equivalencias_material_id_idx on public.material_equivalencias (material_id);

create table if not exists public.recetas (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  categoria_id uuid references public.categorias(id) on delete set null,
  presentacion text,
  rendimiento_und double precision,
  pct_mano_obra double precision not null default 0,
  pct_gas double precision not null default 0,
  pct_mantenimiento double precision not null default 0,
  factor_precio double precision not null default 1,
  precio_venta double precision,
  alergenos text,
  notas text,
  activa integer not null default 1,
  codigo_legado text,
  creado_en text not null,
  actualizado_en text
);
create index if not exists recetas_negocio_idx on public.recetas (negocio_id);
create index if not exists recetas_categoria_id_idx on public.recetas (categoria_id);

create table if not exists public.receta_lineas (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  receta_id uuid not null references public.recetas(id) on delete cascade,
  componente text not null default 'Receta',
  tipo text not null default 'base',
  material_id uuid references public.materiales(id) on delete no action,
  subreceta_id uuid references public.recetas(id) on delete no action,
  cantidad double precision not null,
  incluido_en_costo integer not null default 1,
  nota text,
  check (tipo in ('base', 'opcional')),
  check ((material_id is not null) <> (subreceta_id is not null))
);
create index if not exists receta_lineas_negocio_idx on public.receta_lineas (negocio_id);
create index if not exists receta_lineas_receta_id_idx on public.receta_lineas (receta_id);
create index if not exists receta_lineas_material_id_idx on public.receta_lineas (material_id);
create index if not exists receta_lineas_subreceta_id_idx on public.receta_lineas (subreceta_id);

create table if not exists public.productos (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  precio double precision not null,
  notas text,
  creado_en text not null,
  receta_id uuid references public.recetas(id) on delete set null,
  categoria_id uuid references public.categorias(id) on delete set null,
  check (precio >= 0)
);
create index if not exists productos_negocio_idx on public.productos (negocio_id);
create index if not exists productos_receta_id_idx on public.productos (receta_id);
create index if not exists productos_categoria_id_idx on public.productos (categoria_id);

create table if not exists public.encargos (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete no action,
  descripcion text not null,
  fecha_entrega text not null,
  hora_entrega text not null,
  estado text not null,
  precio_total double precision not null,
  abono double precision not null default 0,
  notas text,
  creado_en text not null,
  check (fecha_entrega ~ '^\d{4}-\d{2}-\d{2}$'),
  check (hora_entrega ~ '^\d{2}:\d{2}$'),
  check (estado in ('pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado')),
  check (precio_total >= 0)
);
create index if not exists encargos_negocio_idx on public.encargos (negocio_id);
create index if not exists encargos_cliente_id_idx on public.encargos (cliente_id);

create table if not exists public.pagos (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  encargo_id uuid not null references public.encargos(id) on delete cascade,
  fecha text not null,
  monto double precision not null,
  tipo text not null,
  check (fecha ~ '^\d{4}-\d{2}-\d{2}$'),
  check (tipo in ('abono', 'saldo'))
);
create index if not exists pagos_negocio_idx on public.pagos (negocio_id);
create index if not exists pagos_encargo_id_idx on public.pagos (encargo_id);

create table if not exists public.compras (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha text not null,
  proveedor text,
  descripcion text not null,
  monto double precision not null,
  proveedor_id uuid references public.proveedores(id) on delete set null,
  moneda text not null default 'USD',
  tasa_bs double precision,
  origen text not null default 'manual',
  check (fecha ~ '^\d{4}-\d{2}-\d{2}$')
);
create index if not exists compras_negocio_idx on public.compras (negocio_id);
create index if not exists compras_proveedor_id_idx on public.compras (proveedor_id);

create table if not exists public.compra_lineas (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  compra_id uuid not null references public.compras(id) on delete cascade,
  material_id uuid references public.materiales(id) on delete set null,
  presentacion_id uuid references public.material_presentaciones(id) on delete set null,
  descripcion text not null,
  cantidad double precision not null,
  precio_unit double precision,
  importe double precision not null
);
create index if not exists compra_lineas_negocio_idx on public.compra_lineas (negocio_id);
create index if not exists compra_lineas_compra_id_idx on public.compra_lineas (compra_id);
create index if not exists compra_lineas_material_id_idx on public.compra_lineas (material_id);
create index if not exists compra_lineas_presentacion_id_idx on public.compra_lineas (presentacion_id);

create table if not exists public.gastos (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha text not null,
  descripcion text not null,
  monto double precision not null,
  check (fecha ~ '^\d{4}-\d{2}-\d{2}$')
);
create index if not exists gastos_negocio_idx on public.gastos (negocio_id);

create table if not exists public.fotos (
  id uuid primary key,
  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  encargo_id uuid not null references public.encargos(id) on delete cascade,
  archivo text not null,
  creado_en text not null,
  subida integer not null default 0
);
create index if not exists fotos_negocio_idx on public.fotos (negocio_id);
create index if not exists fotos_encargo_id_idx on public.fotos (encargo_id);

-- Seguridad por fila: cada usuario solo ve y modifica lo suyo
alter table public.categorias enable row level security;
drop policy if exists "solo el dueño" on public.categorias;
create policy "solo el dueño" on public.categorias for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.proveedores enable row level security;
drop policy if exists "solo el dueño" on public.proveedores;
create policy "solo el dueño" on public.proveedores for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.clientes enable row level security;
drop policy if exists "solo el dueño" on public.clientes;
create policy "solo el dueño" on public.clientes for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.materiales enable row level security;
drop policy if exists "solo el dueño" on public.materiales;
create policy "solo el dueño" on public.materiales for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.material_presentaciones enable row level security;
drop policy if exists "solo el dueño" on public.material_presentaciones;
create policy "solo el dueño" on public.material_presentaciones for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.material_alias enable row level security;
drop policy if exists "solo el dueño" on public.material_alias;
create policy "solo el dueño" on public.material_alias for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.material_equivalencias enable row level security;
drop policy if exists "solo el dueño" on public.material_equivalencias;
create policy "solo el dueño" on public.material_equivalencias for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.recetas enable row level security;
drop policy if exists "solo el dueño" on public.recetas;
create policy "solo el dueño" on public.recetas for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.receta_lineas enable row level security;
drop policy if exists "solo el dueño" on public.receta_lineas;
create policy "solo el dueño" on public.receta_lineas for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.productos enable row level security;
drop policy if exists "solo el dueño" on public.productos;
create policy "solo el dueño" on public.productos for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.encargos enable row level security;
drop policy if exists "solo el dueño" on public.encargos;
create policy "solo el dueño" on public.encargos for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.pagos enable row level security;
drop policy if exists "solo el dueño" on public.pagos;
create policy "solo el dueño" on public.pagos for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.compras enable row level security;
drop policy if exists "solo el dueño" on public.compras;
create policy "solo el dueño" on public.compras for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.compra_lineas enable row level security;
drop policy if exists "solo el dueño" on public.compra_lineas;
create policy "solo el dueño" on public.compra_lineas for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.gastos enable row level security;
drop policy if exists "solo el dueño" on public.gastos;
create policy "solo el dueño" on public.gastos for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));
alter table public.fotos enable row level security;
drop policy if exists "solo el dueño" on public.fotos;
create policy "solo el dueño" on public.fotos for all to authenticated
  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Fotos de referencia: bucket privado; cada usuario solo accede a su carpeta (<id de usuario>/archivo.jpg)
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false) on conflict (id) do nothing;
drop policy if exists "fotos: solo el dueño" on storage.objects;
create policy "fotos: solo el dueño" on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Publicación que lee PowerSync para sincronizar
drop publication if exists powersync;
create publication powersync for table public.categorias, public.proveedores, public.clientes, public.materiales, public.material_presentaciones, public.material_alias, public.material_equivalencias, public.recetas, public.receta_lineas, public.productos, public.encargos, public.pagos, public.compras, public.compra_lineas, public.gastos, public.fotos;

-- Rol de PowerSync (solo lectura + replicación). Cambia la contraseña por una tuya y guárdala: la pide el panel de PowerSync.
-- Si usas el asistente "Set up with Supabase" del panel de PowerSync, puede crear esto por ti: omite este bloque.
-- create role powersync_role with replication bypassrls login password 'CAMBIA_ESTA_CLAVE';
-- grant select on all tables in schema public to powersync_role;
-- alter default privileges in schema public grant select on tables to powersync_role;
