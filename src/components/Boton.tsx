import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colores } from '../theme';

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: 'primario' | 'secundario' | 'peligro';
  deshabilitado?: boolean;
  cargando?: boolean;
}

export function Boton({ titulo, onPress, variante = 'primario', deshabilitado, cargando }: Props) {
  const primario = variante === 'primario';
  const peligro = variante === 'peligro';
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado || cargando}
      style={({ pressed }) => [
        estilos.base,
        primario && { backgroundColor: colores.primario, borderColor: colores.primario },
        peligro && { borderColor: colores.peligro },
        (pressed || deshabilitado) && { opacity: 0.6 },
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={primario ? colores.primarioTexto : colores.primario} />
      ) : (
        <Text
          style={[
            estilos.texto,
            { color: primario ? colores.primarioTexto : peligro ? colores.peligro : colores.texto },
          ]}
        >
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colores.borde,
    backgroundColor: colores.tarjeta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  texto: { fontSize: 16, fontWeight: '600' },
});
