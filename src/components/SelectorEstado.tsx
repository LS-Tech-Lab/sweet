import { View } from 'react-native';
import { ESTADOS, Estado } from '../types';
import { Chip } from './Chip';

interface Props {
  valor: Estado;
  onChange: (e: Estado) => void;
}

export function SelectorEstado({ valor, onChange }: Props) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {ESTADOS.map((e) => (
        <Chip key={e.valor} etiqueta={e.etiqueta} activo={e.valor === valor} onPress={() => onChange(e.valor)} />
      ))}
    </View>
  );
}
