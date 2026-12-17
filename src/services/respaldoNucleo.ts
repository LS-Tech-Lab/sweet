// Núcleo del respaldo (puro: sin Expo, para poder probarlo en Node). Guiado por una descripción de tablas:
// la misma lista sirve para exportar, validar el archivo y reemplazar los datos.
import { ESTADOS } from '../types';
import { uuid } from '../utils/uuid';

export interface DbLike {
  getAllAsync<T = any>(sql: string, params?: any[]): Promise<T[]>;
  runAsync(sql: string, params?: any[]): Promise<unknown>;
  withTransactionAsync(fn: (tx: DbLike) => Promise<void>): Promise<void>;
}
/** Versión del formato de respaldo. 5 = ids de texto (UUID) para sincronizar entre dispositivos. */
export const VERSION_RESPALDO = 5;
export type Fila = Record<string, any>;
export interface Respaldo {
  app: string;
  schemaVersion: number;
  exportadoEn: string;
  appVersion?: string;
  datos: Record<string, Fila[]>;
}

export const APP_ID = 'reposteria';
/** Claves de la tabla `ajustes` que viajan en el respaldo (el resto es propio de cada teléfono). */
export const CLAVES_AJUSTES = ['tasa_bs', 'tasa_fecha', 'tasa_modo', 'tasa_fuente', 'tasa_fecha_fuente'];

type Tipo = 'int' | 'num' | 'txt';
interface Col {
  n: string;
  t: Tipo;
  nulo?: boolean;
  def?: unknown;
  enum?: readonly string[];
  fk?: string;
  pos?: boolean; // > 0
  noNeg?: boolean; // >= 0
  fecha?: boolean;
  hora?: boolean;
  forzar?: unknown; // se ignora lo que traiga el archivo
  noVacio?: boolean;
}
interface TablaSpec {
  n: string;
  desde: number; // esquema desde el que existe
  cols: Col[];
}

const AHORA = () => new Date().toISOString();
const id: Col = { n: 'id', t: 'txt', noVacio: true };
const creado: Col = { n: 'creado_en', t: 'txt', def: AHORA };
const ESTADOS_ENC = ESTADOS.map((e) => e.valor);

