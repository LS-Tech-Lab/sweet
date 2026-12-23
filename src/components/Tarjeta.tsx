import { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colores, radio } from '../theme';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Recuadro con línea fina (sin sombra). */
export function Tarjeta({ children, onPress, style }: Props) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [estilos.base, pressed && { backgroundColor: colores.fondoSuave }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[estilos.base, style]}>{children}</View>;
}

const estilos = StyleSheet.create({
  base: { backgroundColor: colores.tarjeta, borderRadius: radio.l, borderWidth: 1, borderColor: colores.borde, padding: 14, gap: 6 },
});
