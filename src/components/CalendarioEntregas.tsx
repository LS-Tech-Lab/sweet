import { Ionicons } from '@expo/vector-icons';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Texto';
import { listarEncargosDelMes } from '../db/repos/encargos';
import { useCargar } from '../hooks/useCargar';
import { colores } from '../theme';
import { aFecha, etiquetaFecha, hoyISO } from '../utils/fechas';
import { Pantalla } from './Pantalla';
import { TarjetaEncargo } from './TarjetaEncargo';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function CalendarioEntregas() {
  const router = useRouter();
  const [mes, setMes] = useState(startOfMonth(new Date()));
  const [dia, setDia] = useState(hoyISO());
  const desde = aFecha(startOfMonth(mes));
  const hasta = aFecha(endOfMonth(mes));
  const { datos } = useCargar(() => listarEncargosDelMes(desde, hasta), [], [desde]);

  const porDia = new Map<string, typeof datos>();
  for (const e of datos) porDia.set(e.fecha_entrega, [...(porDia.get(e.fecha_entrega) ?? []), e]);

  const dias = eachDayOfInterval({ start: startOfWeek(mes, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(mes), { weekStartsOn: 1 }) });
  const semanas: Date[][] = [];
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
  const titulo = format(mes, 'MMMM yyyy', { locale: es });
  const delDia = porDia.get(dia) ?? [];
  const hoy = hoyISO();

  return (
    <Pantalla fondo={colores.fondo}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => setMes(addMonths(mes, -1))} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colores.marron} />
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</Text>
        <Pressable onPress={() => setMes(addMonths(mes, 1))} hitSlop={12}>
          <Ionicons name="chevron-forward" size={24} color={colores.marron} />
        </Pressable>
      </View>

      <View style={{ backgroundColor: colores.tarjeta, borderRadius: 12, borderWidth: 1, borderColor: colores.borde, padding: 10 }}>
        <View style={{ flexDirection: 'row' }}>
          {DIAS.map((d, i) => (
            <Text key={i} style={{ flex: 1, textAlign: 'center', color: colores.suave, fontSize: 12, fontWeight: '700', paddingBottom: 6 }}>
              {d}
            </Text>
          ))}
        </View>
        {semanas.map((sem, i) => (
          <View key={i} style={{ flexDirection: 'row' }}>
            {sem.map((d) => {
              const f = aFecha(d);
              const encs = porDia.get(f) ?? [];
              const dentro = isSameMonth(d, mes);
              const sel = f === dia;
              const activos = encs.filter((e) => e.estado !== 'entregado').length;
              return (
                <Pressable key={f} onPress={() => setDia(f)} style={{ flex: 1, alignItems: 'center', paddingVertical: 5 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: sel ? colores.primario : 'transparent',
                      borderWidth: f === hoy && !sel ? 1.5 : 0,
                      borderColor: colores.primario,
                    }}
                  >
                    <Text style={{ color: sel ? colores.primarioTexto : dentro ? colores.texto : '#C9B9AF', fontWeight: sel || f === hoy ? '800' : '500' }}>
                      {format(d, 'd')}
                    </Text>
                  </View>
                  <View style={{ height: 6, flexDirection: 'row', gap: 3, marginTop: 2 }}>
                    {encs.slice(0, 3).map((e, k) => (
                      <View
                        key={k}
                        style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: e.estado === 'entregado' ? '#C9B9AF' : colores.primario }}
                      />
                    ))}
                  </View>
                  {activos > 3 && <Text style={{ fontSize: 9, color: colores.suave }}>+{activos - 3}</Text>}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 6 }}>{etiquetaFecha(dia)}</Text>
      {delDia.length === 0 && <Text style={{ color: colores.suave }}>No hay entregas este día.</Text>}
      {delDia.map((e) => (
        <TarjetaEncargo key={e.id} encargo={e} onPress={() => router.push(`/encargo/${e.id}`)} />
      ))}
    </Pantalla>
  );
}
