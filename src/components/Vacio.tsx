import { Text, View } from 'react-native';
import { colores } from '../theme';

export function Vacio({ texto }: { texto: string }) {
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <Text style={{ color: colores.suave, textAlign: 'center' }}>{texto}</Text>
    </View>
  );
}
