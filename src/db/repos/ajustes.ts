import { getDb } from '../database';

export async function obtenerAjuste(clave: string): Promise<string | null> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM ajustes WHERE clave = ?', [clave]);
  return f ? f.valor : null;
}

export async function guardarAjuste(clave: string, valor: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor', [clave, valor]);
}

export async function borrarAjuste(clave: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM ajustes WHERE clave = ?', [clave]);
}
