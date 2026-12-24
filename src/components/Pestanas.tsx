import { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { colores } from '../theme';
import { Text } from './Texto';

interface Props {
  items: { valor: string; etiqueta: string }[];
  valor: string;
  onChange: (v: string) => void;
  derecha?: ReactNode;
}

/** Pestañas con subrayado (filtros de una lista). */
export function Pestanas({ items, valor, onChange, derecha }: Props) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colores.borde }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 1 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {items.map((i) => {
          const activo = i.valor === valor;
          return (
            <Pressable key={i.valor} onPress={() => onChange(i.valor)} style={{ paddingTop: 16, paddingBottom: 13, borderBottomWidth: 3, borderBottomColor: activo ? colores.primario : 'transparent' }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: activo ? colores.texto : colores.suave }}>{i.etiqueta}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {derecha}
    </View>
  );
}
