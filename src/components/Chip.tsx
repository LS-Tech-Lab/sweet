import { Pressable, Text } from 'react-native';
import { colores, radio } from '../theme';

interface Props {
  etiqueta: string;
  activo: boolean;
  onPress: () => void;
}

export function Chip({ etiqueta, activo, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: radio.pill,
        borderWidth: 1,
        borderColor: activo ? colores.primario : colores.borde,
        backgroundColor: activo ? colores.primario : colores.tarjeta,
      }}
    >
      <Text style={{ color: activo ? colores.primarioTexto : colores.texto, fontSize: 14, fontWeight: '600' }}>{etiqueta}</Text>
    </Pressable>
  );
}
