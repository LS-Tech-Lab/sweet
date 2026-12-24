import { Pressable } from 'react-native';
import { colores, radio } from '../theme';
import { Text } from './Texto';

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
        paddingHorizontal: 14,
        paddingVertical: 8,
        minHeight: 48,
        justifyContent: 'center',
        borderRadius: radio.pill,
        borderWidth: 1.5,
        borderColor: activo ? colores.primario : colores.bordeFuerte,
        backgroundColor: activo ? colores.primarioSuave : colores.fondo,
      }}
    >
      <Text style={{ color: activo ? colores.primarioOscuro : colores.texto, fontSize: 14, fontWeight: '600' }}>{etiqueta}</Text>
    </Pressable>
  );
}
