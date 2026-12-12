import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { colores } from '../theme';

interface Props {
  texto: string;
  icono?: keyof typeof Ionicons.glyphMap;
}

export function Vacio({ texto, icono = 'sparkles-outline' }: Props) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 14 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colores.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icono} size={28} color={colores.primario} />
      </View>
      <Text style={{ color: colores.suave, textAlign: 'center', fontSize: 15 }}>{texto}</Text>
    </View>
  );
}