export const TABLAS: TablaSpec[] = [
  { n: 'categorias', desde: 4, cols: [id, { n: 'tipo', t: 'txt', enum: ['material', 'producto', 'receta'] }, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'entra_costeo', t: 'int', def: 1 }] },
  { n: 'proveedores', desde: 4, cols: [id, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'telefono', t: 'txt', nulo: true }, { n: 'notas', t: 'txt', nulo: true }, creado] },
  { n: 'clientes', desde: 1, cols: [id, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'telefono', t: 'txt', nulo: true }, { n: 'notas', t: 'txt', nulo: true }, creado] },
  {
    n: 'materiales', desde: 3,
    cols: [id, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'categoria_id', t: 'txt', nulo: true, fk: 'categorias' }, { n: 'unidad_base', t: 'txt', enum: ['g', 'ml', 'un'] },
      { n: 'politica_costo', t: 'txt', enum: ['ultimo', 'promedio3', 'maximo'], def: 'ultimo' }, { n: 'notas', t: 'txt', nulo: true }, { n: 'activo', t: 'int', def: 1 },
      { n: 'codigo_legado', t: 'txt', nulo: true }, creado, { n: 'actualizado_en', t: 'txt', def: AHORA }],
  },
  {
    n: 'material_presentaciones', desde: 3,
    cols: [id, { n: 'material_id', t: 'txt', fk: 'materiales' }, { n: 'descripcion', t: 'txt' }, { n: 'cantidad_base', t: 'num', pos: true }, { n: 'precio_ref', t: 'num', nulo: true }, { n: 'es_default', t: 'int', def: 0 }],
  },
  { n: 'material_alias', desde: 4, cols: [id, { n: 'texto', t: 'txt', noVacio: true }, { n: 'material_id', t: 'txt', fk: 'materiales' }, { n: 'presentacion_id', t: 'txt', nulo: true, fk: 'material_presentaciones' }] },
  { n: 'material_equivalencias', desde: 4, cols: [id, { n: 'material_id', t: 'txt', fk: 'materiales' }, { n: 'unidad', t: 'txt', noVacio: true }, { n: 'factor_base', t: 'num', pos: true }] },
  {
    n: 'recetas', desde: 3,
    cols: [id, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'categoria_id', t: 'txt', nulo: true, fk: 'categorias' }, { n: 'presentacion', t: 'txt', nulo: true },
      { n: 'rendimiento_und', t: 'num', nulo: true }, { n: 'pct_mano_obra', t: 'num', def: 0 }, { n: 'pct_gas', t: 'num', def: 0 }, { n: 'pct_mantenimiento', t: 'num', def: 0 },
      { n: 'factor_precio', t: 'num', def: 1 }, { n: 'precio_venta', t: 'num', nulo: true }, { n: 'alergenos', t: 'txt', nulo: true }, { n: 'notas', t: 'txt', nulo: true },
      { n: 'activa', t: 'int', def: 1 }, { n: 'codigo_legado', t: 'txt', nulo: true }, creado, { n: 'actualizado_en', t: 'txt', nulo: true }],
  },
  {
    n: 'receta_lineas', desde: 3,
    cols: [id, { n: 'receta_id', t: 'txt', fk: 'recetas' }, { n: 'componente', t: 'txt', def: 'Receta' }, { n: 'tipo', t: 'txt', enum: ['base', 'opcional'], def: 'base' },
      { n: 'material_id', t: 'txt', nulo: true, fk: 'materiales' }, { n: 'subreceta_id', t: 'txt', nulo: true, fk: 'recetas' }, { n: 'cantidad', t: 'num' },
      { n: 'incluido_en_costo', t: 'int', def: 1 }, { n: 'nota', t: 'txt', nulo: true }],
  },
  {
    n: 'productos', desde: 2,
    cols: [id, { n: 'nombre', t: 'txt', noVacio: true }, { n: 'precio', t: 'num', noNeg: true }, { n: 'notas', t: 'txt', nulo: true }, creado,
      { n: 'receta_id', t: 'txt', nulo: true, fk: 'recetas' }, { n: 'categoria_id', t: 'txt', nulo: true, fk: 'categorias' }],
  },
  {
    n: 'encargos', desde: 1,
    cols: [id, { n: 'cliente_id', t: 'txt', fk: 'clientes' }, { n: 'descripcion', t: 'txt' }, { n: 'fecha_entrega', t: 'txt', fecha: true }, { n: 'hora_entrega', t: 'txt', hora: true },
      { n: 'estado', t: 'txt', enum: ESTADOS_ENC }, { n: 'precio_total', t: 'num', noNeg: true }, { n: 'abono', t: 'num', def: 0 }, { n: 'notas', t: 'txt', nulo: true }, creado],
  },
  {
    n: 'recordatorios', desde: 1,
    cols: [id, { n: 'encargo_id', t: 'txt', fk: 'encargos' }, { n: 'tipo', t: 'txt', enum: ['comprar', 'preparar', 'entregar', 'cobrar'] }, { n: 'fecha_hora', t: 'txt' },
      { n: 'notificacion_id', t: 'txt', nulo: true, forzar: null }, { n: 'activo', t: 'int', forzar: 0 }],
  },
  {
    n: 'pagos', desde: 1,
    cols: [id, { n: 'encargo_id', t: 'txt', fk: 'encargos' }, { n: 'fecha', t: 'txt', fecha: true }, { n: 'monto', t: 'num' }, { n: 'tipo', t: 'txt', enum: ['abono', 'saldo'] }],
  },
  {
    n: 'compras', desde: 1,
    cols: [id, { n: 'fecha', t: 'txt', fecha: true }, { n: 'proveedor', t: 'txt', nulo: true }, { n: 'descripcion', t: 'txt' }, { n: 'monto', t: 'num' },
      { n: 'proveedor_id', t: 'txt', nulo: true, fk: 'proveedores' }, { n: 'moneda', t: 'txt', def: 'USD' }, { n: 'tasa_bs', t: 'num', nulo: true }, { n: 'origen', t: 'txt', def: 'manual' }],
  },
  {
    n: 'compra_lineas', desde: 4,
    cols: [id, { n: 'compra_id', t: 'txt', fk: 'compras' }, { n: 'material_id', t: 'txt', nulo: true, fk: 'materiales' }, { n: 'presentacion_id', t: 'txt', nulo: true, fk: 'material_presentaciones' },
      { n: 'descripcion', t: 'txt' }, { n: 'cantidad', t: 'num' }, { n: 'precio_unit', t: 'num', nulo: true }, { n: 'importe', t: 'num' }],
  },
  { n: 'gastos', desde: 1, cols: [id, { n: 'fecha', t: 'txt', fecha: true }, { n: 'descripcion', t: 'txt' }, { n: 'monto', t: 'num' }] },
];

