import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { colores, radio } from '../theme';
import { Text } from './Texto';

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  deshabilitado?: boolean;
  cargando?: boolean;
  compacto?: boolean;
}

/** Primario = relleno rosa (la acción principal). Secundario = contorno neutro. Peligro = contorno rojo. */
export function Boton({ titulo, onPress, variante = 'primario', deshabilitado, cargando, compacto }: Props) {
  const primario = variante === 'primario';
  const peligro = variante === 'peligro';
  const color = primario ? colores.primarioTexto : peligro ? colores.peligro : colores.texto;
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        estilos.base,
        {
          backgroundColor: primario ? colores.primario : colores.fondo,
          borderColor: primario ? colores.primario : peligro ? '#E3B5B5' : colores.bordeFuerte,
          minHeight: compacto ? 42 : 48,
          paddingHorizontal: compacto ? 10 : 16,
        },
        pressed && { opacity: 0.75 },
        deshabilitado && { opacity: 0.45 },
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color, fontSize: compacto ? 14 : 15, fontWeight: '700' }}>
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: { borderRadius: radio.m, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
