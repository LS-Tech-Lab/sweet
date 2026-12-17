import { Categoria, TipoCategoria } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarCategorias(tipo: TipoCategoria): Promise<Categoria[]> {
  const db = await getDb();
  return db.getAllAsync<Categoria>('SELECT * FROM categorias WHERE tipo = ? ORDER BY nombre COLLATE NOCASE', [tipo]);
}

/** Devuelve el id de la categoría (la crea si no existe; ignora mayúsculas). */
export async function buscarOCrearCategoria(tipo: TipoCategoria, nombre: string, entraCosteo = 1): Promise<string> {
  const db = await getDb();
  const limpio = nombre.trim();
  const f = await db.getFirstAsync<{ id: string }>('SELECT id FROM categorias WHERE tipo = ? AND lower(nombre) = lower(?)', [tipo, limpio]);
  if (f) return f.id;
  const id = uuid();
  await db.runAsync('INSERT INTO categorias (id, tipo, nombre, entra_costeo) VALUES (?, ?, ?, ?)', [id, tipo, limpio, entraCosteo]);
  return id;
}
