import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Bs } from '../../src/components/Bs';
import { EstadoBadge } from '../../src/components/EstadoBadge';
import { Pantalla } from '../../src/components/Pantalla';
import { SeccionFotos } from '../../src/components/SeccionFotos';
import { SelectorEstado } from '../../src/components/SelectorEstado';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { cambiarEstado, eliminarEncargo, obtenerEncargo } from '../../src/db/repos/encargos';
import { listarFotos } from '../../src/db/repos/fotos';
import { listarPagosDeEncargo } from '../../src/db/repos/pagos';
import { listarRecordatoriosDeEncargo } from '../../src/db/repos/recordatorios';
import { useCargar } from '../../src/hooks/useCargar';
import { compartirComprobante } from '../../src/services/comprobante';
import { borrarFotosDeEncargo } from '../../src/services/fotos';
import { cancelarRecordatorios, sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { colorBarra, colores } from '../../src/theme';
import { ESTADOS_FINALES, ETIQUETA_RECORDATORIO, EncargoDetalle, Estado, Foto, Pago, Recordatorio } from '../../src/types';
import { etiquetaFecha, etiquetaLarga } from '../../src/utils/fechas';
import { mensajeConfirmacion, mensajeListo, mensajeSaldo } from '../../src/utils/mensajes';
import { dinero } from '../../src/utils/moneda';
import { abrirWhatsApp } from '../../src/utils/whatsapp';

const Fila = ({ k, v, color, bs }: { k: string; v: string; color?: string; bs?: number }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
    <Text style={{ color: colores.suave }}>{k}</Text>
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={{ color: color ?? colores.texto, fontWeight: '600' }}>{v}</Text>
      {bs !== undefined && <Bs monto={bs} />}
    </View>
  </View>
);

function estadoRecordatorio(r: Recordatorio): { texto: string; color: string } {
  if (r.activo) return { texto: 'Programado', color: colores.exito };
  if (parseISO(r.fecha_hora).getTime() <= Date.now()) return { texto: 'Ya pasó', color: colores.suave };
  return { texto: 'Inactivo', color: colores.suave };
}

export default function DetalleEncargo() {
  const router = useRouter();
  const id = useLocalSearchParams<{ id: string }>().id;
  const { datos, cargando, recargar } = useCargar<{ e: EncargoDetalle | null; pagos: Pago[]; recs: Recordatorio[]; fotos: Foto[] }>(
    async () => ({
      e: await obtenerEncargo(id),
      pagos: await listarPagosDeEncargo(id),
      recs: await listarRecordatoriosDeEncargo(id),
      fotos: await listarFotos(id),
    }),
    { e: null, pagos: [], recs: [], fotos: [] },
    [id]
  );
  const { e, pagos, recs, fotos } = datos;
  const [generando, setGenerando] = useState(false);
  const [verOpciones, setVerOpciones] = useState(false);
  const [verMensajes, setVerMensajes] = useState(false);

  if (cargando) return null;
  if (!e) return <Vacio texto="Encargo no encontrado" />;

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
      if (estado === 'entregado') Alert.alert('Encargo entregado', saldo > 0.004 ? `Falta cobrar ${dinero(saldo)}.` : 'Está pagado por completo.');
    } catch (err) {
      Alert.alert('No se pudo cambiar el estado', err instanceof Error ? err.message : String(err));
    }
  };

  const cambiar = (estado: Estado) => {
    if (estado === e.estado) return;
    if (estado === 'cancelado') {
      Alert.alert('¿Cancelar este encargo?', 'Se apagan sus recordatorios.', [
        { text: 'No, volver', style: 'cancel' },
        { text: 'Sí, cancelarlo', style: 'destructive', onPress: () => aplicarEstado(estado) },
      ]);
      return;
    }
    if (estado === 'entregado' && e.saldo > 0.004) {
      Alert.alert('Saldo pendiente', `Aún falta cobrar ${dinero(e.saldo)}. ¿Marcar como entregado de todos modos?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Marcar entregado', onPress: () => aplicarEstado(estado) },
      ]);
      return;
    }
    aplicarEstado(estado);
  };

  const eliminar = () =>
    Alert.alert('Eliminar encargo', 'Se borrarán también sus pagos, fotos y recordatorios.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelarRecordatorios(id);
            await borrarFotosDeEncargo(id);
            await eliminarEncargo(id);
            router.back();
          } catch (err) {
            Alert.alert('No se pudo eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  const saldo = Math.max(e.saldo, 0);

  // Lista propia: las ventanas de aviso de Android solo admiten 3 botones.
  const mensajes = [
    { titulo: 'Confirmar pedido', texto: () => mensajeConfirmacion(e) },
    { titulo: 'Avisar que está listo', texto: () => mensajeListo(e) },
    ...(saldo > 0.004 ? [{ titulo: 'Recordar saldo', texto: () => mensajeSaldo(e) }] : []),
  ];

  const siguiente: { titulo: string; estado: Estado } | null =
    e.estado === 'pendiente'
      ? { titulo: 'Empezar a preparar', estado: 'en_preparacion' }
      : e.estado === 'en_preparacion'
        ? { titulo: 'Marcar como listo', estado: 'listo' }
        : e.estado === 'listo'
          ? { titulo: 'Marcar como entregado', estado: 'entregado' }
          : null;

  const comprobante = async () => {
    setGenerando(true);
    try {
      await compartirComprobante(id);
    } catch (err) {
      Alert.alert('No se pudo generar el comprobante', err instanceof Error ? err.message : String(err));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Pantalla>
      <Tarjeta style={{ borderLeftWidth: 4, borderLeftColor: colorBarra[e.estado] }}>
        <EstadoBadge estado={e.estado} />
        <Text style={{ fontSize: 20, fontWeight: '700', color: colores.texto }}>{e.cliente_nombre}</Text>
        <Text style={{ color: colores.texto }}>{e.descripcion}</Text>
        <Text style={{ color: colores.suave }}>{etiquetaLarga(e.fecha_entrega, e.hora_entrega)}</Text>
        {!!e.notas && <Text style={{ color: colores.suave }}>{e.notas}</Text>}
      </Tarjeta>

      <Tarjeta>
        <Fila k="Precio total" v={dinero(e.precio_total)} bs={e.precio_total} />
        <Fila k="Pagado" v={dinero(e.pagado)} />
        <Fila k="Saldo" v={dinero(saldo)} color={saldo > 0 ? colores.peligro : colores.exito} bs={saldo} />
      </Tarjeta>

      {siguiente && <Boton titulo={siguiente.titulo} onPress={() => cambiar(siguiente.estado)} />}
      {saldo > 0.004 && e.estado !== 'cancelado' && (
        <Boton
          titulo="Cobrar saldo"
          variante={siguiente ? 'secundario' : 'primario'}
          onPress={() => router.push({ pathname: '/registro/pago', params: { encargoId: String(id) } })}
        />
      )}
      <Boton titulo="Enviar por WhatsApp" variante="secundario" onPress={() => setVerMensajes((v) => !v)} />
      {verMensajes && (
        <Tarjeta>
          {mensajes.map((m) => (
            <Boton key={m.titulo} titulo={m.titulo} variante="secundario" onPress={() => { setVerMensajes(false); abrirWhatsApp(e.cliente_telefono, m.texto()); }} />
          ))}
        </Tarjeta>
      )}

      <SeccionFotos encargoId={id} fotos={fotos} onCambio={recargar} />

      <Tarjeta>
        <Text style={{ fontWeight: '700', color: colores.texto }}>Pagos</Text>
        {pagos.length === 0 && <Text style={{ color: colores.suave }}>Sin pagos registrados.</Text>}
        {pagos.map((p) => (
          <Fila key={p.id} k={`${etiquetaFecha(p.fecha)} · ${p.tipo === 'abono' ? 'Abono' : 'Saldo'}`} v={dinero(p.monto)} />
        ))}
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
                  {format(parseISO(r.fecha_hora), 'EEE d MMM, HH:mm', { locale: es })}
                </Text>
              </View>
              <Text style={{ color: st.color, fontSize: 12, fontWeight: '700' }}>{st.texto}</Text>
            </View>
          );
        })}
      </Tarjeta>

      <Boton titulo={verOpciones ? 'Ocultar opciones' : 'Más opciones'} variante="secundario" onPress={() => setVerOpciones((v) => !v)} />
      {verOpciones && (
        <>
          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Cambiar estado</Text>
          <SelectorEstado valor={e.estado} onChange={cambiar} />
          <Boton titulo="Compartir comprobante (PDF)" variante="secundario" onPress={comprobante} cargando={generando} />
          <Boton titulo="Duplicar encargo" variante="secundario" onPress={() => router.push({ pathname: '/encargo/nuevo', params: { duplicarDe: String(id) } })} />
          <Boton titulo="Editar encargo" variante="secundario" onPress={() => router.push(`/encargo/editar/${id}`)} />
          <Boton titulo="Eliminar encargo" variante="peligro" onPress={eliminar} />
        </>
      )}
    </Pantalla>
  );
}
