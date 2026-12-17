import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

// Ajustes propios de cada teléfono (no se sincronizan).
export async function obtenerAjuste(clave: string): Promise<string | null> {
  const db = await getDb();
  const f = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM ajustes WHERE clave = ?', [clave]);
  return f ? f.valor : null;
}

export async function guardarAjuste(clave: string, valor: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async (tx) => {
    const f = await tx.getFirstAsync<{ id: string }>('SELECT id FROM ajustes WHERE clave = ?', [clave]);
    if (f) await tx.runAsync('UPDATE ajustes SET valor = ? WHERE id = ?', [valor, f.id]);
    else await tx.runAsync('INSERT INTO ajustes (id, clave, valor) VALUES (?, ?, ?)', [uuid(), clave, valor]);
  });
}

export async function borrarAjuste(clave: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM ajustes WHERE clave = ?', [clave]);
}
