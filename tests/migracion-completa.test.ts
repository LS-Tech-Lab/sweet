// Camino completo que seguirá un teléfono con la versión ANTERIOR de la app (base v3, con costeo antiguo):
// migraciones v4 de la base vieja -> lectura -> conversión a UUID -> base nueva. Usa SQLite real.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DbLike, TABLAS, construirDatos, prepararMigracion, reemplazarDatosEn } from '../src/services/respaldoNucleo';
import { calcularReceta, costoBaseMaterial } from '../src/services/costeo';

const src = readFileSync(new URL('../src/db/migrations.ts', import.meta.url), 'utf8');
const migs = [...src.matchAll(/version:\s*(\d+),\s*(?:\/\/[^\n]*\n\s*)*sql:\s*`(.*?)`,\n  \}/gs)].map((m) => ({ v: Number(m[1]), sql: m[2] }));
let fallos = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? '✔' : '✘'} ${m}`); if (!c) fallos++; };
const like = (d: DatabaseSync): DbLike => {
  const l: DbLike = {
    getAllAsync: async (s, p = []) => d.prepare(s).all(...p) as any,
    runAsync: async (s, p = []) => d.prepare(s).run(...p),
    withTransactionAsync: async (fn) => { d.exec('BEGIN'); try { await fn(l); d.exec('COMMIT'); } catch (e) { d.exec('ROLLBACK'); throw e; } },
  };
  return l;
};

(async () => {
  // Teléfono con la versión anterior: base en v3 (solo migraciones 1-3) con datos reales de ejemplo.
  const viejo = new DatabaseSync(':memory:');
  viejo.exec('PRAGMA foreign_keys = ON');
  for (const m of migs.filter((x) => x.v <= 3)) viejo.exec(m.sql);
  viejo.exec('PRAGMA user_version = 3');
  viejo.exec(`
    INSERT INTO clientes VALUES (1,'Nairy','0412',NULL,'2026-12-01');
    INSERT INTO encargos VALUES (1,1,'40 suspiros','2026-12-13','12:00','en_preparacion',18,0,NULL,'2026-12-01');
    INSERT INTO pagos VALUES (1,1,'2026-12-12',5,'abono');
    INSERT INTO productos VALUES (1,'Torta chocolate',15,NULL,'x');
    INSERT INTO ingredientes VALUES (1,'Harina','kg',1,2.5,'x'),(2,'Leche','l',2,3,'x'),(3,'Huevos','unidad',30,7,'x');
    INSERT INTO recetas (id,nombre,porciones,margen,precio_venta,creado_en) VALUES (1,'Torta',10,100,5,'2026-12-01');
    INSERT INTO receta_items VALUES (1,1,1,500,'g'),(2,1,2,0.25,'l'),(3,1,3,6,'unidad');
    INSERT INTO fotos (encargo_id, archivo, creado_en) VALUES (1,'e1-1.jpg','x');
    INSERT INTO ajustes VALUES ('tasa_bs','46');
  `);
  // 1) como hace leerLegado(): aplicar las migraciones pendientes a la base vieja
  const v = (viejo.prepare('PRAGMA user_version').get() as any).user_version as number;
  for (const m of migs) if (m.v > v) { viejo.exec(m.sql); viejo.exec(`PRAGMA user_version = ${m.v}`); }
  ok((viejo.prepare('PRAGMA user_version').get() as any).user_version === 4 && viejo.prepare('PRAGMA foreign_key_check').all().length === 0, 'la base anterior (v3) sube a v4 sin romper claves foráneas');
  // 2) leer y convertir
  const legado = { datos: await construirDatos(like(viejo)), fotos: viejo.prepare('SELECT id, encargo_id, archivo, creado_en FROM fotos').all() as any[], ajustes: viejo.prepare('SELECT clave, valor FROM ajustes').all() as any[] };
  const prep = prepararMigracion(legado);
  const nueva = new DatabaseSync(':memory:');
  const T = { int: 'INTEGER', num: 'REAL', txt: 'TEXT' } as const;
  for (const t of TABLAS) nueva.exec(`CREATE TABLE ${t.n} (id TEXT PRIMARY KEY, ${t.cols.filter((c) => c.n !== 'id').map((c) => `${c.n} ${T[c.t]}`).join(', ')}${t.n === 'recordatorios' ? ', firma TEXT' : ''})`);
  nueva.exec('CREATE TABLE ajustes (id TEXT PRIMARY KEY, clave TEXT, valor TEXT)');
  nueva.exec('CREATE TABLE fotos (id TEXT PRIMARY KEY, encargo_id TEXT, archivo TEXT, creado_en TEXT, subida INTEGER)');
  await like(nueva).withTransactionAsync((tx) => reemplazarDatosEn(tx, prep.respaldo));
  const cuenta = (t: string) => (nueva.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as any).n as number;
  ok(cuenta('clientes') === 1 && cuenta('encargos') === 1 && cuenta('pagos') === 1 && cuenta('productos') === 1 && cuenta('recetas') === 1, 'clientes, encargos, pagos, productos y recetas llegan completos');
  ok(cuenta('materiales') === 3 && cuenta('material_presentaciones') === 3 && cuenta('receta_lineas') === 3, 'los 3 ingredientes del costeo antiguo pasan a materiales con su presentación y su línea de receta');
  // 3) el costo calculado con los datos migrados es el esperado: 500 g (2.5/1000) + 250 ml (3/2000) + 6 un (7/30)
  const mats = nueva.prepare('SELECT m.id, p.cantidad_base cb, p.precio_ref pr FROM materiales m JOIN material_presentaciones p ON p.material_id = m.id').all() as any[];
  const costos = new Map(mats.map((m) => [m.id as string, costoBaseMaterial('ultimo', [], m.pr / m.cb)]));
  const r = nueva.prepare('SELECT * FROM recetas').get() as any;
  const lineas = (nueva.prepare('SELECT * FROM receta_lineas').all() as any[]).map((l) => ({ material_id: l.material_id, subreceta_id: l.subreceta_id, cantidad: l.cantidad, incluido_en_costo: l.incluido_en_costo }));
  const calc = calcularReceta({ pct_mano_obra: r.pct_mano_obra, pct_gas: r.pct_gas, pct_mantenimiento: r.pct_mantenimiento, factor_precio: r.factor_precio, rendimiento_und: r.rendimiento_und, precio_venta: r.precio_venta }, lineas, { costoMaterial: (id) => costos.get(id) ?? null, receta: () => undefined });
  const materiales = 500 * (2.5 / 1000) + 250 * (3 / 2000) + 6 * (7 / 30);
  ok(Math.abs(calc.materiales - materiales) < 1e-9, `costo de materiales migrado = $${calc.materiales.toFixed(4)} (esperado $${materiales.toFixed(4)})`);
  ok(Math.abs(calc.precioSugerido - materiales * 2) < 1e-9 && Math.abs((calc.costoPorUnidad ?? 0) - materiales / 10) < 1e-9, 'precio sugerido (margen 100 % → factor 2) y costo por porción iguales a los de la versión anterior');
  console.log(fallos === 0 ? '\nTODAS LAS PRUEBAS PASARON ✔' : `\n${fallos} PRUEBAS FALLARON ✘`);
  process.exit(fallos === 0 ? 0 : 1);
})();
