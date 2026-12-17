import AsyncStorage from '@react-native-async-storage/async-storage';
import { AbstractPowerSyncDatabase, CrudEntry, PowerSyncBackendConnector, UpdateType } from '@powersync/react-native';
import { SupabaseClient } from '@supabase/supabase-js';

// Errores de Postgres que no se arreglan reintentando (datos inválidos, restricciones, permisos): se descartan para no bloquear la cola.
const CODIGOS_FATALES = [/^22\d{3}$/, /^23\d{3}$/, /^42501$/];
const CLAVE_DESCARTES = 'nube_descartes';

export interface Descarte {
  fecha: string;
  tabla: string;
  operacion: string;
  id: string;
  codigo: string;
  mensaje: string;
}

export async function leerDescartes(): Promise<Descarte[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(CLAVE_DESCARTES)) ?? '[]');
  } catch {
    return [];
  }
}
export const borrarDescartes = () => AsyncStorage.removeItem(CLAVE_DESCARTES);

async function registrarDescarte(op: CrudEntry, codigo: string, mensaje: string) {
  const lista = await leerDescartes();
  lista.unshift({ fecha: new Date().toISOString(), tabla: op.table, operacion: String(op.op), id: op.id, codigo, mensaje });
  await AsyncStorage.setItem(CLAVE_DESCARTES, JSON.stringify(lista.slice(0, 30)));
}

/** Une la base local (PowerSync) con Supabase: entrega credenciales y sube los cambios locales. */
export class ConectorSupabase implements PowerSyncBackendConnector {
  constructor(private supabase: SupabaseClient, private powersyncUrl: string) {}

  async fetchCredentials() {
    const { data, error } = await this.supabase.auth.getSession();
    if (error) throw error;
    const sesion = data.session;
    if (!sesion) return null; // sin cuenta iniciada no hay sincronización
    return {
      endpoint: this.powersyncUrl,
      token: sesion.access_token,
      expiresAt: sesion.expires_at ? new Date(sesion.expires_at * 1000) : undefined,
    };
  }

  async uploadData(database: AbstractPowerSyncDatabase): Promise<void> {
    const transaccion = await database.getNextCrudTransaction();
    if (!transaccion) return;
    let actual: CrudEntry | null = null;
    try {
      for (const op of transaccion.crud) {
        actual = op;
        const tabla = this.supabase.from(op.table);
        let resultado: { error: { code?: string; message: string } | null } | undefined;
        switch (op.op) {
          case UpdateType.PUT:
            resultado = await tabla.upsert({ ...op.opData, id: op.id });
            break;
          case UpdateType.PATCH:
            resultado = await tabla.update(op.opData ?? {}).eq('id', op.id);
            break;
          case UpdateType.DELETE:
            resultado = await tabla.delete().eq('id', op.id);
            break;
        }
        if (resultado?.error) throw resultado.error;
      }
      await transaccion.complete();
    } catch (ex: any) {
      const codigo = typeof ex?.code === 'string' ? ex.code : '';
      if (codigo && CODIGOS_FATALES.some((r) => r.test(codigo))) {
        // Se descarta ese cambio (queda registrado) para que no bloquee a los demás.
        if (actual) await registrarDescarte(actual, codigo, String(ex?.message ?? ''));
        await transaccion.complete();
      } else {
        throw ex; // sin internet u otro error temporal: PowerSync reintenta solo
      }
    }
  }
}
