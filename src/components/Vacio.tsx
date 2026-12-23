import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { colores } from '../theme';
import { Text } from './Texto';

interface Props {
  texto: string;
  icono?: keyof typeof Ionicons.glyphMap;
}

export function Vacio({ texto, icono = 'sparkles-outline' }: Props) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 12 }}>
      <Ionicons name={icono} size={30} color="#B9A9A1" />
      <Text style={{ color: colores.suave, textAlign: 'center', fontSize: 15 }}>{texto}</Text>
    </View>
  );
}
