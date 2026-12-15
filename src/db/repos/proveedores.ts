import { Proveedor } from '../../types';
import { getDb } from '../database';

export async function listarProveedores(): Promise<Proveedor[]> {
  const db = await getDb();
  return db.getAllAsync<Proveedor>('SELECT * FROM proveedores ORDER BY nombre COLLATE NOCASE');
}

/** Devuelve el id del proveedor (lo crea si no existe; ignora mayúsculas). */
export async function buscarOCrearProveedor(nombre: string): Promise<number> {
  const db = await getDb();
  const limpio = nombre.trim();
  const f = await db.getFirstAsync<{ id: number }>('SELECT id FROM proveedores WHERE nombre = ? COLLATE NOCASE', [limpio]);
  if (f) return f.id;
  const r = await db.runAsync('INSERT INTO proveedores (nombre, creado_en) VALUES (?, ?)', [limpio, new Date().toISOString()]);
  return r.lastInsertRowId;
}
