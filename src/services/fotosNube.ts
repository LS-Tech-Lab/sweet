import { Directory, File, Paths } from 'expo-file-system';
import { listarFotosPendientesDeSubir, marcarFotoSubida } from '../db/repos/fotos';
import { Foto } from '../types';
import { getSupabase, obtenerSesion } from './nube';

const BUCKET = 'fotos';
const carpeta = () => new Directory(Paths.document, 'fotos');
const archivoLocal = (archivo: string) => new File(Paths.document, 'fotos', archivo);

/** Sube a la nube las fotos tomadas en este teléfono que aún no están allá (se reintenta solo cuando hay internet). */
export async function subirFotosPendientes(): Promise<void> {
  const [sb, sesion] = await Promise.all([getSupabase(), obtenerSesion()]);
  if (!sb || !sesion) return;
  for (const foto of await listarFotosPendientesDeSubir()) {
    const f = archivoLocal(foto.archivo);
    if (!f.exists) continue; // la foto es de otro teléfono y aún no se descargó, o se perdió
    const bytes = await f.bytes();
    const { error } = await sb.storage.from(BUCKET).upload(`${sesion.user.id}/${foto.archivo}`, bytes, { contentType: 'image/jpeg', upsert: true });
    if (!error) await marcarFotoSubida(foto.id);
  }
}

/** Descarga las fotos que están en la nube pero no en este teléfono. Devuelve cuántas bajó. */
export async function descargarFotosFaltantes(fotos: Foto[]): Promise<number> {
  const faltan = fotos.filter((f) => f.subida === 1 && !archivoLocal(f.archivo).exists);
  if (faltan.length === 0) return 0;
  const [sb, sesion] = await Promise.all([getSupabase(), obtenerSesion()]);
  if (!sb || !sesion) return 0;
  if (!carpeta().exists) carpeta().create();
  let bajadas = 0;
  for (const f of faltan) {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(`${sesion.user.id}/${f.archivo}`, 120);
    if (error || !data?.signedUrl) continue;
    try {
      await File.downloadFileAsync(data.signedUrl, archivoLocal(f.archivo));
      bajadas++;
    } catch {
      // se reintenta la próxima vez
    }
  }
  return bajadas;
}

export async function borrarFotoDeLaNube(archivo: string): Promise<void> {
  const [sb, sesion] = await Promise.all([getSupabase(), obtenerSesion()]);
  if (!sb || !sesion) return;
  await sb.storage.from(BUCKET).remove([`${sesion.user.id}/${archivo}`]);
}
