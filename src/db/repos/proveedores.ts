import { Proveedor } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarProveedores(): Promise<Proveedor[]> {
  const db = await getDb();
  return db.getAllAsync<Proveedor>('SELECT * FROM proveedores ORDER BY nombre COLLATE NOCASE');
}

/** Devuelve el id del proveedor (lo crea si no existe; ignora mayúsculas). */
export async function buscarOCrearProveedor(nombre: string): Promise<string> {
  const db = await getDb();
  const limpio = nombre.trim();
  const f = await db.getFirstAsync<{ id: string }>('SELECT id FROM proveedores WHERE lower(nombre) = lower(?)', [limpio]);
  if (f) return f.id;
  const id = uuid();
  await db.runAsync('INSERT INTO proveedores (id, nombre, creado_en) VALUES (?, ?, ?)', [id, limpio, new Date().toISOString()]);
  return id;
}
