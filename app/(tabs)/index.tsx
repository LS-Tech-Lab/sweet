import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { addDays } from 'date-fns';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { BotonFlotante } from '../../src/components/BotonFlotante';
import { Bs } from '../../src/components/Bs';
import { GrupoTitulo } from '../../src/components/GrupoTitulo';
import { Text } from '../../src/components/Texto';
import { TarjetaEncargo } from '../../src/components/TarjetaEncargo';
import { obtenerAjuste } from '../../src/db/repos/ajustes';
import { listarEncargos, listarEncargosAtrasados, listarEncargosEntre, listarSaldosPendientes } from '../../src/db/repos/encargos';
import { sumaPagos } from '../../src/db/repos/pagos';
import { listarRecordatoriosActivos } from '../../src/db/repos/recordatorios';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { ETIQUETA_RECORDATORIO } from '../../src/types';
import { aFecha, etiquetaFecha, hoyISO } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';

const Nada = ({ texto }: { texto: string }) => <Text style={{ color: colores.suave, paddingHorizontal: 20, paddingVertical: 8 }}>{texto}</Text>;

/** Fila sencilla: texto a la izquierda, dato a la derecha. */
function Fila({ izq, sub, der, colorDer, onPress }: { izq: string; sub?: string; der?: string; colorDer?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colores.borde, backgroundColor: pressed ? colores.fondoSuave : colores.fondo })}>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600', color: colores.texto }}>{izq}</Text>
        {!!sub && <Text style={{ fontSize: 12, color: colores.suave }}>{sub}</Text>}
      </View>
      {!!der && <Text style={{ fontSize: 15, fontWeight: '700', color: colorDer ?? colores.texto }}>{der}</Text>}
    </Pressable>
  );
}

export default function Hoy() {
  const router = useRouter();
  const { datos, cargando, error } = useCargar(
    async () => {
      const hoy = hoyISO();
      const manana = aFecha(addDays(new Date(), 1));
      const en7 = aFecha(addDays(new Date(), 7));
      const [atrasados, deHoy, proximos, recs, saldos, ultimo, todos, cobradoHoy] = await Promise.all([
        listarEncargosAtrasados(),
        listarEncargosEntre(hoy, hoy),
        listarEncargosEntre(manana, en7),
        listarRecordatoriosActivos(),
        listarSaldosPendientes(),
        obtenerAjuste('ultimo_respaldo'),
        listarEncargos('todos'),
        sumaPagos(hoy, hoy),
      ]);
      const ahora = Date.now();
      const recordatorios = recs.filter((r) => parseISO(r.fecha_hora).getTime() > ahora).slice(0, 6);
      const dias = ultimo ? Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000) : null;
      const avisoRespaldo = todos.length === 0 ? null : dias === null ? 'Aún no has guardado una copia de tus datos.' : dias >= 14 ? `Hace ${dias} días que no guardas una copia.` : null;
      return { atrasados, deHoy, proximos, recordatorios, saldos, avisoRespaldo, cobradoHoy };
    },
    { atrasados: [], deHoy: [], proximos: [], recordatorios: [], saldos: [], avisoRespaldo: null as string | null, cobradoHoy: 0 }
  );
  const { atrasados, deHoy, proximos, recordatorios, saldos, avisoRespaldo, cobradoHoy } = datos;
  const porCobrar = saldos.reduce((s, e) => s + e.saldo, 0);
  const fechaHoy = format(new Date(), "EEEE d 'de' MMMM", { locale: es });
  const abrir = (id: string) => router.push(`/encargo/${id}`);

  if (cargando) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
    <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: colores.suave, paddingHorizontal: 20, paddingBottom: 12 }}>
        {fechaHoy.charAt(0).toUpperCase() + fechaHoy.slice(1)}
      </Text>
      {!!error && <Text style={{ color: colores.peligro, paddingHorizontal: 20 }}>{error}</Text>}
      {!!avisoRespaldo && (
        <Pressable onPress={() => router.push('/ajustes')} style={{ backgroundColor: colores.primarioSuave, paddingVertical: 10, paddingHorizontal: 20, marginBottom: 12 }}>
          <Text style={{ color: colores.primarioOscuro, fontWeight: '600', fontSize: 14 }}>{avisoRespaldo} Toca para guardarlo.</Text>
        </Pressable>
      )}

      <View style={{ flexDirection: 'row', marginHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colores.borde }}>
        {[
          { v: String(deHoy.length), t: 'Entregas hoy', bs: null as number | null },
          { v: dinero(porCobrar), t: 'Por cobrar', bs: porCobrar },
          { v: dinero(cobradoHoy), t: 'Cobrado hoy', bs: null },
        ].map((c, i) => (
          <View key={c.t} style={{ flex: 1, paddingLeft: i === 0 ? 0 : 14, borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: colores.borde }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, fontWeight: '800', color: colores.texto }}>{c.v}</Text>
            <Text style={{ fontSize: 12, color: colores.suave }}>{c.t}</Text>
            {c.bs !== null && <Bs monto={c.bs} />}
          </View>
        ))}
      </View>

      {atrasados.length > 0 && (
        <>
          <GrupoTitulo titulo="Atrasados" cuenta={atrasados.length} color={colores.peligro} />
          {atrasados.map((e) => <TarjetaEncargo key={e.id} encargo={e} mostrarDia onPress={() => abrir(e.id)} />)}
        </>
      )}

      <GrupoTitulo titulo="Hoy" cuenta={deHoy.length} />
      {deHoy.length === 0 ? <Nada texto="No tienes entregas hoy." /> : deHoy.map((e) => <TarjetaEncargo key={e.id} encargo={e} onPress={() => abrir(e.id)} />)}

      <GrupoTitulo titulo="Próximos 7 días" cuenta={proximos.length} />
      {proximos.length === 0 ? <Nada texto="No hay entregas en los próximos 7 días." /> : proximos.map((e) => <TarjetaEncargo key={e.id} encargo={e} mostrarDia onPress={() => abrir(e.id)} />)}

      <GrupoTitulo titulo="Recordatorios" cuenta={recordatorios.length || undefined} />
      {recordatorios.length === 0 ? (
        <Nada texto="No hay recordatorios programados." />
      ) : (
        recordatorios.map((r) => (
          <Fila key={r.id} izq={ETIQUETA_RECORDATORIO[r.tipo]} sub={r.cliente_nombre} der={format(parseISO(r.fecha_hora), 'EEE d, HH:mm', { locale: es })} colorDer={colores.suave} onPress={() => abrir(r.encargo_id)} />
        ))
      )}

      <GrupoTitulo titulo="Saldos pendientes" cuenta={saldos.length || undefined} />
      {saldos.length === 0 ? (
        <Nada texto="No hay saldos pendientes." />
      ) : (
        saldos.map((e) => <Fila key={e.id} izq={e.cliente_nombre} sub={`Entrega ${etiquetaFecha(e.fecha_entrega)}`} der={dinero(e.saldo)} colorDer={colores.peligro} onPress={() => abrir(e.id)} />)
      )}
    </ScrollView>
    <BotonFlotante etiqueta="+ Nuevo encargo" onPress={() => router.push('/encargo/nuevo')} />
    </View>
  );
}
