import { Pago } from '../../types';
import { getDb } from '../database';

export async function listarPagosDeEncargo(encargoId: number): Promise<Pago[]> {
  const db = await getDb();
  return db.getAllAsync<Pago>('SELECT * FROM pagos WHERE encargo_id = ? ORDER BY fecha, id', [encargoId]);
}

// Se usa desde la fase 4 (Caja).
export async function insertarPago(p: Omit<Pago, 'id'>): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync('INSERT INTO pagos (encargo_id, fecha, monto, tipo) VALUES (?, ?, ?, ?)', [
    p.encargo_id,
    p.fecha,
    p.monto,
    p.tipo,
  ]);
  return r.lastInsertRowId;
}

export async function sumaPagos(desde: string, hasta: string): Promise<number> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ t: number | null }>('SELECT SUM(monto) AS t FROM pagos WHERE fecha BETWEEN ? AND ?', [desde, hasta]);
  return f?.t ?? 0;
}

export async function eliminarPago(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM pagos WHERE id = ?', [id]);
}
