import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { Boton } from '../src/components/Boton';
import { Pantalla } from '../src/components/Pantalla';
import { Tarjeta } from '../src/components/Tarjeta';
import { Text } from '../src/components/Texto';
import { Vacio } from '../src/components/Vacio';
import { eliminarCompra } from '../src/db/repos/compras';
import { eliminarGasto } from '../src/db/repos/gastos';
import { eliminarPago } from '../src/db/repos/pagos';
import { useCargar } from '../src/hooks/useCargar';
import { Movimiento, obtenerMovimiento } from '../src/services/balance';
import { sincronizarRecordatorios } from '../src/services/recordatoriosEncargo';
import { colores } from '../src/theme';
import { etiquetaFecha } from '../src/utils/fechas';
import { dinero } from '../src/utils/moneda';

const ETIQUETA = { pago: 'Pago', compra: 'Compra', gasto: 'Gasto' } as const;

export default function DetalleMovimiento() {
  const router = useRouter();
  const { tipo, id } = useLocalSearchParams<{ tipo: Movimiento['tipo']; id: string }>();
  const { datos: m, cargando } = useCargar<Movimiento | null>(() => obtenerMovimiento(tipo, id), null, [tipo, id]);

  if (cargando) return null;
  if (!m) return <Vacio texto="Movimiento no encontrado" />;

  const eliminar = () =>
    Alert.alert('¿Eliminar este movimiento?', `${ETIQUETA[m.tipo]} de ${dinero(m.monto)}. No se puede deshacer.`, [
      { text: 'No, volver', style: 'cancel' },
      {
        text: 'Sí, eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            if (m.tipo === 'pago') {
              await eliminarPago(m.id);
              if (m.encargo_id) await sincronizarRecordatorios(m.encargo_id).catch(() => {});
            } else if (m.tipo === 'compra') await eliminarCompra(m.id);
            else await eliminarGasto(m.id);
            router.back();
          } catch (e) {
            Alert.alert('No se pudo eliminar', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  return (
    <Pantalla>
      <Tarjeta>
        <Text style={{ color: colores.suave }}>{ETIQUETA[m.tipo]}, {etiquetaFecha(m.fecha)}</Text>
        <Text style={{ fontSize: 28, fontWeight: '800', color: colores.texto }}>{dinero(m.monto)}</Text>
        <Text style={{ color: colores.texto }}>{m.descripcion}</Text>
      </Tarjeta>
      {!!m.encargo_id && <Boton titulo="Ver encargo" variante="secundario" onPress={() => router.push(`/encargo/${m.encargo_id}`)} />}
      <Boton titulo="Eliminar movimiento" variante="peligro" onPress={eliminar} />
    </Pantalla>
  );
}
