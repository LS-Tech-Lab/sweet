import { Text, View } from 'react-native';
import { colorEstado, radio } from '../theme';
import { Estado, etiquetaEstado } from '../types';

export function EstadoBadge({ estado }: { estado: Estado }) {
  const c = colorEstado[estado];
  return (
    <View style={{ backgroundColor: c.fondo, borderRadius: radio.pill, paddingHorizontal: 11, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color: c.texto, fontSize: 12, fontWeight: '700' }}>{etiquetaEstado(estado)}</Text>
    </View>
  );
}
