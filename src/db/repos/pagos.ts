import { Pago } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarPagosDeEncargo(encargoId: string): Promise<Pago[]> {
  const db = await getDb();
  return db.getAllAsync<Pago>('SELECT * FROM pagos WHERE encargo_id = ? ORDER BY fecha, id', [encargoId]);
}

export async function insertarPago(p: Omit<Pago, 'id'>): Promise<string> {
  const db = await getDb();
  const id = uuid();
  await db.runAsync('INSERT INTO pagos (id, encargo_id, fecha, monto, tipo) VALUES (?, ?, ?, ?, ?)', [id, p.encargo_id, p.fecha, p.monto, p.tipo]);
  return id;
}

export async function sumaPagos(desde: string, hasta: string): Promise<number> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ t: number | null }>('SELECT SUM(monto) AS t FROM pagos WHERE fecha BETWEEN ? AND ?', [desde, hasta]);
  return f?.t ?? 0;
}

export async function eliminarPago(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM pagos WHERE id = ?', [id]);
}
