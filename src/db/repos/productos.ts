import { DatosProducto, Producto } from '../../types';
import { getDb } from '../database';

export async function listarProductos(): Promise<Producto[]> {
  const db = await getDb();
  return db.getAllAsync<Producto>('SELECT * FROM productos ORDER BY nombre COLLATE NOCASE');
}

export async function obtenerProducto(id: number): Promise<Producto | null> {
  const db = await getDb();
  return db.getFirstAsync<Producto>('SELECT * FROM productos WHERE id = ?', [id]);
}

export async function crearProducto(d: DatosProducto): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync('INSERT INTO productos (nombre, precio, notas, receta_id, creado_en) VALUES (?, ?, ?, ?, ?)', [
    d.nombre,
    d.precio,
    d.notas,
    d.receta_id,
    new Date().toISOString(),
  ]);
  return r.lastInsertRowId;
}

export async function actualizarProducto(id: number, d: DatosProducto): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE productos SET nombre = ?, precio = ?, notas = ?, receta_id = ? WHERE id = ?', [d.nombre, d.precio, d.notas, d.receta_id, id]);
}

export async function eliminarProducto(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM productos WHERE id = ?', [id]);
}
