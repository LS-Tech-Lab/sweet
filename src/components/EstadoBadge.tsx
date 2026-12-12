import { Text, View } from 'react-native';
import { colorEstado } from '../theme';
import { Estado, etiquetaEstado } from '../types';

export function EstadoBadge({ estado }: { estado: Estado }) {
  const c = colorEstado[estado];
  return (
    <View style={{ backgroundColor: c.fondo, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: c.texto, fontSize: 12, fontWeight: '700' }}>{etiquetaEstado(estado)}</Text>
    </View>
  );
}
