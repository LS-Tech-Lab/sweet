import { DatosEncargo, EncargoDetalle, Estado } from '../../types';
import { hoyISO } from '../../utils/fechas';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

const SELECT = `
SELECT e.*, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono,
  COALESCE((SELECT SUM(p.monto) FROM pagos p WHERE p.encargo_id = e.id), 0) AS pagado
FROM encargos e JOIN clientes c ON c.id = e.cliente_id`;

type Fila = Omit<EncargoDetalle, 'saldo'>;
const conSaldo = (f: Fila): EncargoDetalle => ({ ...f, saldo: f.precio_total - f.pagado });

const ORDEN = `ORDER BY (e.estado IN ('entregado','cancelado')), e.fecha_entrega, e.hora_entrega`;

export type FiltroEncargos = 'activos' | 'todos' | Estado;

export async function listarEncargos(filtro: FiltroEncargos = 'activos'): Promise<EncargoDetalle[]> {
  const db = await getDb();
  let where = '';
  let params: string[] = [];
  if (filtro === 'activos') where = `WHERE e.estado NOT IN ('entregado','cancelado')`;
  else if (filtro !== 'todos') {
    where = 'WHERE e.estado = ?';
    params = [filtro];
  }
  const filas = await db.getAllAsync<Fila>(`${SELECT} ${where} ${ORDEN}`, params);
  return filas.map(conSaldo);
}

export async function listarEncargosDeCliente(clienteId: string): Promise<EncargoDetalle[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<Fila>(`${SELECT} WHERE e.cliente_id = ? ${ORDEN}`, [clienteId]);
  return filas.map(conSaldo);
}

export async function obtenerEncargo(id: string): Promise<EncargoDetalle | null> {
  const db = await getDb();
  const f = await db.getFirstAsync<Fila>(`${SELECT} WHERE e.id = ?`, [id]);
  return f ? conSaldo(f) : null;
}

/** Crea el encargo; si hay abono inicial lo registra también como pago tipo 'abono'. */
export async function crearEncargo(d: DatosEncargo, abonoInicial: number): Promise<string> {
  const db = await getDb();
  const id = uuid();
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync(
      `INSERT INTO encargos (id, cliente_id, descripcion, fecha_entrega, hora_entrega, estado, precio_total, abono, notas, creado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, d.cliente_id, d.descripcion, d.fecha_entrega, d.hora_entrega, d.estado, d.precio_total, abonoInicial, d.notas, new Date().toISOString()]
    );
    if (abonoInicial > 0) {
      await tx.runAsync('INSERT INTO pagos (id, encargo_id, fecha, monto, tipo) VALUES (?, ?, ?, ?, ?)', [uuid(), id, hoyISO(), abonoInicial, 'abono']);
    }
  });
  return id;
}

export async function actualizarEncargo(id: string, d: DatosEncargo): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE encargos SET cliente_id = ?, descripcion = ?, fecha_entrega = ?, hora_entrega = ?,
     estado = ?, precio_total = ?, notas = ? WHERE id = ?`,
    [d.cliente_id, d.descripcion, d.fecha_entrega, d.hora_entrega, d.estado, d.precio_total, d.notas, id]
  );
}

export async function cambiarEstado(id: string, estado: Estado): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE encargos SET estado = ? WHERE id = ?', [estado, id]);
}

/** Borra el encargo junto con sus pagos, fotos y recordatorios (la base local no aplica cascadas). */
export async function eliminarEncargo(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM pagos WHERE encargo_id = ?', [id]);
    await tx.runAsync('DELETE FROM fotos WHERE encargo_id = ?', [id]);
    await tx.runAsync('DELETE FROM recordatorios WHERE encargo_id = ?', [id]);
    await tx.runAsync('DELETE FROM encargos WHERE id = ?', [id]);
  });
}

/** Encargos activos (no entregados ni cancelados) con entrega entre dos fechas YYYY-MM-DD, inclusive. */
export async function listarEncargosEntre(desde: string, hasta: string): Promise<EncargoDetalle[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<Fila>(
    `${SELECT} WHERE e.fecha_entrega BETWEEN ? AND ? AND e.estado NOT IN ('entregado','cancelado')
     ORDER BY e.fecha_entrega, e.hora_entrega`,
    [desde, hasta]
  );
  return filas.map(conSaldo);
}

/** Encargos no cancelados con saldo > 0 (incluye entregados que aún no se han pagado por completo). */
export async function listarSaldosPendientes(): Promise<EncargoDetalle[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<Fila>(
    `SELECT * FROM (${SELECT}) t
     WHERE t.estado != 'cancelado' AND (t.precio_total - t.pagado) > 0.004
     ORDER BY t.fecha_entrega, t.hora_entrega`
  );
  return filas.map(conSaldo);
}

/** Encargos activos cuya fecha de entrega ya pasó (antes de hoy). */
export async function listarEncargosAtrasados(): Promise<EncargoDetalle[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<Fila>(
    `${SELECT} WHERE e.fecha_entrega < ? AND e.estado NOT IN ('entregado','cancelado')
     ORDER BY e.fecha_entrega, e.hora_entrega`,
    [hoyISO()]
  );
  return filas.map(conSaldo);
}

/** Encargos no cancelados con entrega entre dos fechas (para el calendario). */
export async function listarEncargosDelMes(desde: string, hasta: string): Promise<EncargoDetalle[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<Fila>(
    `${SELECT} WHERE e.fecha_entrega BETWEEN ? AND ? AND e.estado != 'cancelado'
     ORDER BY e.fecha_entrega, e.hora_entrega`,
    [desde, hasta]
  );
  return filas.map(conSaldo);
}
