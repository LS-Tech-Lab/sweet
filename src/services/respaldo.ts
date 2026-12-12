import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { getDb } from '../db/database';
import { VERSION_ESQUEMA } from '../db/migrations';
import { Cliente, ESTADOS, Encargo, Pago, Recordatorio } from '../types';
import { sincronizarRecordatorios } from './recordatoriosEncargo';

const APP_ID = 'reposteria';

interface Compra {
  id: number;
  fecha: string;
  proveedor: string | null;
  descripcion: string;
  monto: number;
}
interface Gasto {
  id: number;
  fecha: string;
  descripcion: string;
  monto: number;
}

export interface Respaldo {
  app: string;
  schemaVersion: number;
  exportadoEn: string;
  appVersion?: string;
  datos: {
    clientes: Cliente[];
    encargos: Encargo[];
    recordatorios: Recordatorio[];
    pagos: Pago[];
    compras: Compra[];
    gastos: Gasto[];
  };
}

/* ------------------------------ EXPORTAR ------------------------------ */

export async function construirRespaldo(): Promise<Respaldo> {
  const db = await getDb();
  const todo = <T,>(tabla: string) => db.getAllAsync<T>(`SELECT * FROM ${tabla} ORDER BY id`);
  const [clientes, encargos, recordatorios, pagos, compras, gastos] = await Promise.all([
    todo<Cliente>('clientes'),
    todo<Encargo>('encargos'),
    todo<Recordatorio>('recordatorios'),
    todo<Pago>('pagos'),
    todo<Compra>('compras'),
    todo<Gasto>('gastos'),
  ]);
  return {
    app: APP_ID,
    schemaVersion: VERSION_ESQUEMA,
    exportadoEn: new Date().toISOString(),
    appVersion: Constants.expoConfig?.version,
    datos: { clientes, encargos, recordatorios, pagos, compras, gastos },
  };
}

/** Genera el JSON y abre el menú de compartir (guardar en Drive, WhatsApp, correo, etc.). */
export async function exportarRespaldo(): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
  const respaldo = await construirRespaldo();
  const archivo = new File(Paths.cache, `respaldo-reposteria-${format(new Date(), 'yyyyMMdd-HHmm')}.json`);
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(JSON.stringify(respaldo, null, 2));
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar respaldo',
    UTI: 'public.json',
  });
}

/* ------------------------------ IMPORTAR ------------------------------ */

const REG_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const REG_HORA = /^\d{2}:\d{2}$/;
const ESTADOS_OK = ESTADOS.map((e) => e.valor) as string[];
const TIPOS_REC = ['comprar', 'preparar', 'entregar', 'cobrar'];

function req(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}
const esObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const esInt = (x: unknown): x is number => Number.isInteger(x);
const esNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const esTxt = (x: unknown): x is string => typeof x === 'string';
const txtONull = (x: unknown): string | null => (esTxt(x) && x !== '' ? x : null);

function tabla(datos: Record<string, unknown>, nombre: string): Record<string, unknown>[] {
  const t = datos[nombre];
  req(Array.isArray(t), `Falta la tabla "${nombre}" en el archivo.`);
  t.forEach((f, i) => req(esObj(f), `Fila ${i + 1} inválida en "${nombre}".`));
  return t as Record<string, unknown>[];
}

