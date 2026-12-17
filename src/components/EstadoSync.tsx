import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { useEstadoSync } from '../hooks/useEstadoSync';
import { colores } from '../theme';

/** Ícono de nube para el encabezado: muestra si la sincronización está al día, trabajando, con error o apagada. */
export function EstadoSync() {
  const router = useRouter();
  const s = useEstadoSync();
  let icono: keyof typeof Ionicons.glyphMap = 'cloud-offline-outline';
  let color = '#B8A89E';
  if (s.error) {
    icono = 'alert-circle-outline';
    color = colores.peligro;
  } else if (s.subiendo || s.bajando || s.conectando) {
    icono = 'sync-outline';
    color = colores.primario;
  } else if (s.conectado) {
    icono = 'cloud-done-outline';
    color = colores.exito;
  }
  return (
    <Pressable onPress={() => router.push('/sync')} hitSlop={12} style={{ paddingHorizontal: 16 }}>
      <Ionicons name={icono} size={24} color={color} />
    </Pressable>
  );
}
