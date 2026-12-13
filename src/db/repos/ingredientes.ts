import { DatosIngrediente, Ingrediente } from '../../types';
import { getDb } from '../database';

export async function listarIngredientes(): Promise<Ingrediente[]> {
  const db = await getDb();
  return db.getAllAsync<Ingrediente>('SELECT * FROM ingredientes ORDER BY nombre COLLATE NOCASE');
}

export async function obtenerIngrediente(id: number): Promise<Ingrediente | null> {
  const db = await getDb();
  return db.getFirstAsync<Ingrediente>('SELECT * FROM ingredientes WHERE id = ?', [id]);
}

export async function crearIngrediente(d: DatosIngrediente): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO ingredientes (nombre, unidad, cantidad_compra, precio_compra, creado_en) VALUES (?, ?, ?, ?, ?)',
    [d.nombre, d.unidad, d.cantidad_compra, d.precio_compra, new Date().toISOString()]
  );
  return r.lastInsertRowId;
}

export async function actualizarIngrediente(id: number, d: DatosIngrediente): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE ingredientes SET nombre = ?, unidad = ?, cantidad_compra = ?, precio_compra = ? WHERE id = ?', [
    d.nombre,
    d.unidad,
    d.cantidad_compra,
    d.precio_compra,
    id,
  ]);
}

export async function eliminarIngrediente(id: number): Promise<void> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM receta_items WHERE ingrediente_id = ?', [id]);
  if ((f?.n ?? 0) > 0) throw new Error(`Este ingrediente se usa en ${f?.n} línea(s) de recetas. Quítalo de las recetas primero.`);
  await db.runAsync('DELETE FROM ingredientes WHERE id = ?', [id]);
}
