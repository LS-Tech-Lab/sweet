import { endOfMonth, startOfMonth } from 'date-fns';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { GrupoTitulo } from '../../src/components/GrupoTitulo';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Text } from '../../src/components/Texto';
import { useCargar } from '../../src/hooks/useCargar';
import { Balance, Movimiento, listarMovimientos, obtenerBalance } from '../../src/services/balance';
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
  const [elegirCompra, setElegirCompra] = useState(false);
  const { datos, cargando, error } = useCargar(
    async () => {
      const hoy = hoyISO();
      const desde = aFecha(startOfMonth(new Date()));
      const hasta = aFecha(endOfMonth(new Date()));
      const [dia, mes, movimientos] = await Promise.all([obtenerBalance(hoy, hoy), obtenerBalance(desde, hasta), listarMovimientos(desde, hasta)]);
      return { dia, mes, movimientos };
    },
    { dia: vacio, mes: vacio, movimientos: [] as Movimiento[] }
  );

  const irACompra = (ruta: '/registro/compra-foto' | '/registro/compra-detallada' | '/registro/compra') => {
    setElegirCompra(false);
    router.push(ruta);
  };

  if (cargando) return null;
  const { dia, mes, movimientos } = datos;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 4 }}>
        <View style={{ flex: 1 }}><Boton compacto titulo="+ Pago" onPress={() => router.push('/registro/pago')} /></View>
        <View style={{ flex: 1 }}><Boton compacto variante="secundario" titulo="+ Compra" onPress={() => setElegirCompra(true)} /></View>
        <View style={{ flex: 1 }}><Boton compacto variante="secundario" titulo="+ Gasto" onPress={() => router.push('/registro/gasto')} /></View>
      </View>
      {!!error && <Text style={{ color: colores.peligro, paddingHorizontal: 20 }}>{error}</Text>}

      <Bloque titulo="Hoy" b={dia} />
      <Bloque titulo="Este mes" b={mes} />
      <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
        <Boton titulo="Ver resumen mensual" variante="secundario" onPress={() => router.push('/resumen')} />
      </View>

      <GrupoTitulo titulo="Movimientos del mes" derecha={<Text style={{ fontSize: 12, color: colores.suave }}>Toca uno para ver el detalle</Text>} />
      {movimientos.length === 0 && <Text style={{ color: colores.suave, paddingHorizontal: 20, paddingVertical: 8 }}>Aún no hay movimientos este mes.</Text>}
      {movimientos.map((m) => {
        const ingreso = m.tipo === 'pago';
        return (
          <Pressable
            key={`${m.tipo}-${m.id}`}
            onPress={() => router.push({ pathname: '/movimiento', params: { tipo: m.tipo, id: m.id } })}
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

      <Modal visible={elegirCompra} transparent animationType="fade" onRequestClose={() => setElegirCompra(false)}>
        <Pressable onPress={() => setElegirCompra(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', padding: 16 }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: colores.fondo, borderRadius: 16, padding: 16, gap: 10 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>Nueva compra</Text>
            <Text style={{ fontSize: 13, color: colores.suave }}>Con foto o por materiales se actualizan los precios de tus recetas.</Text>
            <Tarjeta onPress={() => irACompra('/registro/compra-foto')}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colores.primarioOscuro }}>Foto de factura</Text>
              <Text style={{ fontSize: 13, color: colores.suave }}>Toma o elige una foto y la app lee los artículos</Text>
            </Tarjeta>
            <Tarjeta onPress={() => irACompra('/registro/compra-detallada')}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>Por materiales</Text>
              <Text style={{ fontSize: 13, color: colores.suave }}>Elige los materiales a mano y sus cantidades</Text>
            </Tarjeta>
            <Tarjeta onPress={() => irACompra('/registro/compra')}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>Solo el monto</Text>
              <Text style={{ fontSize: 13, color: colores.suave }}>Anota el total rápido sin detallar artículos</Text>
            </Tarjeta>
            <Boton titulo="Cancelar" variante="secundario" onPress={() => setElegirCompra(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
