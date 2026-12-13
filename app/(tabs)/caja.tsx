import { endOfMonth, startOfMonth } from 'date-fns';
import { useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { Pantalla } from '../../src/components/Pantalla';
import { Seccion } from '../../src/components/Seccion';
import { Tarjeta } from '../../src/components/Tarjeta';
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

const Linea = ({ k, v, color, fuerte }: { k: string; v: string; color?: string; fuerte?: boolean }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    <Text style={{ color: fuerte ? colores.texto : colores.suave, fontWeight: fuerte ? '700' : '400' }}>{k}</Text>
    <Text style={{ color: color ?? colores.texto, fontWeight: fuerte ? '700' : '600' }}>{v}</Text>
  </View>
);

function TarjetaBalance({ titulo, b }: { titulo: string; b: Balance }) {
  return (
    <Tarjeta style={{ gap: 6 }}>
      <Text style={{ fontWeight: '700', color: colores.texto, fontSize: 15 }}>{titulo}</Text>
      <Linea k="Ingresos" v={dinero(b.ingresos)} color={colores.exito} />
      <Linea k="Compras" v={`-${dinero(b.compras)}`} />
      <Linea k="Gastos" v={`-${dinero(b.gastos)}`} />
      <View style={{ height: 1, backgroundColor: colores.borde, marginVertical: 2 }} />
      <Linea k="Balance" v={dinero(b.neto)} color={b.neto < 0 ? colores.peligro : colores.texto} fuerte />
    </Tarjeta>
  );
}

export default function Caja() {
  const router = useRouter();
  const { datos, cargando, error, recargar } = useCargar(
    async () => {
      const hoy = hoyISO();
      const desde = aFecha(startOfMonth(new Date()));
      const hasta = aFecha(endOfMonth(new Date()));
      const [dia, mes, movimientos] = await Promise.all([
        obtenerBalance(hoy, hoy),
        obtenerBalance(desde, hasta),
        listarMovimientos(desde, hasta),
      ]);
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
    <Pantalla>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Boton compacto titulo="+ Pago" onPress={() => router.push('/registro/pago')} />
        </View>
        <View style={{ flex: 1 }}>
          <Boton compacto titulo="+ Compra" variante="secundario" onPress={() => router.push('/registro/compra')} />
        </View>
        <View style={{ flex: 1 }}>
          <Boton compacto titulo="+ Gasto" variante="secundario" onPress={() => router.push('/registro/gasto')} />
        </View>
      </View>
      {!!error && <Text style={{ color: colores.peligro }}>{error}</Text>}

      <TarjetaBalance titulo="Hoy" b={dia} />
      <TarjetaBalance titulo="Este mes" b={mes} />

      <Boton titulo="Ver resumen mensual" variante="secundario" onPress={() => router.push('/resumen')} />

      <Seccion titulo="Movimientos del mes" detalle="Toca uno para eliminarlo">
        {movimientos.length === 0 && <Text style={{ color: colores.suave }}>Aún no hay movimientos este mes.</Text>}
        {movimientos.length > 0 && (
          <Tarjeta style={{ gap: 14 }}>
            {movimientos.map((m) => {
              const ingreso = m.tipo === 'pago';
              return (
                <Text key={`${m.tipo}-${m.id}`} onPress={() => eliminar(m)} style={{ color: colores.texto }}>
                  <Text style={{ fontWeight: '700', color: ingreso ? colores.exito : colores.peligro }}>
                    {ingreso ? '+' : '-'}
                    {dinero(m.monto)}
                  </Text>
                  {'  '}
                  {m.descripcion}
                  <Text style={{ color: colores.suave, fontSize: 12 }}>
                    {'  '}
                    {ETIQUETA[m.tipo]} · {etiquetaFecha(m.fecha)}
                  </Text>
                </Text>
              );
            })}
          </Tarjeta>
        )}
      </Seccion>
    </Pantalla>
  );
}
