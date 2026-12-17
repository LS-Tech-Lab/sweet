import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { eliminarFotoRegistro, insertarFoto, listarFotos } from '../db/repos/fotos';
import { Foto } from '../types';
import { borrarFotoDeLaNube, subirFotosPendientes } from './fotosNube';

const carpeta = () => new Directory(Paths.document, 'fotos');

export const uriFoto = (archivo: string) => new File(Paths.document, 'fotos', archivo).uri;

/** Toma o elige una foto y la guarda en la carpeta privada de la app. Devuelve false si se canceló. */
export async function agregarFoto(encargoId: string, origen: 'camara' | 'galeria'): Promise<boolean> {
  if (origen === 'camara') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Permiso de cámara denegado. Actívalo en los ajustes del teléfono.');
  }
  const r =
    origen === 'camara'
      ? await ImagePicker.launchCameraAsync({ quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
  if (r.canceled || !r.assets?.length) return false;

  const dir = carpeta();
  if (!dir.exists) dir.create();
  const nombre = `e${encargoId}-${Date.now()}.jpg`;
  new File(r.assets[0].uri).copy(new File(dir, nombre));
  await insertarFoto(encargoId, nombre);
  subirFotosPendientes().catch(() => {}); // si no hay internet o cuenta, queda pendiente
  return true;
}

export async function eliminarFoto(foto: Foto): Promise<void> {
  const f = new File(Paths.document, 'fotos', foto.archivo);
  if (f.exists) f.delete();
  await eliminarFotoRegistro(foto.id);
  if (foto.subida === 1) borrarFotoDeLaNube(foto.archivo).catch(() => {});
}

/** Borra los archivos de las fotos de un encargo (llamar antes de eliminar el encargo). */
export async function borrarFotosDeEncargo(encargoId: string): Promise<void> {
  for (const foto of await listarFotos(encargoId)) {
    const f = new File(Paths.document, 'fotos', foto.archivo);
    if (f.exists) f.delete();
  }
}

/** Borra toda la carpeta de fotos (tras importar un respaldo, que reemplaza todos los encargos). */
export function limpiarTodasLasFotos(): void {
  const dir = carpeta();
  if (dir.exists) dir.delete();
}
