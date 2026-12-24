import { getDb } from '../db/database';
import { sumaCompras } from '../db/repos/compras';
import { sumaGastos } from '../db/repos/gastos';
import { sumaPagos } from '../db/repos/pagos';

export interface Balance {
  ingresos: number; // pagos/abonos cobrados
  compras: number;
  gastos: number;
  neto: number; // ingresos - compras - gastos
}

export interface Movimiento {
  tipo: 'pago' | 'compra' | 'gasto';
  id: string;
  fecha: string;
  monto: number;
  descripcion: string;
  encargo_id: string | null;
}

/** Balance entre dos fechas YYYY-MM-DD, inclusive. */
export async function obtenerBalance(desde: string, hasta: string): Promise<Balance> {
  const [ingresos, compras, gastos] = await Promise.all([
    sumaPagos(desde, hasta),
    sumaCompras(desde, hasta),
    sumaGastos(desde, hasta),
  ]);
  return { ingresos, compras, gastos, neto: ingresos - compras - gastos };
}

export async function listarMovimientos(desde: string, hasta: string, limite = 50): Promise<Movimiento[]> {
  const db = await getDb();
  return db.getAllAsync<Movimiento>(
    `SELECT * FROM (
       SELECT 'pago' AS tipo, p.id AS id, p.fecha AS fecha, p.monto AS monto,
              (c.nombre || ' · ' || e.descripcion) AS descripcion, p.encargo_id AS encargo_id
       FROM pagos p JOIN encargos e ON e.id = p.encargo_id JOIN clientes c ON c.id = e.cliente_id
       WHERE p.fecha BETWEEN ? AND ?
       UNION ALL
       SELECT 'compra', id, fecha, monto, COALESCE(proveedor || ' · ', '') || descripcion, NULL
       FROM compras WHERE fecha BETWEEN ? AND ?
       UNION ALL
       SELECT 'gasto', id, fecha, monto, descripcion, NULL
       FROM gastos WHERE fecha BETWEEN ? AND ?
     ) ORDER BY fecha DESC, id DESC LIMIT ?`,
    [desde, hasta, desde, hasta, desde, hasta, limite]
  );
}

/** Un solo movimiento, para su pantalla de detalle. */
export async function obtenerMovimiento(tipo: Movimiento['tipo'], id: string): Promise<Movimiento | null> {
  const todos = await listarMovimientos('0000-01-01', '9999-12-31', 100000);
  return todos.find((m) => m.tipo === tipo && m.id === id) ?? null;
}
