import { Foto } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarFotos(encargoId: string): Promise<Foto[]> {
  const db = await getDb();
  return db.getAllAsync<Foto>('SELECT * FROM fotos WHERE encargo_id = ? ORDER BY creado_en, id', [encargoId]);
}

export async function insertarFoto(encargoId: string, archivo: string): Promise<string> {
  const db = await getDb();
  const id = uuid();
  await db.runAsync('INSERT INTO fotos (id, encargo_id, archivo, creado_en, subida) VALUES (?, ?, ?, ?, 0)', [id, encargoId, archivo, new Date().toISOString()]);
  return id;
}

export async function eliminarFotoRegistro(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM fotos WHERE id = ?', [id]);
}

/** Marca que el archivo ya está en la nube (otros dispositivos pueden descargarlo). */
export async function marcarFotoSubida(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE fotos SET subida = 1 WHERE id = ?', [id]);
}

export async function listarFotosPendientesDeSubir(): Promise<Foto[]> {
  const db = await getDb();
  return db.getAllAsync<Foto>('SELECT * FROM fotos WHERE subida = 0 OR subida IS NULL');
}
