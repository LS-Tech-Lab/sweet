import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session, SupabaseClient, createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { CONFIG_POR_DEFECTO, ConfigNube } from '../config/nube';
import { getPowerSync } from '../db/database';
import { ConectorSupabase } from './conectorPowerSync';
import { subirFotosPendientes } from './fotosNube';
import { reconciliarRecordatorios } from './recordatoriosEncargo';

const CLAVE_CONFIG = 'nube_config';

export const configCompleta = (c: ConfigNube) => !!(c.supabaseUrl.trim() && c.supabaseAnonKey.trim() && c.powersyncUrl.trim());

export async function cargarConfig(): Promise<ConfigNube> {
  try {
    const guardada = JSON.parse((await AsyncStorage.getItem(CLAVE_CONFIG)) ?? '{}');
    return { ...CONFIG_POR_DEFECTO, ...guardada };
  } catch {
    return CONFIG_POR_DEFECTO;
  }
}

export async function guardarConfig(c: ConfigNube): Promise<void> {
  const limpia: ConfigNube = { supabaseUrl: c.supabaseUrl.trim().replace(/\/+$/, ''), supabaseAnonKey: c.supabaseAnonKey.trim(), powersyncUrl: c.powersyncUrl.trim().replace(/\/+$/, '') };
  await AsyncStorage.setItem(CLAVE_CONFIG, JSON.stringify(limpia));
  cliente = null; // se vuelve a crear con la configuración nueva
}

/* ------------------------------ Supabase ------------------------------ */
let cliente: { firma: string; sb: SupabaseClient } | null = null;

/** Cliente de Supabase (null si aún no hay configuración). */
export async function getSupabase(): Promise<SupabaseClient | null> {
  const c = await cargarConfig();
  if (!configCompleta(c)) return null;
  const firma = `${c.supabaseUrl}|${c.supabaseAnonKey}`;
  if (!cliente || cliente.firma !== firma) {
    cliente = {
      firma,
      sb: createClient(c.supabaseUrl, c.supabaseAnonKey, {
        auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      }),
    };
  }
  return cliente.sb;
}

export async function obtenerSesion(): Promise<Session | null> {
  const sb = await getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

function mensajeAuth(e: { message?: string } | null): string {
  const m = (e?.message ?? '').toLowerCase();
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ese correo ya tiene cuenta. Usa "Iniciar sesión".';
  if (m.includes('password') && m.includes('6')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('email not confirmed')) return 'Falta confirmar el correo: abre el enlace que te llegó y vuelve a intentar.';
  if (m.includes('network') || m.includes('fetch')) return 'Sin conexión a internet.';
  return e?.message ?? 'No se pudo completar la operación.';
}

export async function iniciarSesion(email: string, password: string): Promise<void> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Primero guarda la configuración de la nube.');
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(mensajeAuth(error));
  await conectarSync();
}

/** Crea la cuenta (solo la primera vez, en el primer dispositivo). */
export async function crearCuenta(email: string, password: string): Promise<{ requiereConfirmacion: boolean }> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Primero guarda la configuración de la nube.');
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(mensajeAuth(error));
  if (!data.session) return { requiereConfirmacion: true };
  await conectarSync();
  return { requiereConfirmacion: false };
}

/** Cierra la sesión y detiene la sincronización. Los datos locales NO se borran. */
export async function cerrarSesion(): Promise<void> {
  await getPowerSync().disconnect();
  const sb = await getSupabase();
  await sb?.auth.signOut();
}

/* ----------------------------- sincronización ----------------------------- */
/** Conecta con PowerSync si hay configuración y sesión. Si no, la app sigue funcionando solo en local. */
export async function conectarSync(): Promise<boolean> {
  const c = await cargarConfig();
  const sb = await getSupabase();
  if (!sb || !configCompleta(c)) return false;
  const { data } = await sb.auth.getSession();
  if (!data.session) return false;
  await getPowerSync().connect(new ConectorSupabase(sb, c.powersyncUrl));
  return true;
}

let iniciada = false;
/** Se llama una vez al abrir la app: conecta, y al recibir datos nuevos pone al día recordatorios y fotos. */
export async function iniciarNube(): Promise<void> {
  if (iniciada) return;
  iniciada = true;
  const ps = getPowerSync();
  let ultimaSync: number | undefined;
  ps.registerListener({
    statusChanged: (estado) => {
      const t = estado.lastSyncedAt?.getTime();
      if (t !== undefined && t !== ultimaSync) {
        ultimaSync = t;
        reconciliarRecordatorios().catch(() => {});
        subirFotosPendientes().catch(() => {});
      }
    },
  });
  AppState.addEventListener('change', async (s) => {
    const sb = await getSupabase();
    if (!sb) return;
    if (s === 'active') {
      sb.auth.startAutoRefresh();
      conectarSync().catch(() => {});
    } else {
      sb.auth.stopAutoRefresh();
    }
  });
  await conectarSync().catch(() => {});
}
