import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export interface DatosEgreso {
  fecha: string; // YYYY-MM-DD
  proveedor: string | null;
  descripcion: string;
  monto: number;
}

export async function insertarCompra(d: DatosEgreso): Promise<string> {
  const db = await getDb();
  const id = uuid();
  await db.runAsync('INSERT INTO compras (id, fecha, proveedor, descripcion, monto) VALUES (?, ?, ?, ?, ?)', [id, d.fecha, d.proveedor, d.descripcion, d.monto]);
  return id;
}

export async function sumaCompras(desde: string, hasta: string): Promise<number> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ t: number | null }>('SELECT SUM(monto) AS t FROM compras WHERE fecha BETWEEN ? AND ?', [desde, hasta]);
  return f?.t ?? 0;
}

export async function eliminarCompra(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM compra_lineas WHERE compra_id = ?', [id]);
    await tx.runAsync('DELETE FROM compras WHERE id = ?', [id]);
  });
}

export interface LineaCompraInput {
  material_id: string | null;
  presentacion_id: string | null;
  descripcion: string;
  cantidad: number; // nº de presentaciones compradas
  precio_unit: number | null; // $ por presentación
  importe: number;
}

/** Registra una compra con líneas por material. El total (suma de líneas) queda en `compras.monto` en USD, así Caja la cuenta igual. */
export async function insertarCompraDetallada(
  c: {
    fecha: string;
    proveedor: string | null;
    proveedor_id: string | null;
    moneda?: 'USD' | 'VES';
    tasa_bs?: number | null;
    origen?: 'manual' | 'foto_factura';
  },
  lineas: LineaCompraInput[]
): Promise<string> {
  const db = await getDb();
  const total = Math.round(lineas.reduce((s, l) => s + l.importe, 0) * 100) / 100;
  const nombres = lineas.slice(0, 3).map((l) => l.descripcion).join(', ');
  const descripcion = lineas.length > 3 ? `${nombres}… (${lineas.length} artículos)` : nombres;
  const id = uuid();
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync('INSERT INTO compras (id, fecha, proveedor, descripcion, monto, proveedor_id, moneda, tasa_bs, origen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
      id,
      c.fecha,
      c.proveedor,
      descripcion,
      total,
      c.proveedor_id,
      c.moneda ?? 'USD',
      c.tasa_bs ?? null,
      c.origen ?? 'manual',
    ]);
    for (const l of lineas) {
      await tx.runAsync(
        'INSERT INTO compra_lineas (id, compra_id, material_id, presentacion_id, descripcion, cantidad, precio_unit, importe) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [uuid(), id, l.material_id, l.presentacion_id, l.descripcion, l.cantidad, l.precio_unit, l.importe]
      );
    }
  });
  return id;
}
