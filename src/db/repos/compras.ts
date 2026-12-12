import { getDb } from '../database';

export interface DatosEgreso {
  fecha: string; // YYYY-MM-DD
  proveedor: string | null;
  descripcion: string;
  monto: number;
}

export async function insertarCompra(d: DatosEgreso): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync('INSERT INTO compras (fecha, proveedor, descripcion, monto) VALUES (?, ?, ?, ?)', [
    d.fecha,
    d.proveedor,
    d.descripcion,
    d.monto,
  ]);
  return r.lastInsertRowId;
}

export async function sumaCompras(desde: string, hasta: string): Promise<number> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ t: number | null }>('SELECT SUM(monto) AS t FROM compras WHERE fecha BETWEEN ? AND ?', [desde, hasta]);
  return f?.t ?? 0;
}

export async function eliminarCompra(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM compras WHERE id = ?', [id]);
}
