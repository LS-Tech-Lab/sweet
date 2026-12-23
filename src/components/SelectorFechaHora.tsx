import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from './Texto';
import { colores } from '../theme';
import { aFecha, aHora, combinar, etiquetaFecha } from '../utils/fechas';

interface Props {
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm
  onChange: (fecha: string, hora: string) => void;
}

export function SelectorFechaHora({ fecha, hora, onChange }: Props) {
  const [modo, setModo] = useState<'date' | 'time' | null>(null);
  const valor = combinar(fecha, hora);

  const aplicar = (modoSel: 'date' | 'time', d: Date) => {
    const r = new Date(valor);
    if (modoSel === 'date') r.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
    else r.setHours(d.getHours(), d.getMinutes(), 0, 0);
    onChange(aFecha(r), aHora(r));
  };

  if (Platform.OS === 'ios') {
    return (
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <DateTimePicker value={valor} mode="date" display="compact" locale="es-ES" onChange={(_, d) => d && aplicar('date', d)} />
        <DateTimePicker value={valor} mode="time" display="compact" locale="es-ES" onChange={(_, d) => d && aplicar('time', d)} />
      </View>
    );
  }

  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Pressable onPress={() => setModo('date')} style={boton}>
        <Text style={{ color: colores.texto, fontSize: 16 }}>{etiquetaFecha(fecha)}</Text>
      </Pressable>
      <Pressable onPress={() => setModo('time')} style={boton}>
        <Text style={{ color: colores.texto, fontSize: 16 }}>{hora}</Text>
      </Pressable>
      {modo && (
        <DateTimePicker
          value={valor}
          mode={modo}
          is24Hour
          onChange={(e, d) => {
            const m = modo;
            setModo(null);
            if (e.type === 'set' && d) aplicar(m, d);
          }}
        />
      )}
    </View>
  );
}

const boton = {
  flex: 1,
  backgroundColor: colores.tarjeta,
  borderWidth: 1,
  borderColor: colores.borde,
  borderRadius: 14,
  paddingHorizontal: 12,
  paddingVertical: 12,
} as const;
