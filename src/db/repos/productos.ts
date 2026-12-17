import { DatosProducto, Producto } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarProductos(): Promise<Producto[]> {
  const db = await getDb();
  return db.getAllAsync<Producto>('SELECT * FROM productos ORDER BY nombre COLLATE NOCASE');
}

export async function obtenerProducto(id: string): Promise<Producto | null> {
  const db = await getDb();
  return db.getFirstAsync<Producto>('SELECT * FROM productos WHERE id = ?', [id]);
}

export async function crearProducto(d: DatosProducto): Promise<string> {
  const db = await getDb();
  const id = uuid();
  await db.runAsync('INSERT INTO productos (id, nombre, precio, notas, receta_id, creado_en) VALUES (?, ?, ?, ?, ?, ?)', [id, d.nombre, d.precio, d.notas, d.receta_id, new Date().toISOString()]);
  return id;
}

export async function actualizarProducto(id: string, d: DatosProducto): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE productos SET nombre = ?, precio = ?, notas = ?, receta_id = ? WHERE id = ?', [d.nombre, d.precio, d.notas, d.receta_id, id]);
}

export async function eliminarProducto(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM productos WHERE id = ?', [id]);
}
