import { Text, View } from 'react-native';
import { colores } from '../theme';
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
  return (
    <Tarjeta onPress={onPress}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>{etiquetaCorta(e.fecha_entrega, e.hora_entrega)}</Text>
        <EstadoBadge estado={e.estado} />
      </View>
      {mostrarCliente && <Text style={{ fontSize: 17, fontWeight: '700', color: colores.texto }}>{e.cliente_nombre}</Text>}
      <Text numberOfLines={2} style={{ color: colores.texto }}>
        {e.descripcion}
      </Text>
      <Text style={{ fontSize: 13, color: saldo > 0 ? colores.peligro : colores.exito, fontWeight: '600' }}>
        {saldo > 0 ? `Saldo ${dinero(saldo)} de ${dinero(e.precio_total)}` : `Pagado ${dinero(e.precio_total)}`}
      </Text>
    </Tarjeta>
  );
}