/* ------------------------------ utilidades ------------------------------ */
const REG_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const REG_HORA = /^\d{2}:\d{2}$/;
function req(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}
const esObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const unico = <T,>(a: T[]) => new Set(a).size === a.length;

/* ----------------------------- exportar ----------------------------- */
export async function construirDatos(db: DbLike): Promise<Record<string, Fila[]>> {
  const datos: Record<string, Fila[]> = {};
  for (const t of TABLAS) {
    datos[t.n] = await db.getAllAsync<Fila>(`SELECT ${t.cols.map((c) => c.n).join(', ')} FROM ${t.n} ORDER BY id`);
  }
  const claves = CLAVES_AJUSTES.map((c) => `'${c}'`).join(',');
  datos.ajustes = await db.getAllAsync<Fila>(`SELECT clave, valor FROM ajustes WHERE clave IN (${claves})`);
  return datos;
}

/* ------------------- respaldos de esquemas anteriores ------------------- */
const FACTOR: Record<string, number> = { g: 1, kg: 1000, ml: 1, l: 1000, unidad: 1 };
const BASE: Record<string, string> = { g: 'g', kg: 'g', ml: 'ml', l: 'ml', unidad: 'un' };

/** Esquema ≤ 3 guardaba ingredientes/recetas/receta_items del costeo anterior: se convierten al modelo unificado. */
function convertirCosteoAntiguo(d: Record<string, unknown>): void {
  if (!Array.isArray(d.ingredientes) || d.materiales !== undefined) return;
  const lista = (x: unknown, n: string): Fila[] => {
    req(Array.isArray(x), `Falta la tabla "${n}" en el archivo.`);
    x.forEach((f, i) => req(esObj(f), `Fila ${i + 1} inválida en "${n}".`));
    return x as Fila[];
  };
  const ingredientes = lista(d.ingredientes, 'ingredientes');
  const recetas = lista(d.recetas, 'recetas');
  const items = lista(d.receta_items, 'receta_items');
  const materiales: Fila[] = [];
  const presentaciones: Fila[] = [];
  ingredientes.forEach((i, k) => {
    const u = String(i.unidad);
    req(u in FACTOR && typeof i.cantidad_compra === 'number', 'Hay un ingrediente inválido.');
    materiales.push({ id: i.id, nombre: i.nombre, unidad_base: BASE[u], creado_en: i.creado_en });
    presentaciones.push({ id: k + 1, material_id: i.id, descripcion: `${i.cantidad_compra} ${u}`, cantidad_base: i.cantidad_compra * FACTOR[u], precio_ref: i.precio_compra, es_default: 1 });
  });
  d.materiales = materiales;
  d.material_presentaciones = presentaciones;
  d.recetas = recetas.map((r) => ({
    id: r.id, nombre: r.nombre, notas: r.notas, creado_en: r.creado_en, precio_venta: r.precio_venta,
    rendimiento_und: r.porciones, factor_precio: 1 + (Number(r.margen) || 0) / 100,
  }));
  d.receta_lineas = items.map((it) => {
    const u = String(it.unidad);
    req(u in FACTOR && typeof it.cantidad === 'number', 'Hay una línea de receta inválida.');
    return { id: it.id, receta_id: it.receta_id, material_id: it.ingrediente_id, cantidad: it.cantidad * FACTOR[u] };
  });
  delete d.ingredientes;
  delete d.receta_items;
}

/**
 * Los respaldos de esquema ≤ 4 usan ids numéricos; desde el esquema 5 los ids son UUID (texto).
 * Convierte cada id numérico en un UUID nuevo y actualiza las referencias entre tablas.
 */
