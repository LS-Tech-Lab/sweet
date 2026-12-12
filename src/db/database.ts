import * as SQLite from 'expo-sqlite';
import { MIGRACIONES } from './migrations';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Devuelve la conexión única a la base (la abre y migra la primera vez). */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = abrir().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function abrir() {
  const db = await SQLite.openDatabaseAsync('reposteria.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrar(db);
  return db;
}

async function migrar(db: SQLite.SQLiteDatabase) {
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let actual = fila?.user_version ?? 0;
  for (const m of MIGRACIONES) {
    if (m.version <= actual) continue;
    await db.withTransactionAsync(async () => {
      await db.execAsync(m.sql);
    });
    await db.execAsync(`PRAGMA user_version = ${m.version}`);
    actual = m.version;
  }
}
