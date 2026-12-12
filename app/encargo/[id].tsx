import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { EstadoBadge } from '../../src/components/EstadoBadge';
import { Pantalla } from '../../src/components/Pantalla';
import { SelectorEstado } from '../../src/components/SelectorEstado';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { cambiarEstado, eliminarEncargo, obtenerEncargo } from '../../src/db/repos/encargos';
import { listarPagosDeEncargo } from '../../src/db/repos/pagos';
import { listarRecordatoriosDeEncargo } from '../../src/db/repos/recordatorios';
import { useCargar } from '../../src/hooks/useCargar';
import { cancelarRecordatorios, sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { colores } from '../../src/theme';
import { ESTADOS_FINALES, ETIQUETA_RECORDATORIO, EncargoDetalle, Estado, Pago, Recordatorio } from '../../src/types';
import { etiquetaFecha, etiquetaLarga } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';

const Fila = ({ k, v, color }: { k: string; v: string; color?: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    <Text style={{ color: colores.suave }}>{k}</Text>
    <Text style={{ color: color ?? colores.texto, fontWeight: '600' }}>{v}</Text>
  </View>
);

function estadoRecordatorio(r: Recordatorio): { texto: string; color: string } {
  if (r.activo) return { texto: 'Programado', color: colores.exito };
  if (parseISO(r.fecha_hora).getTime() <= Date.now()) return { texto: 'Ya pasó', color: colores.suave };
  return { texto: 'Inactivo', color: colores.suave };
}

export default function DetalleEncargo() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando, recargar } = useCargar<{ e: EncargoDetalle | null; pagos: Pago[]; recs: Recordatorio[] }>(
    async () => ({
      e: await obtenerEncargo(id),
      pagos: await listarPagosDeEncargo(id),
      recs: await listarRecordatoriosDeEncargo(id),
    }),
    { e: null, pagos: [], recs: [] },
    [id]
  );
  const { e, pagos, recs } = datos;

  if (cargando) return null;
  if (!e) return <Vacio texto="Encargo no encontrado" />;

  const cambiar = (estado: Estado) => {
    if (estado === e.estado) return;
    if (estado === 'entregado' && e.saldo > 0.004) {
      Alert.alert('Saldo pendiente', `Aún falta cobrar ${dinero(e.saldo)}. ¿Marcar como entregado de todos modos?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Marcar entregado', onPress: () => aplicarEstado(estado) },
      ]);
      return;
    }
    aplicarEstado(estado);
  };

  const aplicarEstado = async (estado: Estado) => {
    try {
      await cambiarEstado(id, estado);
      if (ESTADOS_FINALES.includes(estado)) {
        await cancelarRecordatorios(id);
      } else {
        const { avisos } = await sincronizarRecordatorios(id);
        if (avisos.length) Alert.alert('Aviso', avisos.join('\n'));
      }
      recargar();
    } catch (err) {
      Alert.alert('No se pudo cambiar el estado', err instanceof Error ? err.message : String(err));
    }
  };

  const eliminar = () =>
    Alert.alert('Eliminar encargo', 'Se borrarán también sus pagos y recordatorios.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelarRecordatorios(id);
            await eliminarEncargo(id);
            router.back();
          } catch (err) {
            Alert.alert('No se pudo eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  const saldo = Math.max(e.saldo, 0);

  return (
    <Pantalla>
      <Tarjeta>
        <EstadoBadge estado={e.estado} />
        <Text style={{ fontSize: 20, fontWeight: '700', color: colores.texto }}>{e.cliente_nombre}</Text>
        <Text style={{ color: colores.texto }}>{e.descripcion}</Text>
        <Text style={{ color: colores.suave }}>{etiquetaLarga(e.fecha_entrega, e.hora_entrega)}</Text>
        {!!e.notas && <Text style={{ color: colores.suave }}>{e.notas}</Text>}
      </Tarjeta>

      <Tarjeta>
        <Fila k="Precio total" v={dinero(e.precio_total)} />
        <Fila k="Pagado" v={dinero(e.pagado)} />
        <Fila k="Saldo" v={dinero(saldo)} color={saldo > 0 ? colores.peligro : colores.exito} />
      </Tarjeta>

      <Tarjeta>
        <Text style={{ fontWeight: '700', color: colores.texto }}>Pagos</Text>
        {pagos.length === 0 && <Text style={{ color: colores.suave }}>Sin pagos registrados.</Text>}
        {pagos.map((p) => (
          <Fila key={p.id} k={`${etiquetaFecha(p.fecha)} · ${p.tipo === 'abono' ? 'Abono' : 'Saldo'}`} v={dinero(p.monto)} />
        ))}
        {saldo > 0 && e.estado !== 'cancelado' && (
          <Boton
            titulo="Registrar pago"
            variante="secundario"
            onPress={() => router.push({ pathname: '/registro/pago', params: { encargoId: String(id) } })}
          />
        )}
      </Tarjeta>

      <Tarjeta>
        <Text style={{ fontWeight: '700', color: colores.texto }}>Recordatorios</Text>
        {recs.length === 0 && (
          <Text style={{ color: colores.suave }}>
            {ESTADOS_FINALES.includes(e.estado) ? 'No hay recordatorios activos.' : 'Sin recordatorios.'}
          </Text>
        )}
        {recs.map((r) => {
          const st = estadoRecordatorio(r);
          return (
            <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colores.texto }}>{ETIQUETA_RECORDATORIO[r.tipo]}</Text>
                <Text style={{ color: colores.suave, fontSize: 12 }}>
                  {format(parseISO(r.fecha_hora), "EEE d MMM, HH:mm", { locale: es })}
                </Text>
              </View>
              <Text style={{ color: st.color, fontSize: 12, fontWeight: '700' }}>{st.texto}</Text>
            </View>
          );
        })}
      </Tarjeta>

      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Cambiar estado</Text>
      <SelectorEstado valor={e.estado} onChange={cambiar} />

      <Boton titulo="Editar encargo" variante="secundario" onPress={() => router.push(`/encargo/editar/${id}`)} />
      <Boton titulo="Eliminar encargo" variante="peligro" onPress={eliminar} />
    </Pantalla>
  );
}
