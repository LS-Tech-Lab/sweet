import { ReactNode } from 'react';
import { View } from 'react-native';
import { colores } from '../theme';
import { Text } from './Texto';

interface Props {
  titulo: string;
  detalle?: string;
  children: ReactNode;
}

export function Seccion({ titulo, detalle, children }: Props) {
  return (
    <View style={{ gap: 10, marginTop: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto }}>{titulo}</Text>
        {!!detalle && <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>{detalle}</Text>}
      </View>
      {children}
    </View>
  );
}
