import { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { colores, radio } from '../theme';

interface Props {
  titulo: string;
  detalle?: string;
  children: ReactNode;
}

export function Seccion({ titulo, detalle, children }: Props) {
  return (
    <View style={{ gap: 12, marginTop: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>{titulo}</Text>
        {!!detalle && (
          <View style={{ backgroundColor: colores.primarioSuave, borderRadius: radio.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ fontSize: 12, color: colores.primarioOscuro, fontWeight: '700' }}>{detalle}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}
