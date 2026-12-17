// Lectura de la base ANTERIOR (expo-sqlite, ids numéricos) para pasarla una sola vez al formato nuevo.
// Nunca se modifica ni se borra el archivo original: queda como copia de seguridad en el teléfono.
import * as SQLite from 'expo-sqlite';
import { DatosLegado, DbLike, Fila, construirDatos } from '../services/respaldoNucleo';
import { MIGRACIONES } from './migrations';

export async function leerLegado(): Promise<DatosLegado | null> {
  const db = await SQLite.openDatabaseAsync('reposteria.db');
  try {
    const v = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    if (v === 0) return null; // no hay base anterior con datos
    await db.execAsync('PRAGMA foreign_keys = ON');
    for (const m of MIGRACIONES) {
      if (m.version <= v) continue;
      await db.withTransactionAsync(async () => {
        await db.execAsync(m.sql);
      });
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    }
    const like: DbLike = {
      getAllAsync: (sql, p = []) => db.getAllAsync(sql, p),
      runAsync: (sql, p = []) => db.runAsync(sql, p),
      withTransactionAsync: (fn) => db.withTransactionAsync(() => fn(like)),
    };
    const datos = await construirDatos(like);
    const fotos = await db.getAllAsync<Fila>('SELECT id, encargo_id, archivo, creado_en FROM fotos ORDER BY id').catch(() => []);
    const ajustes = await db.getAllAsync<Fila>('SELECT clave, valor FROM ajustes').catch(() => []);
    return { datos, fotos, ajustes };
  } finally {
    await db.closeAsync().catch(() => {});
  }
}
