import { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colores } from '../theme';

/** Deja libre la zona de los botones de Android en las pantallas que no tienen la barra de pestañas. */
export function MargenInferior({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ flex: 1, paddingBottom: bottom, backgroundColor: colores.fondo }}>{children}</View>;
}
