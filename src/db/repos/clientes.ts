import { ClienteResumen, Cliente, DatosCliente } from '../../types';
import { getDb } from '../database';

export async function listarClientes(): Promise<ClienteResumen[]> {
  const db = await getDb();
  return db.getAllAsync<ClienteResumen>(
    `SELECT c.*, (SELECT COUNT(*) FROM encargos e WHERE e.cliente_id = c.id) AS total_encargos
     FROM clientes c ORDER BY c.nombre COLLATE NOCASE`
  );
}

export async function obtenerCliente(id: number): Promise<Cliente | null> {
  const db = await getDb();
  return db.getFirstAsync<Cliente>('SELECT * FROM clientes WHERE id = ?', [id]);
}

export async function crearCliente(d: DatosCliente): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO clientes (nombre, telefono, notas, creado_en) VALUES (?, ?, ?, ?)',
    [d.nombre, d.telefono, d.notas, new Date().toISOString()]
  );
  return r.lastInsertRowId;
}

export async function actualizarCliente(id: number, d: DatosCliente): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE clientes SET nombre = ?, telefono = ?, notas = ? WHERE id = ?', [
    d.nombre,
    d.telefono,
    d.notas,
    id,
  ]);
}

/** No permite borrar clientes con encargos (se perdería el historial). */
export async function eliminarCliente(id: number): Promise<void> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM encargos WHERE cliente_id = ?', [id]);
  if ((f?.n ?? 0) > 0) {
    throw new Error('Este cliente tiene encargos. Elimina o reasigna sus encargos primero.');
  }
  await db.runAsync('DELETE FROM clientes WHERE id = ?', [id]);
}
