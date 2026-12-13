import { DatosReceta, Receta, RecetaItemDetalle, UnidadMedida } from '../../types';
import { getDb } from '../database';

const SELECT_ITEMS = `
SELECT i.id, i.receta_id, i.ingrediente_id, i.cantidad, i.unidad,
       g.nombre AS ing_nombre, g.unidad AS ing_unidad,
       g.cantidad_compra AS ing_cantidad_compra, g.precio_compra AS ing_precio_compra
FROM receta_items i JOIN ingredientes g ON g.id = i.ingrediente_id`;

export async function listarRecetas(): Promise<Receta[]> {
  const db = await getDb();
  return db.getAllAsync<Receta>('SELECT * FROM recetas ORDER BY nombre COLLATE NOCASE');
}

export async function obtenerReceta(id: number): Promise<Receta | null> {
  const db = await getDb();
  return db.getFirstAsync<Receta>('SELECT * FROM recetas WHERE id = ?', [id]);
}

export async function listarItemsDeReceta(recetaId: number): Promise<RecetaItemDetalle[]> {
  const db = await getDb();
  return db.getAllAsync<RecetaItemDetalle>(`${SELECT_ITEMS} WHERE i.receta_id = ? ORDER BY i.id`, [recetaId]);
}

export async function listarTodosLosItems(): Promise<RecetaItemDetalle[]> {
  const db = await getDb();
  return db.getAllAsync<RecetaItemDetalle>(`${SELECT_ITEMS} ORDER BY i.id`);
}

export interface LineaReceta {
  ingrediente_id: number;
  cantidad: number;
  unidad: UnidadMedida;
}

/** Crea (sin id) o actualiza la receta y reemplaza todas sus líneas, en una transacción. */
export async function guardarReceta(d: DatosReceta, lineas: LineaReceta[], id?: number): Promise<number> {
  const db = await getDb();
  let recetaId = id ?? 0;
  await db.withTransactionAsync(async () => {
    if (id === undefined) {
      const r = await db.runAsync(
        'INSERT INTO recetas (nombre, porciones, margen, precio_venta, notas, creado_en) VALUES (?, ?, ?, ?, ?, ?)',
        [d.nombre, d.porciones, d.margen, d.precio_venta, d.notas, new Date().toISOString()]
      );
      recetaId = r.lastInsertRowId;
    } else {
      await db.runAsync('UPDATE recetas SET nombre = ?, porciones = ?, margen = ?, precio_venta = ?, notas = ? WHERE id = ?', [
        d.nombre,
        d.porciones,
        d.margen,
        d.precio_venta,
        d.notas,
        id,
      ]);
      await db.runAsync('DELETE FROM receta_items WHERE receta_id = ?', [id]);
    }
    for (const l of lineas) {
      await db.runAsync('INSERT INTO receta_items (receta_id, ingrediente_id, cantidad, unidad) VALUES (?, ?, ?, ?)', [
        recetaId,
        l.ingrediente_id,
        l.cantidad,
        l.unidad,
      ]);
    }
  });
  return recetaId;
}

export async function eliminarReceta(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM recetas WHERE id = ?', [id]);
}
