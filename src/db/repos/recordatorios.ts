import { Recordatorio, TipoRecordatorio } from '../../types';
import { getDb } from '../database';

export async function listarRecordatoriosDeEncargo(encargoId: number): Promise<Recordatorio[]> {
  const db = await getDb();
  return db.getAllAsync<Recordatorio>('SELECT * FROM recordatorios WHERE encargo_id = ? ORDER BY fecha_hora', [encargoId]);
}

/** Para la pantalla Hoy (fase 3). */
export async function listarRecordatoriosActivos(): Promise<(Recordatorio & { cliente_nombre: string; descripcion: string })[]> {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT r.*, c.nombre AS cliente_nombre, e.descripcion
     FROM recordatorios r
     JOIN encargos e ON e.id = r.encargo_id
     JOIN clientes c ON c.id = e.cliente_id
     WHERE r.activo = 1 ORDER BY r.fecha_hora`
  );
}

export async function insertarRecordatorio(r: {
  encargo_id: number;
  tipo: TipoRecordatorio;
  fecha_hora: string;
  notificacion_id: string | null;
  activo: boolean;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO recordatorios (encargo_id, tipo, fecha_hora, notificacion_id, activo) VALUES (?, ?, ?, ?, ?)',
    [r.encargo_id, r.tipo, r.fecha_hora, r.notificacion_id, r.activo ? 1 : 0]
  );
}

export async function eliminarRecordatoriosDeEncargo(encargoId: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM recordatorios WHERE encargo_id = ?', [encargoId]);
}

export async function desactivarRecordatoriosDeEncargo(encargoId: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE recordatorios SET activo = 0, notificacion_id = NULL WHERE encargo_id = ?', [encargoId]);
}
