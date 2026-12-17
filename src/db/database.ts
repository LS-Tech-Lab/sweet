import { PowerSyncDatabase } from '@powersync/react-native';
import { DbLike, prepararMigracion, reemplazarDatosEn } from '../services/respaldoNucleo';
import { uuid } from '../utils/uuid';
import { leerLegado } from './legacy';
import { AppSchema } from './schema';

/** Operaciones de lectura/escritura. Dentro de una transacción hay que usar SIEMPRE el `tx` que se recibe. */
export interface DbOps {
  getAllAsync<T = any>(sql: string, params?: any[]): Promise<T[]>;
  getFirstAsync<T = any>(sql: string, params?: any[]): Promise<T | null>;
  runAsync(sql: string, params?: any[]): Promise<void>;
}
/** Adapta las operaciones de la base al formato del respaldo (una transacción abierta se reutiliza tal cual). */
export function comoLike(o: DbOps): DbLike {
  return { getAllAsync: o.getAllAsync, runAsync: o.runAsync, withTransactionAsync: async (fn) => fn(comoLike(o)) };
}

export interface Db extends DbOps {
  withTransactionAsync<T>(fn: (tx: DbOps) => Promise<T>): Promise<T>;
}

let ps: PowerSyncDatabase | null = null;
/** Base local sincronizable (SQLite). Es la misma conexión que usa la sincronización con la nube. */
export function getPowerSync(): PowerSyncDatabase {
  if (!ps) ps = new PowerSyncDatabase({ schema: AppSchema, database: { dbFilename: 'sweet-milas.db' } });
  return ps;
}

function envolver(p: PowerSyncDatabase): Db {
  return {
    getAllAsync: (sql, params = []) => p.getAll(sql, params) as Promise<any[]>,
    getFirstAsync: async (sql, params = []) => ((await p.getOptional(sql, params)) as any) ?? null,
    runAsync: async (sql, params = []) => {
      await p.execute(sql, params);
    },
    withTransactionAsync: (fn) =>
      p.writeTransaction((tx) =>
        fn({
          getAllAsync: (sql, params = []) => tx.getAll(sql, params) as Promise<any[]>,
          getFirstAsync: async (sql, params = []) => ((await tx.getOptional(sql, params)) as any) ?? null,
          runAsync: async (sql, params = []) => {
            await tx.execute(sql, params);
          },
        })
      ),
  };
}

let promesa: Promise<Db> | null = null;
let migroAhora = false;
/** true si en este arranque se pasaron los datos de la base anterior (hay que reprogramar notificaciones). */
export const huboMigracion = () => migroAhora;

/** Abre la base (una sola vez) y, si existe la base anterior, migra sus datos a UUID. */
export function getDb(): Promise<Db> {
  if (!promesa) {
    promesa = iniciar().catch((e) => {
      promesa = null;
      throw e;
    });
  }
  return promesa;
}

async function iniciar(): Promise<Db> {
  const p = getPowerSync();
  await p.init();
  const db = envolver(p);
  migroAhora = await migrarDesdeLegado(db);
  return db;
}

/** Cambios en la base (propios o recibidos de la nube): para refrescar pantallas. */
export function suscribirCambios(cb: () => void): () => void {
  return getPowerSync().onChange({ onChange: () => cb() }, { throttleMs: 400 });
}

async function migrarDesdeLegado(db: Db): Promise<boolean> {
  const hecho = await db.getFirstAsync("SELECT id FROM ajustes WHERE clave = 'legado_migrado'");
  if (hecho) return false;

  const marcar = (tx: DbOps) => tx.runAsync("INSERT INTO ajustes (id, clave, valor) VALUES (?, 'legado_migrado', ?)", [uuid(), new Date().toISOString()]);
  const legado = await leerLegado(); // si falla, se lanza el error: la base anterior sigue intacta
  if (!legado) {
    await marcar(db);
    return false;
  }

  const { respaldo, fotos, ajustes } = prepararMigracion(legado);

  await db.withTransactionAsync(async (tx) => {
    await reemplazarDatosEn(comoLike(tx), respaldo);
    await tx.runAsync('DELETE FROM fotos');
    for (const f of fotos) await tx.runAsync('INSERT INTO fotos (id, encargo_id, archivo, creado_en, subida) VALUES (?, ?, ?, ?, ?)', [f.id, f.encargo_id, f.archivo, f.creado_en, 0]);
    await tx.runAsync('DELETE FROM ajustes');
    for (const a of ajustes) await tx.runAsync('INSERT INTO ajustes (id, clave, valor) VALUES (?, ?, ?)', [uuid(), a.clave, a.valor]);
    await marcar(tx);
  });
  return true;
}
