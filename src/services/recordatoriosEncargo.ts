import { formatISO, parseISO, setHours, subDays, subHours } from 'date-fns';
import { listarEncargos, obtenerEncargo } from '../db/repos/encargos';
import {
  desactivarRecordatoriosDeEncargo,
  eliminarRecordatorio,
  eliminarRecordatoriosDeEncargo,
  insertarRecordatorio,
  listarRecordatoriosDeEncargo,
  listarTodosLosRecordatorios,
} from '../db/repos/recordatorios';
import { ESTADOS_FINALES, ETIQUETA_RECORDATORIO, EncargoDetalle, Recordatorio, TipoRecordatorio } from '../types';
import { combinar, etiquetaCorta } from '../utils/fechas';
import { cancelarNotificacion, pedirPermisos, permisosConcedidos, programarNotificacion } from './notificaciones';

export interface ResultadoRecordatorios {
  avisos: string[];
}

/** Huella de lo que determina los recordatorios de un encargo. Si cambia (aunque sea desde otro teléfono), se reprograman. */
export const firmaDe = (e: EncargoDetalle): string =>
  [e.estado, e.fecha_entrega, e.hora_entrega, e.saldo > 0.004 ? 'S' : 'P', e.cliente_nombre, e.descripcion].join('|');

/** Cancela las notificaciones programadas del encargo y marca sus recordatorios como inactivos. */
export async function cancelarRecordatorios(encargoId: string): Promise<void> {
  const actuales = await listarRecordatoriosDeEncargo(encargoId);
  for (const r of actuales) {
    if (r.notificacion_id) await cancelarNotificacion(r.notificacion_id);
  }
  await desactivarRecordatoriosDeEncargo(encargoId);
}

const a9 = (d: Date) => setHours(new Date(d.getFullYear(), d.getMonth(), d.getDate()), 9);

/**
 * Cancela los recordatorios viejos y programa los nuevos:
 *  - comprar:   3 días antes, 09:00
 *  - preparar:  1 día antes, 09:00
 *  - entregar:  2 horas antes
 *  - cobrar:    2 horas antes (solo si saldo > 0)
 * No programa fechas pasadas (las guarda inactivas y avisa).
 */
export async function sincronizarRecordatorios(encargoId: string): Promise<ResultadoRecordatorios> {
  const avisos: string[] = [];
  const e = await obtenerEncargo(encargoId);

  await cancelarRecordatorios(encargoId);
  await eliminarRecordatoriosDeEncargo(encargoId);

  if (!e || ESTADOS_FINALES.includes(e.estado)) return { avisos };
  const firma = firmaDe(e);

  const entrega = combinar(e.fecha_entrega, e.hora_entrega);
  const dosHorasAntes = subHours(entrega, 2);
  const plan: { tipo: TipoRecordatorio; fecha: Date }[] = [
    { tipo: 'comprar', fecha: a9(subDays(entrega, 3)) },
    { tipo: 'preparar', fecha: a9(subDays(entrega, 1)) },
    { tipo: 'entregar', fecha: dosHorasAntes },
  ];
  if (e.saldo > 0) plan.push({ tipo: 'cobrar', fecha: dosHorasAntes });

  let permisos: boolean | null = null;
  const ahora = new Date();
  const pasados: string[] = [];
  let sinPermiso = false;
  const guardar = (tipo: TipoRecordatorio, fecha_hora: string, notificacion_id: string | null, activo: boolean) =>
    insertarRecordatorio({ encargo_id: encargoId, tipo, fecha_hora, notificacion_id, activo, firma });

  for (const p of plan) {
    const fecha_hora = formatISO(p.fecha);
    if (p.fecha.getTime() <= ahora.getTime()) {
      await guardar(p.tipo, fecha_hora, null, false);
      pasados.push(ETIQUETA_RECORDATORIO[p.tipo].toLowerCase());
      continue;
    }
    if (permisos === null) permisos = await pedirPermisos().catch(() => false);
    if (!permisos) {
      await guardar(p.tipo, fecha_hora, null, false);
      sinPermiso = true;
      continue;
    }
    try {
      const titulo = ETIQUETA_RECORDATORIO[p.tipo];
      const cuerpo = `${e.cliente_nombre}: ${e.descripcion} (entrega ${etiquetaCorta(e.fecha_entrega, e.hora_entrega)})`;
      const id = await programarNotificacion(p.fecha, titulo, cuerpo, { encargoId, tipo: p.tipo });
      await guardar(p.tipo, fecha_hora, id, true);
    } catch {
      await guardar(p.tipo, fecha_hora, null, false);
      avisos.push(`No se pudo programar: ${ETIQUETA_RECORDATORIO[p.tipo].toLowerCase()}.`);
    }
  }

  if (pasados.length) avisos.push(`Ya pasó la hora y no se programó: ${pasados.join(', ')}.`);
  if (sinPermiso) avisos.push('Las notificaciones están desactivadas. Actívalas en los ajustes del teléfono para recibir recordatorios.');
  return { avisos };
}

/**
 * Pone al día los recordatorios de ESTE teléfono con los encargos actuales. Hace falta cuando los encargos cambian
 * desde otro dispositivo (sincronización): crea los que faltan, reprograma los que cambiaron y quita los de encargos
 * entregados, cancelados o eliminados. Se ejecuta al abrir la app, al volver a ella y tras recibir datos de la nube.
 */
export async function reconciliarRecordatorios(): Promise<void> {
  const [encargos, recs, permisos] = await Promise.all([listarEncargos('todos'), listarTodosLosRecordatorios(), permisosConcedidos().catch(() => false)]);
  const porEncargo = new Map<string, Recordatorio[]>();
  for (const r of recs) porEncargo.set(r.encargo_id, [...(porEncargo.get(r.encargo_id) ?? []), r]);
  const existentes = new Set(encargos.map((e) => e.id));

  for (const [encargoId, lista] of porEncargo) {
    if (existentes.has(encargoId)) continue;
    for (const r of lista) {
      if (r.notificacion_id) await cancelarNotificacion(r.notificacion_id);
      await eliminarRecordatorio(r.id);
    }
  }
  const ahora = Date.now();
  for (const e of encargos) {
    const lista = porEncargo.get(e.id) ?? [];
    if (ESTADOS_FINALES.includes(e.estado)) {
      if (lista.some((r) => r.activo || r.notificacion_id)) await cancelarRecordatorios(e.id);
      continue;
    }
    const f = firmaDe(e);
    const cambio = lista.length === 0 || lista.some((r) => r.firma !== f);
    const pendientePorPermiso = permisos && lista.some((r) => !r.activo && parseISO(r.fecha_hora).getTime() > ahora);
    if (cambio || pendientePorPermiso) await sincronizarRecordatorios(e.id).catch(() => {});
  }
}
