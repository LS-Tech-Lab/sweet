import { getDb } from '../database';

export async function insertarGasto(d: { fecha: string; descripcion: string; monto: number }): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync('INSERT INTO gastos (fecha, descripcion, monto) VALUES (?, ?, ?)', [d.fecha, d.descripcion, d.monto]);
  return r.lastInsertRowId;
}

export async function sumaGastos(desde: string, hasta: string): Promise<number> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ t: number | null }>('SELECT SUM(monto) AS t FROM gastos WHERE fecha BETWEEN ? AND ?', [desde, hasta]);
  return f?.t ?? 0;
}

export async function eliminarGasto(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM gastos WHERE id = ?', [id]);
}
