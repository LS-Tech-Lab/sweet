import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { colores, radio } from '../theme';
import { EncargoDetalle } from '../types';
import { etiquetaCorta } from '../utils/fechas';
import { dinero } from '../utils/moneda';
import { EstadoBadge } from './EstadoBadge';
import { Tarjeta } from './Tarjeta';

interface Props {
  encargo: EncargoDetalle;
  onPress: () => void;
  mostrarCliente?: boolean;
}

export function TarjetaEncargo({ encargo: e, onPress, mostrarCliente = true }: Props) {
  const saldo = Math.max(e.saldo, 0);
  const pagado = saldo <= 0.004;
  return (
    <Tarjeta onPress={onPress} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Ionicons name="time-outline" size={15} color={colores.suave} />
          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>{etiquetaCorta(e.fecha_entrega, e.hora_entrega)}</Text>
        </View>
        <EstadoBadge estado={e.estado} />
      </View>
      <View style={{ gap: 2 }}>
        {mostrarCliente && <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>{e.cliente_nombre}</Text>}
        <Text numberOfLines={2} style={{ color: colores.suave, fontSize: 15 }}>
          {e.descripcion}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ backgroundColor: pagado ? colores.exitoSuave : colores.peligroSuave, borderRadius: radio.pill, paddingHorizontal: 11, paddingVertical: 4 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: pagado ? colores.exito : colores.peligro }}>
            {pagado ? 'Pagado' : `Saldo ${dinero(saldo)}`}
          </Text>
        </View>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colores.marron }}>{dinero(e.precio_total)}</Text>
      </View>
    </Tarjeta>
  );
}
