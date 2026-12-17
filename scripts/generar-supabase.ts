// Genera supabase/schema.sql a partir de la MISMA descripción de tablas que usa la app (así nunca se desalinean).
// Uso:  npx tsx scripts/generar-supabase.ts
import { writeFileSync } from 'node:fs';
import { TABLAS } from '../src/services/respaldoNucleo';

const LOCALES = ['recordatorios']; // solo viven en cada teléfono
const CASCADA = new Set(['pagos.encargo_id', 'compra_lineas.compra_id', 'receta_lineas.receta_id', 'material_presentaciones.material_id', 'material_alias.material_id', 'material_equivalencias.material_id', 'fotos.encargo_id']);
const SIN_SET_NULL = new Set(['receta_lineas.material_id', 'receta_lineas.subreceta_id']); // la tabla exige uno de los dos

interface Col { n: string; t: 'int' | 'num' | 'txt'; nulo?: boolean; def?: unknown; enum?: readonly string[]; fk?: string; pos?: boolean; noNeg?: boolean; fecha?: boolean; hora?: boolean }
interface Tab { n: string; cols: Col[] }

const tablas: Tab[] = [
  ...(TABLAS as unknown as Tab[]).filter((t) => !LOCALES.includes(t.n)),
  { n: 'fotos', cols: [{ n: 'id', t: 'txt' }, { n: 'encargo_id', t: 'txt', fk: 'encargos' }, { n: 'archivo', t: 'txt' }, { n: 'creado_en', t: 'txt' }, { n: 'subida', t: 'int', def: 0 }] },
];

const esUuid = (c: Col) => c.n === 'id' || !!c.fk;
const tipoSql = (c: Col) => (esUuid(c) ? 'uuid' : c.t === 'int' ? 'integer' : c.t === 'num' ? 'double precision' : 'text');
const lit = (v: unknown) => (typeof v === 'number' ? String(v) : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : null);

const sal: string[] = [];
const p = (s = '') => sal.push(s);

p(`-- ============================================================================`);
p(`-- Sweet Mila's · esquema de la nube (Supabase / Postgres)`);
p(`-- GENERADO con: npx tsx scripts/generar-supabase.ts  (no lo edites a mano)`);
p(`-- Ejecútalo completo en Supabase → SQL Editor → New query → Run.`);
p(`-- Una sola cuenta: cada fila pertenece a negocio_id = auth.uid() (tu usuario).`);
p(`-- ============================================================================`);
p();
for (const t of tablas) {
  p(`create table if not exists public.${t.n} (`);
  const lineas: string[] = [];
  lineas.push(`  id uuid primary key`);
  lineas.push(`  negocio_id uuid not null default auth.uid() references auth.users(id) on delete cascade`);
  const checks: string[] = [];
  for (const c of t.cols.filter((x) => x.n !== 'id')) {
    let def = `  ${c.n} ${tipoSql(c)}`;
    if (!c.nulo) def += ' not null';
    const d = lit(c.def);
    if (d !== null && c.def !== undefined) def += ` default ${d}`;
    if (c.fk) {
      const clave = `${t.n}.${c.n}`;
      const accion = CASCADA.has(clave) ? 'cascade' : c.nulo && !SIN_SET_NULL.has(clave) ? 'set null' : 'no action';
      def += ` references public.${c.fk}(id) on delete ${accion}`;
    }
    lineas.push(def);
    if (c.enum) checks.push(`  check (${c.n} in (${c.enum.map((e) => `'${e}'`).join(', ')}))`);
    if (c.pos) checks.push(`  check (${c.n} > 0)`);
    if (c.noNeg) checks.push(`  check (${c.n} >= 0)`);
    if (c.fecha) checks.push(`  check (${c.n} ~ '^\\d{4}-\\d{2}-\\d{2}$')`);
    if (c.hora) checks.push(`  check (${c.n} ~ '^\\d{2}:\\d{2}$')`);
  }
  if (t.n === 'receta_lineas') checks.push(`  check ((material_id is not null) <> (subreceta_id is not null))`);
  p([...lineas, ...checks].join(',\n'));
  p(`);`);
  p(`create index if not exists ${t.n}_negocio_idx on public.${t.n} (negocio_id);`);
  for (const c of t.cols.filter((x) => x.fk)) p(`create index if not exists ${t.n}_${c.n}_idx on public.${t.n} (${c.n});`);
  p();
}

p(`-- Seguridad por fila: cada usuario solo ve y modifica lo suyo`);
for (const t of tablas) {
  p(`alter table public.${t.n} enable row level security;`);
  p(`drop policy if exists "solo el dueño" on public.${t.n};`);
  p(`create policy "solo el dueño" on public.${t.n} for all to authenticated`);
  p(`  using (negocio_id = (select auth.uid())) with check (negocio_id = (select auth.uid()));`);
}
p();
p(`grant usage on schema public to authenticated;`);
p(`grant select, insert, update, delete on all tables in schema public to authenticated;`);
p();
p(`-- Fotos de referencia: bucket privado; cada usuario solo accede a su carpeta (<id de usuario>/archivo.jpg)`);
p(`insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false) on conflict (id) do nothing;`);
p(`drop policy if exists "fotos: solo el dueño" on storage.objects;`);
p(`create policy "fotos: solo el dueño" on storage.objects for all to authenticated`);
p(`  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text)`);
p(`  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);`);
p();
p(`-- Publicación que lee PowerSync para sincronizar`);
p(`drop publication if exists powersync;`);
p(`create publication powersync for table ${tablas.map((t) => `public.${t.n}`).join(', ')};`);
p();
p(`-- Rol de PowerSync (solo lectura + replicación). Cambia la contraseña por una tuya y guárdala: la pide el panel de PowerSync.`);
p(`-- Si usas el asistente "Set up with Supabase" del panel de PowerSync, puede crear esto por ti: omite este bloque.`);
p(`-- create role powersync_role with replication bypassrls login password 'CAMBIA_ESTA_CLAVE';`);
p(`-- grant select on all tables in schema public to powersync_role;`);
p(`-- alter default privileges in schema public grant select on tables to powersync_role;`);

writeFileSync(new URL('../supabase/schema.sql', import.meta.url), sal.join('\n') + '\n');

// Reglas de sincronización de PowerSync ("Sync Streams"): cada usuario recibe solo sus filas.
const yaml = [
  `# PowerSync → Sync Streams. Pégalo en el panel de PowerSync (Sync Streams) y despliega.`,
  `# GENERADO con: npx tsx scripts/generar-supabase.ts`,
  `config:`,
  `  edition: 3`,
  `streams:`,
  `  datos_del_negocio:`,
  `    auto_subscribe: true`,
  `    queries:`,
  ...tablas.map((t) => `      - SELECT * FROM ${t.n} WHERE negocio_id = auth.user_id()`),
].join('\n');
writeFileSync(new URL('../supabase/sync-streams.yaml', import.meta.url), yaml + '\n');
console.log(`${tablas.length} tablas generadas`);
