import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colores, radio } from '../theme';

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  deshabilitado?: boolean;
  cargando?: boolean;
  compacto?: boolean;
}

export function Boton({ titulo, onPress, variante = 'primario', deshabilitado, cargando, compacto }: Props) {
  const primario = variante === 'primario';
  const peligro = variante === 'peligro';
  const fondo = primario ? colores.primario : peligro ? colores.peligroSuave : colores.primarioSuave;
  const color = primario ? colores.primarioTexto : peligro ? colores.peligro : colores.primarioOscuro;
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        estilos.base,
        { backgroundColor: fondo, minHeight: compacto ? 46 : 52, paddingHorizontal: compacto ? 8 : 18 },
        (pressed || deshabilitado) && { opacity: 0.65 },
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={[estilos.texto, { color, fontSize: compacto ? 15 : 16 }]}>
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: { borderRadius: radio.m, alignItems: 'center', justifyContent: 'center' },
  texto: { fontWeight: '700' },
});
