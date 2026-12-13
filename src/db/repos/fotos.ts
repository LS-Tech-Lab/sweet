import { Foto } from '../../types';
import { getDb } from '../database';

export async function listarFotos(encargoId: number): Promise<Foto[]> {
  const db = await getDb();
  return db.getAllAsync<Foto>('SELECT * FROM fotos WHERE encargo_id = ? ORDER BY id', [encargoId]);
}

export async function insertarFoto(encargoId: number, archivo: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO fotos (encargo_id, archivo, creado_en) VALUES (?, ?, ?)', [encargoId, archivo, new Date().toISOString()]);
}

export async function eliminarFotoRegistro(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM fotos WHERE id = ?', [id]);
}
