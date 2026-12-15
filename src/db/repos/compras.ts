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

export interface LineaCompraInput {
  material_id: number | null;
  presentacion_id: number | null;
  descripcion: string;
  cantidad: number; // nº de presentaciones compradas
  precio_unit: number | null; // $ por presentación
  importe: number;
}

/** Registra una compra con líneas por material. El total (suma de líneas) queda en `compras.monto`, así Caja la cuenta igual. */
export async function insertarCompraDetallada(
  c: { fecha: string; proveedor: string | null; proveedor_id: number | null },
  lineas: LineaCompraInput[]
): Promise<number> {
  const db = await getDb();
  const total = Math.round(lineas.reduce((s, l) => s + l.importe, 0) * 100) / 100;
  const nombres = lineas.slice(0, 3).map((l) => l.descripcion).join(', ');
  const descripcion = lineas.length > 3 ? `${nombres}… (${lineas.length} artículos)` : nombres;
  let id = 0;
  await db.withTransactionAsync(async () => {
    const r = await db.runAsync('INSERT INTO compras (fecha, proveedor, descripcion, monto, proveedor_id, origen) VALUES (?, ?, ?, ?, ?, ?)', [
      c.fecha, c.proveedor, descripcion, total, c.proveedor_id, 'manual',
    ]);
    id = r.lastInsertRowId;
    for (const l of lineas) {
      await db.runAsync(
        'INSERT INTO compra_lineas (compra_id, material_id, presentacion_id, descripcion, cantidad, precio_unit, importe) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, l.material_id, l.presentacion_id, l.descripcion, l.cantidad, l.precio_unit, l.importe]
      );
    }
  });
  return id;
}
