import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import { format } from 'date-fns';
import { getDb } from '../db/database';
import { guardarAjuste } from '../db/repos/ajustes';
import { VERSION_ESQUEMA } from '../db/migrations';
import { limpiarTodasLasFotos } from './fotos';
import { sincronizarRecordatorios } from './recordatoriosEncargo';
import { inicializarRecordatorioRespaldo } from './respaldoRecordatorio';
import { APP_ID, DbLike, Respaldo, construirDatos, reemplazarDatos, resumenRespaldo, validarRespaldo } from './respaldoNucleo';
import { cargarTasa } from './tasa';

export { resumenRespaldo, validarRespaldo };

async function conexion(): Promise<DbLike> {
  const db = await getDb();
  return {
    getAllAsync: (sql, p = []) => db.getAllAsync(sql, p),
    runAsync: (sql, p = []) => db.runAsync(sql, p),
    withTransactionAsync: (fn) => db.withTransactionAsync(fn),
  };
}
export type { Respaldo };

/* ------------------------------ EXPORTAR ------------------------------ */
export async function construirRespaldo(): Promise<Respaldo> {
  const db = await conexion();
  return {
    app: APP_ID,
    schemaVersion: VERSION_ESQUEMA,
    exportadoEn: new Date().toISOString(),
    appVersion: Constants.expoConfig?.version,
    datos: await construirDatos(db),
  };
}

/** Genera el JSON y abre el menú de compartir (guardar en Drive, WhatsApp, correo, etc.). */
export async function exportarRespaldo(): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
  const respaldo = await construirRespaldo();
  const archivo = new File(Paths.cache, `respaldo-reposteria-${format(new Date(), 'yyyyMMdd-HHmm')}.json`);
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(JSON.stringify(respaldo, null, 2));
  await Sharing.shareAsync(archivo.uri, { mimeType: 'application/json', dialogTitle: 'Guardar respaldo', UTI: 'public.json' });
  await guardarAjuste('ultimo_respaldo', new Date().toISOString());
}

/* ------------------------------ IMPORTAR ------------------------------ */
/** Abre el selector de archivos, lee y valida. Devuelve null si el usuario cancela. */
export async function leerRespaldoDeArchivo(): Promise<Respaldo | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || r.assets.length === 0) return null;
  const texto = await new File(r.assets[0].uri).text();
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  return validarRespaldo(json);
}

/**
 * Reemplaza los datos por los del respaldo (en una transacción) y luego cancela las notificaciones viejas,
 * reprograma los recordatorios de los encargos activos y limpia lo que ya no corresponde (fotos).
 */
export async function aplicarRespaldo(r: Respaldo): Promise<void> {
  await reemplazarDatos(await conexion(), r);

  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  try {
    limpiarTodasLasFotos(); // los encargos se reemplazaron: las fotos viejas ya no corresponden
  } catch {}
  await cargarTasa().catch(() => {});
  await inicializarRecordatorioRespaldo().catch(() => {});
  for (const e of r.datos.encargos ?? []) {
    await sincronizarRecordatorios(e.id).catch(() => {});
  }
}
