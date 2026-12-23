import { ReactNode } from 'react';
import { View } from 'react-native';
import { colores } from '../theme';
import { Text } from './Texto';

interface Props {
  titulo: string;
  cuenta?: number | string;
  color?: string;
  derecha?: ReactNode;
}

/** Título de grupo para listas (Hoy, Atrasados, Dom 20 dic…). */
export function GrupoTitulo({ titulo, cuenta, color = colores.suave, derecha }: Props) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 }}>
      <Text style={{ fontSize: 14, fontWeight: '700', color }}>{titulo}</Text>
      {derecha ?? (cuenta !== undefined && <Text style={{ fontSize: 14, fontWeight: '600', color: colores.suave }}>{cuenta}</Text>)}
    </View>
  );
}
