import { addDays, format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { Bs } from '../../src/components/Bs';
import { Pantalla } from '../../src/components/Pantalla';
import { Seccion } from '../../src/components/Seccion';
import { Tarjeta } from '../../src/components/Tarjeta';
import { TarjetaEncargo } from '../../src/components/TarjetaEncargo';
import { obtenerAjuste } from '../../src/db/repos/ajustes';
import { listarEncargos, listarEncargosAtrasados, listarEncargosEntre, listarSaldosPendientes } from '../../src/db/repos/encargos';
import { listarRecordatoriosActivos } from '../../src/db/repos/recordatorios';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { ETIQUETA_RECORDATORIO } from '../../src/types';
import { aFecha, etiquetaFecha, hoyISO } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';

const Nada = ({ texto }: { texto: string }) => <Text style={{ color: colores.suave }}>{texto}</Text>;

export default function Hoy() {
  const router = useRouter();
  const { datos, cargando, error } = useCargar(
    async () => {
      const hoy = hoyISO();
      const manana = aFecha(addDays(new Date(), 1));
      const en7 = aFecha(addDays(new Date(), 7));
      const [atrasados, deHoy, proximos, recs, saldos, ultimo, todos] = await Promise.all([
        listarEncargosAtrasados(),
        listarEncargosEntre(hoy, hoy),
        listarEncargosEntre(manana, en7),
        listarRecordatoriosActivos(),
        listarSaldosPendientes(),
        obtenerAjuste('ultimo_respaldo'),
        listarEncargos('todos'),
      ]);
      const ahora = Date.now();
      const recordatorios = recs.filter((r) => parseISO(r.fecha_hora).getTime() > ahora).slice(0, 8);
      const dias = ultimo ? Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000) : null;
      const avisoRespaldo = todos.length === 0 ? null : dias === null ? 'Aún no has exportado un respaldo de tus datos.' : dias >= 14 ? `Hace ${dias} días que no exportas un respaldo.` : null;
      return { atrasados, deHoy, proximos, recordatorios, saldos, avisoRespaldo };
    },
    { atrasados: [], deHoy: [], proximos: [], recordatorios: [], saldos: [], avisoRespaldo: null as string | null }
  );
  const { atrasados, deHoy, proximos, recordatorios, saldos, avisoRespaldo } = datos;
  const porCobrar = saldos.reduce((s, e) => s + e.saldo, 0);
  const fechaHoy = format(new Date(), "EEEE d 'de' MMMM", { locale: es });

  if (cargando) return null;

  return (
    <Pantalla>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colores.suave }}>
        {fechaHoy.charAt(0).toUpperCase() + fechaHoy.slice(1)}
      </Text>
      {!!avisoRespaldo && (
        <Tarjeta onPress={() => router.push('/ajustes')} style={{ backgroundColor: colores.primarioSuave, borderColor: colores.primarioSuave, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ flex: 1, color: colores.primarioOscuro, fontWeight: '600' }}>{avisoRespaldo} Toca para exportarlo.</Text>
        </Tarjeta>
      )}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tarjeta style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Entregas hoy</Text>
          <Text style={{ fontSize: 30, fontWeight: '800', color: colores.primario }}>{deHoy.length}</Text>
        </Tarjeta>
        <Tarjeta style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Por cobrar</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 30, fontWeight: '800', color: colores.marron }}>
            {dinero(porCobrar)}
          </Text>
          <Bs monto={porCobrar} />
        </Tarjeta>
      </View>
      {!!error && <Text style={{ color: colores.peligro }}>{error}</Text>}

      {atrasados.length > 0 && (
        <Seccion titulo="Atrasados" detalle={String(atrasados.length)}>
          {atrasados.map((e) => (
            <TarjetaEncargo key={e.id} encargo={e} onPress={() => router.push(`/encargo/${e.id}`)} />
          ))}
        </Seccion>
      )}

      <Seccion titulo="Entregas de hoy" detalle={deHoy.length ? String(deHoy.length) : undefined}>
        {deHoy.length === 0 && <Nada texto="No tienes entregas hoy." />}
        {deHoy.map((e) => (
          <TarjetaEncargo key={e.id} encargo={e} onPress={() => router.push(`/encargo/${e.id}`)} />
        ))}
      </Seccion>

      <Seccion titulo="Próximos 7 días" detalle={proximos.length ? String(proximos.length) : undefined}>
        {proximos.length === 0 && <Nada texto="No hay entregas en los próximos 7 días." />}
        {proximos.map((e) => (
          <TarjetaEncargo key={e.id} encargo={e} onPress={() => router.push(`/encargo/${e.id}`)} />
        ))}
      </Seccion>

      <Seccion titulo="Recordatorios activos">
        {recordatorios.length === 0 && <Nada texto="No hay recordatorios programados." />}
        {recordatorios.length > 0 && (
          <Tarjeta style={{ gap: 12 }}>
            {recordatorios.map((r) => (
              <View key={r.id}>
                <Text
                  onPress={() => router.push(`/encargo/${r.encargo_id}`)}
                  style={{ color: colores.texto, fontWeight: '600' }}
                >
                  {ETIQUETA_RECORDATORIO[r.tipo]} · {r.cliente_nombre}
                </Text>
                <Text style={{ color: colores.suave, fontSize: 12 }}>
                  {format(parseISO(r.fecha_hora), 'EEE d MMM, HH:mm', { locale: es })}
                </Text>
              </View>
            ))}
          </Tarjeta>
        )}
      </Seccion>

      <Seccion titulo="Saldos pendientes" detalle={saldos.length ? `Por cobrar ${dinero(porCobrar)}` : undefined}>
        {saldos.length === 0 && <Nada texto="No hay saldos pendientes." />}
        {saldos.length > 0 && (
          <Tarjeta style={{ gap: 12 }}>
            {saldos.map((e) => (
              <View
                key={e.id}
                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <Text
                  onPress={() => router.push(`/encargo/${e.id}`)}
                  style={{ flex: 1, color: colores.texto }}
                  numberOfLines={1}
                >
                  {e.cliente_nombre}
                  <Text style={{ color: colores.suave, fontSize: 12 }}> · {etiquetaFecha(e.fecha_entrega)}</Text>
                </Text>
                <Text style={{ color: colores.peligro, fontWeight: '700' }}>{dinero(e.saldo)}</Text>
              </View>
            ))}
          </Tarjeta>
        )}
      </Seccion>
    </Pantalla>
  );
}
