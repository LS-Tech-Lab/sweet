import { Pressable, Text, View } from 'react-native';
import { colores } from '../theme';
import { ESTADOS, Estado } from '../types';

interface Props {
  valor: Estado;
  onChange: (e: Estado) => void;
}

export function SelectorEstado({ valor, onChange }: Props) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {ESTADOS.map((e) => {
        const activo = e.valor === valor;
        return (
          <Pressable
            key={e.valor}
            onPress={() => onChange(e.valor)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: activo ? colores.primario : colores.borde,
              backgroundColor: activo ? colores.primario : colores.tarjeta,
            }}
          >
            <Text style={{ color: activo ? colores.primarioTexto : colores.texto, fontSize: 14, fontWeight: '600' }}>
              {e.etiqueta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
