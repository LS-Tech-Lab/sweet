import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from './Texto';
import { colores } from '../theme';
import { aFecha, combinar, etiquetaFecha } from '../utils/fechas';

interface Props {
  etiqueta?: string;
  fecha: string; // YYYY-MM-DD
  onChange: (fecha: string) => void;
}

export function SelectorFecha({ etiqueta = 'Fecha', fecha, onChange }: Props) {
  const [abierto, setAbierto] = useState(false);
  const valor = combinar(fecha, '12:00');

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>{etiqueta}</Text>
      {Platform.OS === 'ios' ? (
        <View style={{ alignItems: 'flex-start' }}>
          <DateTimePicker value={valor} mode="date" display="compact" locale="es-ES" onChange={(_, d) => d && onChange(aFecha(d))} />
        </View>
      ) : (
        <>
          <Pressable
            onPress={() => setAbierto(true)}
            style={{
              backgroundColor: colores.tarjeta,
              borderWidth: 1,
              borderColor: colores.borde,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 12,
            }}
          >
            <Text style={{ fontSize: 16, color: colores.texto }}>{etiquetaFecha(fecha)}</Text>
          </Pressable>
          {abierto && (
            <DateTimePicker
              value={valor}
              mode="date"
              onChange={(e, d) => {
                setAbierto(false);
                if (e.type === 'set' && d) onChange(aFecha(d));
              }}
            />
          )}
        </>
      )}
    </View>
  );
}
