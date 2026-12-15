// Pruebas del respaldo y de las migraciones con una base SQLite real (node:sqlite), usando el mismo SQL y la misma lógica que la app.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DbLike, construirDatos, reemplazarDatos, validarRespaldo, resumenRespaldo } from '../src/services/respaldoNucleo';

const src = readFileSync(new URL('../src/db/migrations.ts', import.meta.url), 'utf8');
const migraciones = [...src.matchAll(/version:\s*(\d+),\s*(?:\/\/[^\n]*\n\s*)*sql:\s*`(.*?)`,\n  \}/gs)].map((m) => ({ v: Number(m[1]), sql: m[2] }));

function nuevaBase(hastaVersion = 99): DatabaseSync {
  const d = new DatabaseSync(':memory:');
  d.exec('PRAGMA foreign_keys = ON');
  for (const m of migraciones) if (m.v <= hastaVersion) d.exec(m.sql);
  return d;
}
const adaptar = (d: DatabaseSync): DbLike => ({
  getAllAsync: async (sql, p = []) => d.prepare(sql).all(...p) as any,
  runAsync: async (sql, p = []) => d.prepare(sql).run(...p),
  withTransactionAsync: async (fn) => {
    d.exec('BEGIN');
    try {
      await fn();
      d.exec('COMMIT');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
  },
});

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

(async () => {
  ok(migraciones.length === 4, `se leyeron ${migraciones.length} migraciones`);

  /* ---------- 1. ida y vuelta con datos en todas las tablas ---------- */
  const A = nuevaBase();
  A.exec(`
    INSERT INTO clientes VALUES (1,'Nairy','0412',NULL,'2026-12-01');
    INSERT INTO proveedores VALUES (1,'Mercado',NULL,NULL,'2026-12-01');
    INSERT INTO materiales (id,nombre,categoria_id,unidad_base,creado_en,actualizado_en) VALUES (1,'Harina',10,'g','x','x'),(2,'Huevos',11,'un','x','x');
    INSERT INTO material_presentaciones VALUES (1,1,'Paquete 1 kg',1000,2.5,1),(2,2,'Cartón 30',30,7,1);
    INSERT INTO material_alias VALUES (1,'HARINA P.A.N 1KG',1,1);
    INSERT INTO material_equivalencias VALUES (1,1,'taza',120);
    INSERT INTO recetas (id,nombre,categoria_id,rendimiento_und,pct_mano_obra,pct_gas,pct_mantenimiento,factor_precio,creado_en) VALUES (1,'Bizcocho',18,10,1,0.3,0.3,1.3,'2026-12-01'),(2,'Torta',18,1,1,0.3,0.3,1.3,'2026-12-01');
    INSERT INTO receta_lineas (id,receta_id,material_id,cantidad) VALUES (1,1,1,500),(2,1,2,6);
    INSERT INTO receta_lineas (id,receta_id,subreceta_id,cantidad,componente) VALUES (3,2,1,0.5,'Relleno');
    INSERT INTO productos (id,nombre,precio,creado_en,receta_id) VALUES (1,'Torta chocolate',15,'x',2);
    INSERT INTO encargos VALUES (1,1,'2 × Torta','2026-12-13','12:00','pendiente',18,0,NULL,'2026-12-01');
    INSERT INTO recordatorios VALUES (1,1,'entregar','2026-12-13T10:00:00-04:00','abc',1);
    INSERT INTO pagos VALUES (1,1,'2026-12-12',5,'abono');
    INSERT INTO compras (id,fecha,proveedor,descripcion,monto,proveedor_id,origen) VALUES (1,'2026-12-12','Mercado','Compra',5,1,'manual');
    INSERT INTO compra_lineas VALUES (1,1,1,1,'Harina',2,2.5,5);
    INSERT INTO gastos VALUES (1,'2026-12-12','Gas',2);
    INSERT INTO ajustes VALUES ('tasa_bs','46'),('tasa_modo','auto'),('respaldo_semanal','1');
  `);
  const datosA = await construirDatos(adaptar(A));
  ok(!datosA.ajustes.some((a) => a.clave === 'respaldo_semanal'), 'el respaldo no exporta ajustes propios del teléfono');
  const archivo = JSON.parse(JSON.stringify({ app: 'reposteria', schemaVersion: 4, exportadoEn: 'x', datos: datosA }));
  const r = validarRespaldo(archivo);
  ok(true, `respaldo válido: ${resumenRespaldo(r)}`);

  const B = nuevaBase();
  B.exec(`INSERT INTO clientes VALUES (9,'Otro',NULL,NULL,'x'); INSERT INTO gastos VALUES (9,'2026-01-01','Viejo',1);
          INSERT INTO materiales (id,nombre,unidad_base,creado_en,actualizado_en) VALUES (50,'Viejo','g','x','x');`);
  await reemplazarDatos(adaptar(B), r);
  const datosB = await construirDatos(adaptar(B));
  const esperado = JSON.parse(JSON.stringify(datosA));
  esperado.recordatorios[0].notificacion_id = null;
  esperado.recordatorios[0].activo = 0;
  ok(JSON.stringify(datosB) === JSON.stringify(esperado), 'tras importar, los datos son idénticos (recordatorios quedan inactivos para reprogramarse)');
  ok(B.prepare('PRAGMA foreign_key_check').all().length === 0, 'sin violaciones de claves foráneas');
  ok(B.prepare("SELECT COUNT(*) n FROM materiales WHERE nombre='Viejo'").get()!.n === 0, 'los datos anteriores se reemplazaron');

  /* ---------- 2. respaldo v3 (costeo antiguo) -> modelo nuevo ---------- */
  const v3 = {
    app: 'reposteria', schemaVersion: 3, exportadoEn: 'x',
    datos: {
      clientes: [{ id: 1, nombre: 'Ana', telefono: null, notas: null, creado_en: 'x' }],
      encargos: [], recordatorios: [], pagos: [], compras: [{ id: 1, fecha: '2026-12-01', proveedor: 'P', descripcion: 'Harina', monto: 3 }], gastos: [],
      productos: [{ id: 1, nombre: 'Torta', precio: 10, notas: null, creado_en: 'x' }],
      ingredientes: [
        { id: 1, nombre: 'Harina', unidad: 'kg', cantidad_compra: 1, precio_compra: 2.5, creado_en: 'x' },
        { id: 2, nombre: 'Leche', unidad: 'l', cantidad_compra: 2, precio_compra: 3, creado_en: 'x' },
      ],
      recetas: [{ id: 1, nombre: 'Torta', porciones: 10, margen: 100, precio_venta: 5, notas: null, creado_en: 'x' }],
      receta_items: [{ id: 1, receta_id: 1, ingrediente_id: 1, cantidad: 0.5, unidad: 'kg' }, { id: 2, receta_id: 1, ingrediente_id: 2, cantidad: 250, unidad: 'ml' }],
      ajustes: [{ clave: 'tasa_bs', valor: '45' }],
    },
  };
  const C = nuevaBase();
  const r3 = validarRespaldo(v3);
  await reemplazarDatos(adaptar(C), r3);
  const mats = C.prepare('SELECT id,nombre,unidad_base FROM materiales ORDER BY id').all();
  ok(JSON.stringify(mats) === JSON.stringify([{ id: 1, nombre: 'Harina', unidad_base: 'g' }, { id: 2, nombre: 'Leche', unidad_base: 'ml' }]), 'v3: ingredientes → materiales (kg→g, l→ml)');
  const pres = C.prepare('SELECT material_id, cantidad_base, precio_ref FROM material_presentaciones ORDER BY id').all();
  ok(JSON.stringify(pres) === JSON.stringify([{ material_id: 1, cantidad_base: 1000, precio_ref: 2.5 }, { material_id: 2, cantidad_base: 2000, precio_ref: 3 }]), 'v3: presentaciones con cantidad en unidad base');
  const lin = C.prepare('SELECT material_id, cantidad FROM receta_lineas ORDER BY id').all();
  ok(JSON.stringify(lin) === JSON.stringify([{ material_id: 1, cantidad: 500 }, { material_id: 2, cantidad: 250 }]), 'v3: líneas convertidas a g/ml (0.5 kg → 500 g)');
  const rec = C.prepare('SELECT rendimiento_und, factor_precio, pct_mano_obra FROM recetas').get()!;
  ok(rec.rendimiento_und === 10 && rec.factor_precio === 2 && rec.pct_mano_obra === 0, 'v3: porciones → rendimiento y margen 100 % → factor 2');
  ok(C.prepare("SELECT valor FROM ajustes WHERE clave='tasa_bs'").get()!.valor === '45', 'v3: la tasa se restaura');
  ok(C.prepare('PRAGMA foreign_key_check').all().length === 0, 'v3: sin violaciones de claves foráneas');

  /* ---------- 3. respaldo v1: conserva materiales y recetas actuales ---------- */
  const D = nuevaBase();
  D.exec(`INSERT INTO materiales (id,nombre,unidad_base,creado_en,actualizado_en) VALUES (1,'Se queda','g','x','x');`);
  const v1 = { app: 'reposteria', schemaVersion: 1, exportadoEn: 'x', datos: { clientes: [], encargos: [], recordatorios: [], pagos: [], compras: [], gastos: [] } };
  await reemplazarDatos(adaptar(D), validarRespaldo(v1));
  ok(D.prepare('SELECT COUNT(*) n FROM materiales').get()!.n === 1, 'v1: no borra materiales ni recetas actuales');

  /* ---------- 4. archivos inválidos ---------- */
  await lanza(() => validarRespaldo({ app: 'otra', schemaVersion: 4, datos: {} }), 'no corresponde', 'rechaza archivos de otra app');
  await lanza(() => validarRespaldo({ app: 'reposteria', schemaVersion: 99, datos: {} }), 'más nueva', 'rechaza esquemas más nuevos');
  const sinTabla = JSON.parse(JSON.stringify(archivo)); delete sinTabla.datos.pagos;
  await lanza(() => validarRespaldo(sinTabla), 'Falta la tabla "pagos"', 'detecta tablas faltantes');
  const fkMala = JSON.parse(JSON.stringify(archivo)); fkMala.datos.pagos[0].encargo_id = 999;
  await lanza(() => validarRespaldo(fkMala), 'apunta a algo que no existe', 'detecta relaciones rotas');
  const malTipo = JSON.parse(JSON.stringify(archivo)); malTipo.datos.encargos[0].estado = 'volando';
  await lanza(() => validarRespaldo(malTipo), 'valor no permitido', 'detecta valores fuera de lista');
  const lineaMala = JSON.parse(JSON.stringify(archivo)); lineaMala.datos.receta_lineas[0].subreceta_id = 2;
  await lanza(() => validarRespaldo(lineaMala), 'material o una sub-receta', 'una línea no puede tener material y sub-receta a la vez');

  /* ---------- 5. si la importación falla a medias, no cambia nada ---------- */
  const E = nuevaBase();
  E.exec(`INSERT INTO clientes VALUES (1,'Original',NULL,NULL,'x');`);
  const roto = validarRespaldo(JSON.parse(JSON.stringify(archivo)));
  roto.datos.pagos.push({ id: 2, encargo_id: 1, fecha: '2026-12-12', monto: 1, tipo: 'abono' });
  roto.datos.encargos[0].estado = 'volando'; // viola el CHECK de la base, pasa la validación manual
  await lanza(() => reemplazarDatos(adaptar(E), roto), 'CHECK', 'error en la base → se revierte la transacción');
  ok(E.prepare('SELECT COUNT(*) n FROM clientes WHERE nombre = ?').get('Original')!.n === 1, 'tras el error, los datos originales siguen intactos');

  console.log(fallos === 0 ? '\nTODAS LAS PRUEBAS PASARON ✔' : `\n${fallos} PRUEBAS FALLARON ✘`);
  process.exit(fallos === 0 ? 0 : 1);
})();