export function remapearIds(d: Record<string, unknown>, salida?: Record<string, Map<string, string>>, gen: () => string = uuid): void {
  const mapas: Record<string, Map<string, string>> = {};
  for (const t of TABLAS) {
    const filas = d[t.n];
    if (!Array.isArray(filas)) continue;
    const m = new Map<string, string>();
    for (const f of filas) if (esObj(f) && f.id !== undefined && f.id !== null) m.set(String(f.id), gen());
    mapas[t.n] = m;
  }
  for (const t of TABLAS) {
    const filas = d[t.n];
    if (!Array.isArray(filas)) continue;
    d[t.n] = filas.map((f) => {
      if (!esObj(f)) return f;
      const out: Record<string, unknown> = { ...f };
      if (f.id !== undefined && f.id !== null) out.id = mapas[t.n].get(String(f.id));
      for (const c of t.cols.filter((x) => x.fk)) {
        const v = f[c.n];
        if (v === undefined || v === null) continue;
        out[c.n] = mapas[c.fk!]?.get(String(v)) ?? `huerfano:${String(v)}`;
      }
      return out;
    });
  }
  if (salida) Object.assign(salida, mapas);
}

/* ------------------------------ validar ------------------------------ */
function normalizar(t: TablaSpec, f: Fila, pos: number): Fila {
  const out: Fila = {};
  for (const c of t.cols) {
    let v = f[c.n];
    if (c.forzar !== undefined) {
      out[c.n] = c.forzar;
      continue;
    }
    if (v === undefined || v === null) {
      if (c.nulo) {
        out[c.n] = null;
        continue;
      }
      if (c.def !== undefined) v = typeof c.def === 'function' ? (c.def as () => unknown)() : c.def;
      else throw new Error(`"${t.n}" fila ${pos + 1}: falta el campo ${c.n}.`);
    }
    const donde = `"${t.n}" fila ${pos + 1}, campo ${c.n}`;
    if (c.t === 'int') {
      if (typeof v === 'boolean') v = v ? 1 : 0;
      req(Number.isInteger(v), `${donde}: debe ser un entero.`);
    } else if (c.t === 'num') {
      req(typeof v === 'number' && Number.isFinite(v), `${donde}: debe ser un número.`);
    } else {
      req(typeof v === 'string', `${donde}: debe ser texto.`);
    }
    if (c.pos) req(v > 0, `${donde}: debe ser mayor que 0.`);
    if (c.noNeg) req(v >= 0, `${donde}: no puede ser negativo.`);
    if (c.enum) req(c.enum.includes(v), `${donde}: valor no permitido (${v}).`);
    if (c.fecha) req(REG_FECHA.test(v), `${donde}: fecha inválida.`);
    if (c.hora) req(REG_HORA.test(v), `${donde}: hora inválida.`);
    if (c.noVacio) req(v.trim() !== '', `${donde}: no puede estar vacío.`);
    out[c.n] = v;
  }
  return out;
}

/** Valida estructura, tipos, relaciones y versión. Lanza un Error con mensaje en español si algo está mal. */
export function validarRespaldo(bruto: unknown, mapasSalida?: Record<string, Map<string, string>>): Respaldo {
  req(esObj(bruto), 'El archivo no es un respaldo válido.');
  req(bruto.app === APP_ID, 'El archivo no corresponde a esta app.');
  const version = bruto.schemaVersion;
  req(Number.isInteger(version), 'El respaldo no indica su versión de esquema.');
  req((version as number) <= VERSION_RESPALDO, `El respaldo es de una versión más nueva (esquema ${version}). Actualiza la app.`);
  req(esObj(bruto.datos), 'El respaldo no contiene datos.');
  const d: Record<string, unknown> = { ...bruto.datos };
  convertirCosteoAntiguo(d);
  if ((version as number) <= 4) remapearIds(d, mapasSalida);

  const datos: Record<string, Fila[]> = {};
  const ids: Record<string, Set<number>> = {};
  for (const t of TABLAS) {
    const crudo = d[t.n];
    if (crudo === undefined) {
      req(t.desde > (version as number), `Falta la tabla "${t.n}" en el archivo.`);
      continue; // respaldo de una versión que aún no la tenía: se conserva la actual
    }
    req(Array.isArray(crudo), `La tabla "${t.n}" no es una lista.`);
    const filas = crudo.map((f, i) => {
      req(esObj(f), `Fila ${i + 1} inválida en "${t.n}".`);
      return normalizar(t, f as Fila, i);
    });
    ids[t.n] = new Set(filas.map((f) => f.id as number));
    req(ids[t.n].size === filas.length, `Hay filas con id repetido en "${t.n}".`);
    datos[t.n] = filas;
  }
  // relaciones
  for (const t of TABLAS) {
    if (!datos[t.n]) continue;
    for (const c of t.cols.filter((x) => x.fk)) {
      for (const f of datos[t.n]) {
        const v = f[c.n];
        if (v === null) continue;
        req(ids[c.fk!] !== undefined, `"${t.n}" apunta a "${c.fk}", que no está en el archivo.`);
        req(ids[c.fk!].has(v), `"${t.n}" ${f.id}: ${c.n} apunta a algo que no existe.`);
      }
    }
  }
  for (const f of datos.receta_lineas ?? [])
    req((f.material_id === null) !== (f.subreceta_id === null), `La línea de receta ${f.id} debe usar un material o una sub-receta.`);

  if (Array.isArray(d.ajustes)) {
    datos.ajustes = (d.ajustes as unknown[])
      .filter((a): a is Record<string, string> => esObj(a) && CLAVES_AJUSTES.includes(a.clave as string) && typeof a.valor === 'string')
      .map((a) => ({ clave: a.clave, valor: a.valor }));
  }
  req(unico(Object.keys(datos)), 'Respaldo inconsistente.');
  return {
    app: APP_ID,
    schemaVersion: version as number,
    exportadoEn: typeof bruto.exportadoEn === 'string' ? bruto.exportadoEn : '',
    appVersion: typeof bruto.appVersion === 'string' ? bruto.appVersion : undefined,
    datos,
  };
}

