import { Ionicons } from '@expo/vector-icons';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../src/components/Texto';
import { Bs } from '../src/components/Bs';
import { Pantalla } from '../src/components/Pantalla';
import { Seccion } from '../src/components/Seccion';
import { Tarjeta } from '../src/components/Tarjeta';
import { useCargar } from '../src/hooks/useCargar';
import { ResumenMes, obtenerResumen } from '../src/services/resumen';
import { colores, radio } from '../src/theme';
import { aFecha } from '../src/utils/fechas';
import { dinero } from '../src/utils/moneda';

const vacio: ResumenMes = {
  balance: { ingresos: 0, compras: 0, gastos: 0, neto: 0 },
  pedidos: 0, entregados: 0, facturado: 0, ticket: 0, topClientes: [], topProductos: [],
};

const Barra = ({ etiqueta, valor, max, color }: { etiqueta: string; valor: number; max: number; color: string }) => (
  <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: colores.suave }}>{etiqueta}</Text>
      <Text style={{ color: colores.texto, fontWeight: '700' }}>{dinero(valor)}</Text>
    </View>
    <View style={{ height: 8, borderRadius: radio.pill, backgroundColor: colores.borde }}>
      <View style={{ height: 8, borderRadius: radio.pill, backgroundColor: color, width: `${max > 0 ? Math.max((valor / max) * 100, valor > 0 ? 3 : 0) : 0}%` }} />
    </View>
  </View>
);

export default function Resumen() {
  const [mes, setMes] = useState(startOfMonth(new Date()));
  const desde = aFecha(startOfMonth(mes));
  const hasta = aFecha(endOfMonth(mes));
  const { datos, cargando } = useCargar(() => obtenerResumen(desde, hasta), vacio, [desde]);
  const titulo = format(mes, 'MMMM yyyy', { locale: es });
  const b = datos.balance;
  const max = Math.max(b.ingresos, b.compras, b.gastos);

  return (
    <Pantalla>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setMes(addMonths(mes, -1))} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colores.marron} />
        </Pressable>
        <Text style={{ fontSize: 20, fontWeight: '800', color: colores.texto }}>{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</Text>
        <Pressable onPress={() => setMes(addMonths(mes, 1))} hitSlop={12}>
          <Ionicons name="chevron-forward" size={24} color={colores.marron} />
        </Pressable>
      </View>

      {!cargando && (
        <>
          <Tarjeta>
            <Text style={{ color: colores.suave, fontWeight: '600' }}>Balance del mes</Text>
            <Text style={{ fontSize: 32, fontWeight: '800', color: b.neto < 0 ? colores.peligro : colores.marron }}>{dinero(b.neto)}</Text>
            <Bs monto={b.neto} />
            <View style={{ gap: 12, marginTop: 8 }}>
              <Barra etiqueta="Ingresos" valor={b.ingresos} max={max} color={colores.exito} />
              <Barra etiqueta="Compras" valor={b.compras} max={max} color={colores.primario} />
              <Barra etiqueta="Gastos" valor={b.gastos} max={max} color={colores.marron} />
            </View>
          </Tarjeta>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Tarjeta style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Pedidos</Text>
              <Text style={{ fontSize: 28, fontWeight: '800', color: colores.primario }}>{datos.pedidos}</Text>
              <Text style={{ fontSize: 12, color: colores.suave }}>{datos.entregados} entregados</Text>
            </Tarjeta>
            <Tarjeta style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Ticket promedio</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, fontWeight: '800', color: colores.marron }}>{dinero(datos.ticket)}</Text>
              <Text style={{ fontSize: 12, color: colores.suave }}>Facturado {dinero(datos.facturado)}</Text>
            </Tarjeta>
          </View>

          <Seccion titulo="Mejores clientes">
            {datos.topClientes.length === 0 && <Text style={{ color: colores.suave }}>Sin pedidos este mes.</Text>}
            {datos.topClientes.length > 0 && (
              <Tarjeta style={{ gap: 12 }}>
                {datos.topClientes.map((c, i) => (
                  <View key={c.nombre + i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colores.texto, flex: 1 }} numberOfLines={1}>
                      {i + 1}. {c.nombre} <Text style={{ color: colores.suave, fontSize: 12 }}>· {c.pedidos} {c.pedidos === 1 ? 'pedido' : 'pedidos'}</Text>
                    </Text>
                    <Text style={{ fontWeight: '700', color: colores.marron }}>{dinero(c.total)}</Text>
                  </View>
                ))}
              </Tarjeta>
            )}
          </Seccion>

          <Seccion titulo="Lo más vendido" detalle="del catálogo">
            {datos.topProductos.length === 0 && (
              <Text style={{ color: colores.suave }}>Aparece cuando armas encargos con "+ Agregar del catálogo".</Text>
            )}
            {datos.topProductos.length > 0 && (
              <Tarjeta style={{ gap: 12 }}>
                {datos.topProductos.map((p, i) => (
                  <View key={p.nombre + i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colores.texto, flex: 1 }} numberOfLines={1}>{i + 1}. {p.nombre}</Text>
                    <Text style={{ fontWeight: '700', color: colores.primarioOscuro }}>{p.cantidad}</Text>
                  </View>
                ))}
              </Tarjeta>
            )}
          </Seccion>
        </>
      )}
    </Pantalla>
  );
}
