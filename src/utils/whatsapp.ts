import { Alert, Linking } from 'react-native';
import { CODIGO_PAIS } from '../config/negocio';

/** Devuelve el número en formato internacional sin "+" (ej. 584122027979), o null si no parece válido. */
export function normalizarTelefono(tel: string): string | null {
  let d = tel.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith(CODIGO_PAIS) && d.length >= CODIGO_PAIS.length + 10) return d;
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) return CODIGO_PAIS + d;
  return d.length >= 11 ? d : null;
}

export async function abrirWhatsApp(telefono: string | null, mensaje = ''): Promise<void> {
  const num = telefono ? normalizarTelefono(telefono) : null;
  if (!num) {
    Alert.alert('Sin teléfono válido', 'Agrega el teléfono del cliente (ej. 0412-1234567) para usar WhatsApp.');
    return;
  }
  const url = `https://wa.me/${num}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('No se pudo abrir WhatsApp', 'Verifica que esté instalado.');
  }
}