/** Valida estructura, tipos y relaciones. Lanza Error con mensaje en español si algo está mal. */
export function validarRespaldo(bruto: unknown): Respaldo {
  req(esObj(bruto), 'El archivo no es un respaldo válido.');
  req(bruto.app === APP_ID, 'El archivo no corresponde a esta app.');
  req(esInt(bruto.schemaVersion), 'El respaldo no indica su versión de esquema.');
  req(
    bruto.schemaVersion <= VERSION_ESQUEMA,
    `El respaldo es de una versión más nueva (esquema ${bruto.schemaVersion}). Actualiza la app.`
  );
  // TODO: si schemaVersion < VERSION_ESQUEMA, transformar aquí los datos al esquema actual.
  req(esObj(bruto.datos), 'El respaldo no contiene datos.');
  const d = bruto.datos;

  const clientes: Cliente[] = tabla(d, 'clientes').map((f) => {
    req(esInt(f.id) && esTxt(f.nombre) && f.nombre.trim() !== '', 'Hay un cliente inválido.');
    return { id: f.id, nombre: f.nombre, telefono: txtONull(f.telefono), notas: txtONull(f.notas), creado_en: esTxt(f.creado_en) ? f.creado_en : new Date().toISOString() };
  });
  const idsCliente = new Set(clientes.map((c) => c.id));
  req(idsCliente.size === clientes.length, 'Hay clientes con id repetido.');

  const encargos: Encargo[] = tabla(d, 'encargos').map((f) => {
    req(
      esInt(f.id) && esInt(f.cliente_id) && esTxt(f.descripcion) && esTxt(f.fecha_entrega) && esTxt(f.hora_entrega) &&
        REG_FECHA.test(f.fecha_entrega) && REG_HORA.test(f.hora_entrega) && esTxt(f.estado) && ESTADOS_OK.includes(f.estado) &&
        esNum(f.precio_total) && f.precio_total >= 0,
      `Hay un encargo inválido (id ${String(f.id)}).`
    );
    req(idsCliente.has(f.cliente_id), `El encargo ${f.id} apunta a un cliente que no existe.`);
    return {
      id: f.id,
      cliente_id: f.cliente_id,
      descripcion: f.descripcion,
      fecha_entrega: f.fecha_entrega,
      hora_entrega: f.hora_entrega,
      estado: f.estado as Encargo['estado'],
      precio_total: f.precio_total,
      abono: esNum(f.abono) ? f.abono : 0,
      notas: txtONull(f.notas),
      creado_en: esTxt(f.creado_en) ? f.creado_en : new Date().toISOString(),
    };
  });
  const idsEncargo = new Set(encargos.map((e) => e.id));
  req(idsEncargo.size === encargos.length, 'Hay encargos con id repetido.');

  const recordatorios: Recordatorio[] = tabla(d, 'recordatorios').map((f) => {
    req(esInt(f.id) && esInt(f.encargo_id) && esTxt(f.tipo) && TIPOS_REC.includes(f.tipo) && esTxt(f.fecha_hora), 'Hay un recordatorio inválido.');
    req(idsEncargo.has(f.encargo_id), `El recordatorio ${f.id} apunta a un encargo que no existe.`);
    return { id: f.id, encargo_id: f.encargo_id, tipo: f.tipo as Recordatorio['tipo'], fecha_hora: f.fecha_hora, notificacion_id: null, activo: 0 };
  });

  const pagos: Pago[] = tabla(d, 'pagos').map((f) => {
    req(
      esInt(f.id) && esInt(f.encargo_id) && esTxt(f.fecha) && REG_FECHA.test(f.fecha) && esNum(f.monto) && (f.tipo === 'abono' || f.tipo === 'saldo'),
      'Hay un pago inválido.'
    );
    req(idsEncargo.has(f.encargo_id), `El pago ${f.id} apunta a un encargo que no existe.`);
    return { id: f.id, encargo_id: f.encargo_id, fecha: f.fecha, monto: f.monto, tipo: f.tipo };
  });

  const compras: Compra[] = tabla(d, 'compras').map((f) => {
    req(esInt(f.id) && esTxt(f.fecha) && REG_FECHA.test(f.fecha) && esTxt(f.descripcion) && esNum(f.monto), 'Hay una compra inválida.');
    return { id: f.id, fecha: f.fecha, proveedor: txtONull(f.proveedor), descripcion: f.descripcion, monto: f.monto };
  });

  const gastos: Gasto[] = tabla(d, 'gastos').map((f) => {
    req(esInt(f.id) && esTxt(f.fecha) && REG_FECHA.test(f.fecha) && esTxt(f.descripcion) && esNum(f.monto), 'Hay un gasto inválido.');
    return { id: f.id, fecha: f.fecha, descripcion: f.descripcion, monto: f.monto };
  });

  return {
    app: APP_ID,
    schemaVersion: bruto.schemaVersion,
    exportadoEn: esTxt(bruto.exportadoEn) ? bruto.exportadoEn : '',
    datos: { clientes, encargos, recordatorios, pagos, compras, gastos },
  };
}

export function resumenRespaldo(r: Respaldo): string {
  const d = r.datos;
  return `${d.clientes.length} clientes, ${d.encargos.length} encargos, ${d.pagos.length} pagos, ${d.compras.length} compras, ${d.gastos.length} gastos`;
}

/** Abre el selector de archivos, lee y valida. Devuelve null si el usuario cancela. */
export async function leerRespaldoDeArchivo(): Promise<Respaldo | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || r.assets.length === 0) return null;
  const texto = await new File(r.assets[0].uri).text();
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  return validarRespaldo(json);
}

/**
 * Reemplaza TODOS los datos por los del respaldo, en una sola transacción (si falla, no cambia nada).
 * Luego cancela las notificaciones viejas y reprograma los recordatorios de los encargos activos.
 */
export async function aplicarRespaldo(r: Respaldo): Promise<void> {
  const db = await getDb();
  const d = r.datos;

  await db.withTransactionAsync(async () => {
    for (const t of ['pagos', 'recordatorios', 'encargos', 'compras', 'gastos', 'clientes']) {
      await db.runAsync(`DELETE FROM ${t}`);
    }
    for (const c of d.clientes)
      await db.runAsync('INSERT INTO clientes (id, nombre, telefono, notas, creado_en) VALUES (?, ?, ?, ?, ?)', [c.id, c.nombre, c.telefono, c.notas, c.creado_en]);
    for (const e of d.encargos)
      await db.runAsync(
        `INSERT INTO encargos (id, cliente_id, descripcion, fecha_entrega, hora_entrega, estado, precio_total, abono, notas, creado_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.cliente_id, e.descripcion, e.fecha_entrega, e.hora_entrega, e.estado, e.precio_total, e.abono, e.notas, e.creado_en]
      );
    for (const x of d.recordatorios)
      await db.runAsync('INSERT INTO recordatorios (id, encargo_id, tipo, fecha_hora, notificacion_id, activo) VALUES (?, ?, ?, ?, NULL, 0)', [x.id, x.encargo_id, x.tipo, x.fecha_hora]);
    for (const p of d.pagos)
      await db.runAsync('INSERT INTO pagos (id, encargo_id, fecha, monto, tipo) VALUES (?, ?, ?, ?, ?)', [p.id, p.encargo_id, p.fecha, p.monto, p.tipo]);
    for (const c of d.compras)
      await db.runAsync('INSERT INTO compras (id, fecha, proveedor, descripcion, monto) VALUES (?, ?, ?, ?, ?)', [c.id, c.fecha, c.proveedor, c.descripcion, c.monto]);
    for (const g of d.gastos)
      await db.runAsync('INSERT INTO gastos (id, fecha, descripcion, monto) VALUES (?, ?, ?, ?)', [g.id, g.fecha, g.descripcion, g.monto]);
  });

  // Ya con los datos confirmados: limpiar notificaciones viejas y reprogramar.
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  for (const e of d.encargos) {
    await sincronizarRecordatorios(e.id).catch(() => {});
  }
}
