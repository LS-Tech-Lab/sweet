import { getDb } from '../db/database';
import { Balance, obtenerBalance } from './balance';

export interface ResumenMes {
  balance: Balance;
  pedidos: number;
  entregados: number;
  facturado: number; // suma de precios de los pedidos del mes (no cancelados)
  ticket: number;
  topClientes: { nombre: string; pedidos: number; total: number }[];
  topProductos: { nombre: string; cantidad: number }[];
}

export async function obtenerResumen(desde: string, hasta: string): Promise<ResumenMes> {
  const db = await getDb();
  const balance = await obtenerBalance(desde, hasta);
  const g = await db.getFirstAsync<{ n: number; e: number; t: number | null }>(
    `SELECT COUNT(*) AS n, SUM(estado = 'entregado') AS e, SUM(precio_total) AS t
     FROM encargos WHERE fecha_entrega BETWEEN ? AND ? AND estado != 'cancelado'`,
    [desde, hasta]
  );
  const topClientes = await db.getAllAsync<{ nombre: string; pedidos: number; total: number }>(
    `SELECT c.nombre AS nombre, COUNT(*) AS pedidos, SUM(e.precio_total) AS total
     FROM encargos e JOIN clientes c ON c.id = e.cliente_id
     WHERE e.fecha_entrega BETWEEN ? AND ? AND e.estado != 'cancelado'
     GROUP BY c.id ORDER BY total DESC LIMIT 5`,
    [desde, hasta]
  );
  // "Lo más vendido": cuenta las líneas "N × Producto" que genera el catálogo en la descripción.
  const descripciones = await db.getAllAsync<{ descripcion: string }>(
    `SELECT descripcion FROM encargos WHERE fecha_entrega BETWEEN ? AND ? AND estado != 'cancelado'`,
    [desde, hasta]
  );
  const conteo = new Map<string, number>();
  for (const { descripcion } of descripciones) {
    for (const linea of descripcion.split('\n')) {
      const m = linea.match(/^\s*(\d+(?:[.,]\d+)?)\s*[×x]\s*(.+?)\s*$/i);
      if (!m) continue;
      const nombre = m[2];
      conteo.set(nombre, (conteo.get(nombre) ?? 0) + Number(m[1].replace(',', '.')));
    }
  }
  const topProductos = [...conteo.entries()]
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 5);

  const pedidos = g?.n ?? 0;
  const facturado = g?.t ?? 0;
  return { balance, pedidos, entregados: g?.e ?? 0, facturado, ticket: pedidos > 0 ? facturado / pedidos : 0, topClientes, topProductos };
}
