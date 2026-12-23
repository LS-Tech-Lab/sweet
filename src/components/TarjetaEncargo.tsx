import { Pressable, View } from 'react-native';
import { colorBarra, colores } from '../theme';
import { ESTADOS_FINALES, EncargoDetalle, etiquetaEstado } from '../types';
import { etiquetaDiaCorta, hoyISO } from '../utils/fechas';
import { dinero } from '../utils/moneda';
import { Text } from './Texto';

interface Props {
  encargo: EncargoDetalle;
  onPress: () => void;
  mostrarCliente?: boolean;
  /** Muestra el día bajo la hora (útil cuando la lista no está agrupada por día). */
  mostrarDia?: boolean;
}

/** Fila de agenda: hora grande a la izquierda, cliente y pedido al centro, monto y saldo a la derecha. */
export function TarjetaEncargo({ encargo: e, onPress, mostrarCliente = true, mostrarDia = false }: Props) {
  const atrasado = !ESTADOS_FINALES.includes(e.estado) && e.fecha_entrega < hoyISO();
  const color = atrasado ? colores.peligro : colorBarra[e.estado];
  const pagado = e.saldo <= 0.004;
  const pedido = e.descripcion.split('\n').filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 12,
        paddingLeft: 24,
        paddingRight: 20,
        borderBottomWidth: 1,
        borderBottomColor: colores.borde,
        backgroundColor: pressed ? colores.fondoSuave : colores.fondo,
      })}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: color }} />
      <View style={{ width: 50 }}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colores.texto }}>{e.hora_entrega}</Text>
        {mostrarDia && <Text style={{ fontSize: 12, color: colores.suave }}>{etiquetaDiaCorta(e.fecha_entrega)}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>
          {mostrarCliente ? e.cliente_nombre : pedido}
        </Text>
        {mostrarCliente && (
          <Text numberOfLines={1} style={{ fontSize: 14, color: colores.suave }}>
            {pedido}
          </Text>
        )}
        <Text style={{ fontSize: 12, fontWeight: '700', color }}>{atrasado ? 'Atrasado' : etiquetaEstado(e.estado)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: colores.texto }}>{dinero(e.precio_total)}</Text>
        <Text style={{ fontSize: 12, fontWeight: '600', color: pagado ? colores.exito : colores.peligro }}>{pagado ? 'Pagado' : `Saldo ${dinero(e.saldo)}`}</Text>
      </View>
    </Pressable>
  );
}
