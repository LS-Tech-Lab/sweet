import { endOfMonth, startOfMonth } from 'date-fns';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { GrupoTitulo } from '../../src/components/GrupoTitulo';
import { Text } from '../../src/components/Texto';
import { eliminarCompra } from '../../src/db/repos/compras';
import { eliminarGasto } from '../../src/db/repos/gastos';
import { eliminarPago } from '../../src/db/repos/pagos';
import { useCargar } from '../../src/hooks/useCargar';
import { Balance, Movimiento, listarMovimientos, obtenerBalance } from '../../src/services/balance';
import { sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { colores } from '../../src/theme';
import { aFecha, etiquetaFecha, hoyISO } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';

const vacio: Balance = { ingresos: 0, compras: 0, gastos: 0, neto: 0 };
const ETIQUETA = { pago: 'Pago', compra: 'Compra', gasto: 'Gasto' } as const;

function Dato({ k, v, color, fuerte }: { k: string; v: string; color?: string; fuerte?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: fuerte ? 12 : 9, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
      <Text style={{ fontSize: fuerte ? 16 : 15, fontWeight: fuerte ? '700' : '500', color: fuerte ? colores.texto : colores.suave }}>{k}</Text>
      <Text style={{ fontSize: fuerte ? 22 : 16, fontWeight: fuerte ? '800' : '600', color: color ?? colores.texto }}>{v}</Text>
    </View>
  );
}

function Bloque({ titulo, b }: { titulo: string; b: Balance }) {
  return (
    <>
      <GrupoTitulo titulo={titulo} />
      <Dato k="Ingresos" v={dinero(b.ingresos)} color={colores.exito} />
      <Dato k="Compras" v={`-${dinero(b.compras)}`} />
      <Dato k="Gastos" v={`-${dinero(b.gastos)}`} />
      <Dato k="Balance" v={dinero(b.neto)} color={b.neto < 0 ? colores.peligro : colores.texto} fuerte />
    </>
  );
}

export default function Caja() {
  const router = useRouter();
  const { datos, cargando, error, recargar } = useCargar(
    async () => {
      const hoy = hoyISO();
      const desde = aFecha(startOfMonth(new Date()));
      const hasta = aFecha(endOfMonth(new Date()));
      const [dia, mes, movimientos] = await Promise.all([obtenerBalance(hoy, hoy), obtenerBalance(desde, hasta), listarMovimientos(desde, hasta)]);
      return { dia, mes, movimientos };
    },
    { dia: vacio, mes: vacio, movimientos: [] as Movimiento[] }
  );

  const eliminar = (m: Movimiento) =>
    Alert.alert('Eliminar movimiento', `${ETIQUETA[m.tipo]} de ${dinero(m.monto)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            if (m.tipo === 'pago') {
              await eliminarPago(m.id);
              if (m.encargo_id) await sincronizarRecordatorios(m.encargo_id).catch(() => {});
            } else if (m.tipo === 'compra') await eliminarCompra(m.id);
            else await eliminarGasto(m.id);
            recargar();
          } catch (e) {
            Alert.alert('No se pudo eliminar', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  if (cargando) return null;
  const { dia, mes, movimientos } = datos;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 4 }}>
        <View style={{ flex: 1 }}><Boton compacto titulo="+ Pago" onPress={() => router.push('/registro/pago')} /></View>
        <View style={{ flex: 1 }}><Boton compacto variante="secundario" titulo="+ Compra" onPress={() => router.push('/registro/compra')} /></View>
        <View style={{ flex: 1 }}><Boton compacto variante="secundario" titulo="+ Gasto" onPress={() => router.push('/registro/gasto')} /></View>
      </View>
      {!!error && <Text style={{ color: colores.peligro, paddingHorizontal: 20 }}>{error}</Text>}

      <Bloque titulo="Hoy" b={dia} />
      <Bloque titulo="Este mes" b={mes} />
      <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
        <Boton titulo="Ver resumen mensual" variante="secundario" onPress={() => router.push('/resumen')} />
      </View>

      <GrupoTitulo titulo="Movimientos del mes" derecha={<Text style={{ fontSize: 12, color: colores.suave }}>Toca uno para eliminarlo</Text>} />
      {movimientos.length === 0 && <Text style={{ color: colores.suave, paddingHorizontal: 20, paddingVertical: 8 }}>Aún no hay movimientos este mes.</Text>}
      {movimientos.map((m) => {
        const ingreso = m.tipo === 'pago';
        return (
          <Pressable
            key={`${m.tipo}-${m.id}`}
            onPress={() => eliminar(m)}
            style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colores.borde, backgroundColor: pressed ? colores.fondoSuave : colores.fondo })}
          >
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600', color: colores.texto }}>{m.descripcion.split('\n').join(', ')}</Text>
              <Text style={{ fontSize: 12, color: colores.suave }}>{ETIQUETA[m.tipo]}, {etiquetaFecha(m.fecha)}</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: ingreso ? colores.exito : colores.texto }}>
              {ingreso ? '+' : '-'}
              {dinero(m.monto)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
