import { Categoria, TipoCategoria } from '../../types';
import { getDb } from '../database';

export async function listarCategorias(tipo: TipoCategoria): Promise<Categoria[]> {
  const db = await getDb();
  return db.getAllAsync<Categoria>('SELECT * FROM categorias WHERE tipo = ? ORDER BY nombre COLLATE NOCASE', [tipo]);
}

/** Devuelve el id de la categoría (la crea si no existe; ignora mayúsculas). */
export async function buscarOCrearCategoria(tipo: TipoCategoria, nombre: string, entraCosteo = 1): Promise<number> {
  const db = await getDb();
  const limpio = nombre.trim();
  const f = await db.getFirstAsync<{ id: number }>('SELECT id FROM categorias WHERE tipo = ? AND nombre = ? COLLATE NOCASE', [tipo, limpio]);
  if (f) return f.id;
  const r = await db.runAsync('INSERT INTO categorias (tipo, nombre, entra_costeo) VALUES (?, ?, ?)', [tipo, limpio, entraCosteo]);
  return r.lastInsertRowId;
}
