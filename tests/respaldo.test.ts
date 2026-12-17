// Pruebas de migración y respaldo con SQLite real (node:sqlite), usando la misma lógica que la app.
// - La base "legada" imita la versión anterior (ids numéricos, claves foráneas, migraciones v1-v4).
// - La base "nueva" imita PowerSync: ids de texto (UUID), sin claves foráneas ni restricciones.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DbLike, Fila, TABLAS, construirDatos, prepararMigracion, reemplazarDatos, reemplazarDatosEn, resumenRespaldo, validarRespaldo } from '../src/services/respaldoNucleo';
import { uuid } from '../src/utils/uuid';

const src = readFileSync(new URL('../src/db/migrations.ts', import.meta.url), 'utf8');
const migraciones = [...src.matchAll(/version:\s*(\d+),\s*(?:\/\/[^\n]*\n\s*)*sql:\s*`(.*?)`,\n  \}/gs)].map((m) => ({ v: Number(m[1]), sql: m[2] }));
const REG_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function baseLegada(): DatabaseSync {
  const d = new DatabaseSync(':memory:');
  d.exec('PRAGMA foreign_keys = ON');
  for (const m of migraciones) d.exec(m.sql);
  return d;
}
function baseNueva(): DatabaseSync {
  const d = new DatabaseSync(':memory:');
  const T = { int: 'INTEGER', num: 'REAL', txt: 'TEXT' } as const;
  for (const t of TABLAS) {
    const cols = t.cols.filter((c) => c.n !== 'id').map((c) => `${c.n} ${T[c.t]}`);
    if (t.n === 'recordatorios') cols.push('firma TEXT');
    d.exec(`CREATE TABLE ${t.n} (id TEXT PRIMARY KEY, ${cols.join(', ')})`);
  }
  d.exec('CREATE TABLE fotos (id TEXT PRIMARY KEY, encargo_id TEXT, archivo TEXT, creado_en TEXT, subida INTEGER)');
  d.exec('CREATE TABLE ajustes (id TEXT PRIMARY KEY, clave TEXT, valor TEXT)');
  return d;
}
const adaptar = (d: DatabaseSync, fallarEnInsert = 0): DbLike => {
  let inserts = 0;
  const like: DbLike = {
    getAllAsync: async (sql, p = []) => d.prepare(sql).all(...p) as any,
    runAsync: async (sql, p = []) => {
      if (fallarEnInsert && /^INSERT/i.test(sql) && ++inserts === fallarEnInsert) throw new Error('disco lleno (simulado)');
      return d.prepare(sql).run(...p);
    },
    withTransactionAsync: async (fn) => {
      d.exec('BEGIN');
      try {
        await fn(like);
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return like;
};

let fallos = 0;
const ok = (c: boolean, msg: string) => {
  console.log(`${c ? '✔' : '✘'} ${msg}`);
  if (!c) fallos++;
};
const lanza = async (f: () => unknown, parte: string, msg: string) => {
  try {
    await f();
    ok(false, `${msg} (no lanzó error)`);
  } catch (e) {
    ok(String((e as Error).message).includes(parte), `${msg} → "${(e as Error).message}"`);
  }
};
/** Todas las referencias entre tablas apuntan a algo que existe, y todos los ids son UUID. */
async function integridad(d: DatabaseSync): Promise<string | null> {
  for (const t of TABLAS) {
    for (const f of d.prepare(`SELECT * FROM ${t.n}`).all() as Fila[]) {
      if (!REG_UUID.test(f.id)) return `${t.n}: id no es UUID (${f.id})`;
      for (const c of t.cols.filter((x) => x.fk)) {
        if (f[c.n] === null) continue;
        const e = d.prepare(`SELECT 1 AS x FROM ${c.fk} WHERE id = ?`).get(f[c.n]);
        if (!e) return `${t.n}.${c.n} apunta a algo que no existe`;
      }
    }
  }
  return null;
}

(async () => {
  // ---- 0. UUID
  const ids = new Set(Array.from({ length: 20000 }, () => uuid()));
  ok(ids.size === 20000 && [...ids].every((x) => REG_UUID.test(x)), 'uuid(): 20.000 ids únicos y con formato v4');
  ok(migraciones.length === 4, `se leyeron ${migraciones.length} migraciones de la base anterior`);

  // ---- 1. migración real: base anterior (v4, ids numéricos) -> base nueva (UUID)
  const L = baseLegada();
  L.exec(`
    INSERT INTO clientes VALUES (1,'Nairy','0412',NULL,'2026-12-01'),(2,'Ana',NULL,NULL,'2026-12-02');
    INSERT INTO proveedores VALUES (1,'Mercado',NULL,NULL,'2026-12-01');
    INSERT INTO materiales (id,nombre,categoria_id,unidad_base,creado_en,actualizado_en) VALUES (1,'Harina',10,'g','x','x'),(2,'Huevos',11,'un','x','x');
    INSERT INTO material_presentaciones VALUES (1,1,'Paquete 1 kg',1000,2.5,1),(2,2,'Cartón 30',30,7,1);
    INSERT INTO material_alias VALUES (1,'HARINA P.A.N 1KG',1,1);
    INSERT INTO material_equivalencias VALUES (1,1,'taza',120);
    INSERT INTO recetas (id,nombre,categoria_id,rendimiento_und,pct_mano_obra,pct_gas,pct_mantenimiento,factor_precio,creado_en) VALUES (1,'Bizcocho',18,10,1,0.3,0.3,1.3,'2026-12-01'),(2,'Torta',18,1,1,0.3,0.3,1.3,'2026-12-01');
    INSERT INTO receta_lineas (id,receta_id,material_id,cantidad) VALUES (1,1,1,500),(2,1,2,6);
    INSERT INTO receta_lineas (id,receta_id,subreceta_id,cantidad,componente) VALUES (3,2,1,0.5,'Relleno');
    INSERT INTO productos (id,nombre,precio,creado_en,receta_id) VALUES (1,'Torta chocolate',15,'x',2);
    INSERT INTO encargos VALUES (1,1,'2 × Torta','2026-12-13','12:00','pendiente',18,0,NULL,'2026-12-01'),(2,2,'Galletas','2026-12-14','10:00','listo',5,0,NULL,'2026-12-01');
    INSERT INTO recordatorios VALUES (1,1,'entregar','2026-12-13T10:00:00-04:00','abc',1);
    INSERT INTO pagos VALUES (1,1,'2026-12-12',5,'abono');
    INSERT INTO compras (id,fecha,proveedor,descripcion,monto,proveedor_id,origen) VALUES (1,'2026-12-12','Mercado','Compra',5,1,'manual');
    INSERT INTO compra_lineas VALUES (1,1,1,1,'Harina',2,2.5,5);
    INSERT INTO gastos VALUES (1,'2026-12-12','Gas',2);
    INSERT INTO fotos (encargo_id,archivo,creado_en) VALUES (1,'e1-1.jpg','x');
    INSERT INTO ajustes VALUES ('tasa_bs','46'),('respaldo_semanal','1');
  `);
  L.exec("PRAGMA foreign_keys = OFF; INSERT INTO fotos (encargo_id,archivo,creado_en) VALUES (99,'huerfana.jpg','x'); PRAGMA foreign_keys = ON;"); // foto huérfana
  const datosL = await construirDatos(adaptar(L));
  const legado = { datos: datosL, fotos: L.prepare('SELECT id, encargo_id, archivo, creado_en FROM fotos').all() as Fila[], ajustes: L.prepare('SELECT clave, valor FROM ajustes').all() as Fila[] };
  const prep = prepararMigracion(legado);
  const N = baseNueva();
  const dbN = adaptar(N);
  await dbN.withTransactionAsync(async (tx) => {
    await reemplazarDatosEn(tx, prep.respaldo);
    for (const f of prep.fotos) await tx.runAsync('INSERT INTO fotos (id, encargo_id, archivo, creado_en, subida) VALUES (?, ?, ?, ?, 0)', [f.id, f.encargo_id, f.archivo, f.creado_en]);
    await tx.runAsync('DELETE FROM ajustes');
    for (const a of prep.ajustes) await tx.runAsync('INSERT INTO ajustes (id, clave, valor) VALUES (?, ?, ?)', [uuid(), a.clave, a.valor]);
  });
  ok((await integridad(N)) === null, `migración: todos los ids son UUID y las referencias son válidas (${resumenRespaldo(prep.respaldo)})`);
  const cuenta = (d: DatabaseSync, t: string) => (d.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as any).n as number;
  ok(['clientes', 'encargos', 'pagos', 'compras', 'compra_lineas', 'gastos', 'materiales', 'material_presentaciones', 'recetas', 'receta_lineas', 'productos', 'categorias'].every((t) => cuenta(N, t) === cuenta(L, t)), 'migración: misma cantidad de filas que la base anterior');
  ok(cuenta(N, 'recordatorios') === 0, 'migración: los recordatorios no se copian (se reprograman)');
  const enc = N.prepare("SELECT e.descripcion d, c.nombre n FROM encargos e JOIN clientes c ON c.id = e.cliente_id ORDER BY e.descripcion").all() as Fila[];
  ok(JSON.stringify(enc) === JSON.stringify([{ d: '2 × Torta', n: 'Nairy' }, { d: 'Galletas', n: 'Ana' }]), 'migración: cada encargo sigue enlazado a su cliente');
  const lin = N.prepare("SELECT m.nombre mat, p.cantidad_base cb, l.cantidad cant FROM compra_lineas l JOIN materiales m ON m.id=l.material_id JOIN material_presentaciones p ON p.id=l.presentacion_id").all() as Fila[];
  ok(JSON.stringify(lin) === JSON.stringify([{ mat: 'Harina', cb: 1000, cant: 2 }]), 'migración: las líneas de compra siguen enlazadas a su material y presentación');
  const sub = N.prepare("SELECT r.nombre padre, s.nombre sub FROM receta_lineas l JOIN recetas r ON r.id=l.receta_id JOIN recetas s ON s.id=l.subreceta_id").all() as Fila[];
  ok(JSON.stringify(sub) === JSON.stringify([{ padre: 'Torta', sub: 'Bizcocho' }]), 'migración: las sub-recetas siguen enlazadas');
  ok(JSON.stringify(N.prepare('SELECT p.nombre pn, r.nombre rn FROM productos p JOIN recetas r ON r.id=p.receta_id').all()) === JSON.stringify([{ pn: 'Torta chocolate', rn: 'Torta' }]), 'migración: el producto sigue vinculado a su receta');
  const fo = N.prepare('SELECT f.archivo a, e.descripcion d FROM fotos f JOIN encargos e ON e.id=f.encargo_id').all() as Fila[];
  ok(fo.length === 1 && fo[0].a === 'e1-1.jpg' && fo[0].d === '2 × Torta' && cuenta(N, 'fotos') === 1, 'migración: la foto sigue enlazada a su encargo y la huérfana se descarta');
  ok(cuenta(N, 'ajustes') === 2, 'migración: los ajustes del teléfono se conservan');

  // ---- 2. ida y vuelta con el formato nuevo (esquema 5)
  N.exec(`INSERT INTO recordatorios (id, encargo_id, tipo, fecha_hora, notificacion_id, activo, firma) SELECT '${uuid()}', id, 'entregar', '2026-12-13T10:00:00-04:00', 'abc', 1, 'f' FROM encargos LIMIT 1`);
  const datosN = await construirDatos(dbN);
  const archivo = JSON.parse(JSON.stringify({ app: 'reposteria', schemaVersion: 5, exportadoEn: 'x', datos: datosN }));
  const r5 = validarRespaldo(archivo);
  const B = baseNueva();
  B.exec(`INSERT INTO clientes VALUES ('viejo','Otro',NULL,NULL,'x'); INSERT INTO gastos VALUES ('g9','2026-01-01','Viejo',1)`);
  await reemplazarDatos(adaptar(B), r5);
  const datosB = await construirDatos(adaptar(B));
  const esperado = JSON.parse(JSON.stringify(datosN));
  esperado.recordatorios[0].notificacion_id = null;
  esperado.recordatorios[0].activo = 0;
  ok(JSON.stringify(datosB) === JSON.stringify(esperado), 'esquema 5: exportar e importar deja los datos idénticos (recordatorios inactivos para reprogramarse)');
  ok((await integridad(B)) === null, 'esquema 5: sin referencias rotas tras importar');
  ok(cuenta(B, 'gastos') === 1 && cuenta(B, 'clientes') === 2, 'esquema 5: lo anterior se reemplazó');

  // ---- 3. respaldo antiguo v4 (ids numéricos) importado en la base nueva
  const v4 = JSON.parse(JSON.stringify({ app: 'reposteria', schemaVersion: 4, exportadoEn: 'x', datos: datosL }));
  const C = baseNueva();
  await reemplazarDatos(adaptar(C), validarRespaldo(v4));
  ok((await integridad(C)) === null && cuenta(C, 'encargos') === 2, 'respaldo antiguo (v4): se convierte a UUID sin romper referencias');

  // ---- 4. respaldo v3 con el costeo anterior
  const v3 = {
    app: 'reposteria', schemaVersion: 3, exportadoEn: 'x',
    datos: {
      clientes: [{ id: 1, nombre: 'Ana', telefono: null, notas: null, creado_en: 'x' }],
      encargos: [], recordatorios: [], pagos: [], compras: [{ id: 1, fecha: '2026-12-01', proveedor: 'P', descripcion: 'Harina', monto: 3 }], gastos: [],
      productos: [{ id: 1, nombre: 'Torta', precio: 10, notas: null, creado_en: 'x' }],
      ingredientes: [{ id: 1, nombre: 'Harina', unidad: 'kg', cantidad_compra: 1, precio_compra: 2.5, creado_en: 'x' }, { id: 2, nombre: 'Leche', unidad: 'l', cantidad_compra: 2, precio_compra: 3, creado_en: 'x' }],
      recetas: [{ id: 1, nombre: 'Torta', porciones: 10, margen: 100, precio_venta: 5, notas: null, creado_en: 'x' }],
      receta_items: [{ id: 1, receta_id: 1, ingrediente_id: 1, cantidad: 0.5, unidad: 'kg' }, { id: 2, receta_id: 1, ingrediente_id: 2, cantidad: 250, unidad: 'ml' }],
      ajustes: [{ clave: 'tasa_bs', valor: '45' }],
    },
  };
  const D = baseNueva();
  await reemplazarDatos(adaptar(D), validarRespaldo(v3));
  ok((await integridad(D)) === null, 'respaldo v3: se convierte al modelo nuevo sin referencias rotas');
  ok(JSON.stringify(D.prepare('SELECT nombre, unidad_base FROM materiales ORDER BY nombre').all()) === JSON.stringify([{ nombre: 'Harina', unidad_base: 'g' }, { nombre: 'Leche', unidad_base: 'ml' }]), 'respaldo v3: ingredientes → materiales (kg→g, l→ml)');
  ok(JSON.stringify(D.prepare('SELECT m.nombre n, l.cantidad c FROM receta_lineas l JOIN materiales m ON m.id=l.material_id ORDER BY m.nombre').all()) === JSON.stringify([{ n: 'Harina', c: 500 }, { n: 'Leche', c: 250 }]), 'respaldo v3: líneas convertidas a g/ml');
  const rc = D.prepare('SELECT rendimiento_und r, factor_precio f, pct_mano_obra m FROM recetas').get() as Fila;
  ok(rc.r === 10 && rc.f === 2 && rc.m === 0, 'respaldo v3: porciones → rendimiento y margen 100 % → factor 2');

  // ---- 5. respaldo v1: conserva materiales y recetas actuales
  const E = baseNueva();
  E.exec(`INSERT INTO materiales (id,nombre,unidad_base,politica_costo,activo,creado_en,actualizado_en) VALUES ('m1','Se queda','g','ultimo',1,'x','x')`);
  await reemplazarDatos(adaptar(E), validarRespaldo({ app: 'reposteria', schemaVersion: 1, exportadoEn: 'x', datos: { clientes: [], encargos: [], recordatorios: [], pagos: [], compras: [], gastos: [] } }));
  ok(cuenta(E, 'materiales') === 1, 'respaldo v1: no borra materiales ni recetas actuales');

  // ---- 6. archivos inválidos
  await lanza(() => validarRespaldo({ app: 'otra', schemaVersion: 5, datos: {} }), 'no corresponde', 'rechaza archivos de otra app');
  await lanza(() => validarRespaldo({ app: 'reposteria', schemaVersion: 99, datos: {} }), 'más nueva', 'rechaza esquemas más nuevos');
  const sinTabla = JSON.parse(JSON.stringify(archivo)); delete sinTabla.datos.pagos;
  await lanza(() => validarRespaldo(sinTabla), 'Falta la tabla "pagos"', 'detecta tablas faltantes');
  const fkMala = JSON.parse(JSON.stringify(archivo)); fkMala.datos.pagos[0].encargo_id = 'no-existe';
  await lanza(() => validarRespaldo(fkMala), 'apunta a algo que no existe', 'detecta relaciones rotas');
  const malTipo = JSON.parse(JSON.stringify(archivo)); malTipo.datos.encargos[0].estado = 'volando';
  await lanza(() => validarRespaldo(malTipo), 'valor no permitido', 'detecta valores fuera de lista');
  const lineaMala = JSON.parse(JSON.stringify(archivo)); const conMaterial = lineaMala.datos.receta_lineas.find((l: Fila) => l.material_id !== null); conMaterial.subreceta_id = lineaMala.datos.recetas[0].id;
  await lanza(() => validarRespaldo(lineaMala), 'material o una sub-receta', 'una línea no puede tener material y sub-receta a la vez');
  const huerfano = JSON.parse(JSON.stringify(v4)); huerfano.datos.pagos[0].encargo_id = 999;
  await lanza(() => validarRespaldo(huerfano), 'apunta a algo que no existe', 'respaldo antiguo con una referencia rota se rechaza');

  // ---- 7. si la importación falla a medias, no cambia nada
  const F = baseNueva();
  F.exec(`INSERT INTO clientes VALUES ('orig','Original',NULL,NULL,'x')`);
  await lanza(() => reemplazarDatos(adaptar(F, 7), validarRespaldo(JSON.parse(JSON.stringify(archivo)))), 'disco lleno', 'error a mitad de la importación');
  ok((F.prepare("SELECT COUNT(*) n FROM clientes WHERE nombre = 'Original'").get() as any).n === 1 && cuenta(F, 'encargos') === 0, 'tras el error, los datos originales siguen intactos');

  console.log(fallos === 0 ? '\nTODAS LAS PRUEBAS PASARON ✔' : `\n${fallos} PRUEBAS FALLARON ✘`);
  process.exit(fallos === 0 ? 0 : 1);
})();