export function resumenRespaldo(r: Respaldo): string {
  const n = (t: string) => r.datos[t]?.length;
  const partes: [string, number | undefined][] = [
    ['clientes', n('clientes')], ['encargos', n('encargos')], ['pagos', n('pagos')], ['compras', n('compras')], ['gastos', n('gastos')],
    ['productos', n('productos')], ['materiales', n('materiales')], ['recetas', n('recetas')],
  ];
  return partes.filter(([, c]) => c !== undefined).map(([t, c]) => `${c} ${t}`).join(', ');
}

/* ------------------------------ aplicar ------------------------------ */
/** Reemplaza los datos DENTRO de una transacción ya abierta (`tx`). */
export async function reemplazarDatosEn(tx: DbLike, r: Respaldo, gen: () => string = uuid): Promise<void> {
  const claves = CLAVES_AJUSTES.map((c) => `'${c}'`).join(',');
  for (const t of [...TABLAS].reverse()) {
    if (r.datos[t.n]) await tx.runAsync(`DELETE FROM ${t.n}`);
  }
  for (const t of TABLAS) {
    const filas = r.datos[t.n];
    if (!filas) continue;
    const cols = t.cols.map((c) => c.n);
    const sql = `INSERT INTO ${t.n} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    for (const f of filas) await tx.runAsync(sql, cols.map((c) => f[c]));
  }
  if (r.datos.ajustes) {
    await tx.runAsync(`DELETE FROM ajustes WHERE clave IN (${claves})`);
    for (const a of r.datos.ajustes) await tx.runAsync('INSERT INTO ajustes (id, clave, valor) VALUES (?, ?, ?)', [gen(), a.clave, a.valor]);
  }
}

/** Reemplaza los datos por los del respaldo en UNA transacción (si algo falla, no cambia nada). */
export async function reemplazarDatos(db: DbLike, r: Respaldo): Promise<void> {
  await db.withTransactionAsync((tx) => reemplazarDatosEn(tx, r));
}

/* ------------------- migración desde la base anterior (ids numéricos) ------------------- */
export interface DatosLegado {
  datos: Record<string, Fila[]>;
  fotos: Fila[];
  ajustes: Fila[];
}

/**
 * Convierte lo leído de la base anterior (esquema 4, ids numéricos) al formato nuevo (UUID).
 * Los recordatorios no se migran (se reprograman con los ids nuevos). Las fotos se enlazan con los encargos nuevos.
 */
export function prepararMigracion(legado: DatosLegado, gen: () => string = uuid): { respaldo: Respaldo; fotos: Fila[]; ajustes: Fila[] } {
  const mapas: Record<string, Map<string, string>> = {};
  const respaldo = validarRespaldo({ app: APP_ID, schemaVersion: 4, datos: legado.datos }, mapas);
  delete respaldo.datos.recordatorios;
  const fotos: Fila[] = [];
  for (const f of legado.fotos) {
    const encargo = mapas.encargos?.get(String(f.encargo_id));
    if (encargo) fotos.push({ id: gen(), encargo_id: encargo, archivo: f.archivo, creado_en: f.creado_en, subida: 0 });
  }
  return { respaldo, fotos, ajustes: legado.ajustes };
}
