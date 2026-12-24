import { guardarAjuste, obtenerAjuste } from '../db/repos/ajustes';
import { cancelarNotificacion, pedirPermisos, programarSemanal } from './notificaciones';

const ACTIVO = 'respaldo_semanal';
const ID = 'respaldo_semanal_id';

export async function recordatorioRespaldoActivo(): Promise<boolean> {
  return (await obtenerAjuste(ACTIVO)) === '1';
}

/** Programa (o reprograma) el aviso semanal. Devuelve false si no hay permiso de notificaciones. */
export async function activarRecordatorioRespaldo(): Promise<boolean> {
  if (!(await pedirPermisos().catch(() => false))) return false;
  const viejo = await obtenerAjuste(ID);
  if (viejo) await cancelarNotificacion(viejo);
  const id = await programarSemanal(
    'Copia semanal',
    "Guarda una copia de Sweet Mila's desde la pestaña Más para no perder tus datos.",
    { ir: 'ajustes' }
  );
  await guardarAjuste(ID, id);
  await guardarAjuste(ACTIVO, '1');
  return true;
}

export async function desactivarRecordatorioRespaldo(): Promise<void> {
  const viejo = await obtenerAjuste(ID);
  if (viejo) await cancelarNotificacion(viejo);
  await guardarAjuste(ACTIVO, '0');
}

/** Al abrir la app: la primera vez lo activa; si estaba activo, lo reprograma por si se perdió. */
export async function inicializarRecordatorioRespaldo(): Promise<void> {
  const estado = await obtenerAjuste(ACTIVO);
  if (estado === null || estado === '1') await activarRecordatorioRespaldo();
}
