import { formatISO, setHours, subDays, subHours } from 'date-fns';
import {
  desactivarRecordatoriosDeEncargo,
  eliminarRecordatoriosDeEncargo,
  insertarRecordatorio,
  listarRecordatoriosDeEncargo,
} from '../db/repos/recordatorios';
import { obtenerEncargo } from '../db/repos/encargos';
import { ESTADOS_FINALES, ETIQUETA_RECORDATORIO, TipoRecordatorio } from '../types';
import { combinar, etiquetaCorta } from '../utils/fechas';
import { cancelarNotificacion, pedirPermisos, programarNotificacion } from './notificaciones';

export interface ResultadoRecordatorios {
  avisos: string[];
}

/** Cancela las notificaciones programadas del encargo y marca sus recordatorios como inactivos. */
export async function cancelarRecordatorios(encargoId: number): Promise<void> {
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
export async function sincronizarRecordatorios(encargoId: number): Promise<ResultadoRecordatorios> {
  const avisos: string[] = [];
  const e = await obtenerEncargo(encargoId);

  // Cancelar lo anterior siempre
  await cancelarRecordatorios(encargoId);
  await eliminarRecordatoriosDeEncargo(encargoId);

  if (!e || ESTADOS_FINALES.includes(e.estado)) return { avisos };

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

  for (const p of plan) {
    const fecha_hora = formatISO(p.fecha);
    if (p.fecha.getTime() <= ahora.getTime()) {
      await insertarRecordatorio({ encargo_id: encargoId, tipo: p.tipo, fecha_hora, notificacion_id: null, activo: false });
      pasados.push(ETIQUETA_RECORDATORIO[p.tipo].toLowerCase());
      continue;
    }
    if (permisos === null) permisos = await pedirPermisos().catch(() => false);
    if (!permisos) {
      await insertarRecordatorio({ encargo_id: encargoId, tipo: p.tipo, fecha_hora, notificacion_id: null, activo: false });
      sinPermiso = true;
      continue;
    }
    try {
      const titulo = ETIQUETA_RECORDATORIO[p.tipo];
      const cuerpo = `${e.cliente_nombre}: ${e.descripcion} (entrega ${etiquetaCorta(e.fecha_entrega, e.hora_entrega)})`;
      const id = await programarNotificacion(p.fecha, titulo, cuerpo, { encargoId, tipo: p.tipo });
      await insertarRecordatorio({ encargo_id: encargoId, tipo: p.tipo, fecha_hora, notificacion_id: id, activo: true });
    } catch {
      await insertarRecordatorio({ encargo_id: encargoId, tipo: p.tipo, fecha_hora, notificacion_id: null, activo: false });
      avisos.push(`No se pudo programar: ${ETIQUETA_RECORDATORIO[p.tipo].toLowerCase()}.`);
    }
  }

  if (pasados.length) avisos.push(`Ya pasó la hora y no se programó: ${pasados.join(', ')}.`);
  if (sinPermiso) avisos.push('Las notificaciones están desactivadas. Actívalas en los ajustes del teléfono para recibir recordatorios.');
  return { avisos };
}
