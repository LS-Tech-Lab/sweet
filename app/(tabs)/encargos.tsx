import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { BotonFlotante } from '../../src/components/BotonFlotante';
import { CalendarioEntregas } from '../../src/components/CalendarioEntregas';
import { GrupoTitulo } from '../../src/components/GrupoTitulo';
import { Pestanas } from '../../src/components/Pestanas';
import { Text } from '../../src/components/Texto';
import { TarjetaEncargo } from '../../src/components/TarjetaEncargo';
import { Vacio } from '../../src/components/Vacio';
import { FiltroEncargos, listarEncargos } from '../../src/db/repos/encargos';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { ESTADOS_FINALES, EncargoDetalle } from '../../src/types';
import { etiquetaGrupo, hoyISO } from '../../src/utils/fechas';

const FILTROS = [
  { valor: 'activos', etiqueta: 'Activos' },
  { valor: 'entregado', etiqueta: 'Entregados' },
  { valor: 'cancelado', etiqueta: 'Cancelados' },
  { valor: 'todos', etiqueta: 'Todos' },
];

interface Grupo {
  titulo: string;
  atrasado: boolean;
  data: EncargoDetalle[];
}

/** Agrupa por día. Los activos con fecha vencida van primero, en "Atrasados". */
function agrupar(lista: EncargoDetalle[], filtro: FiltroEncargos): Grupo[] {
  const hoy = hoyISO();
  const atrasados = lista.filter((e) => !ESTADOS_FINALES.includes(e.estado) && e.fecha_entrega < hoy);
  const resto = lista.filter((e) => !atrasados.includes(e));
  const porDia = new Map<string, EncargoDetalle[]>();
  for (const e of resto) porDia.set(e.fecha_entrega, [...(porDia.get(e.fecha_entrega) ?? []), e]);
  let dias = [...porDia.keys()].sort();
  if (filtro === 'entregado' || filtro === 'cancelado') dias = dias.reverse(); // lo más reciente primero
  const grupos: Grupo[] = dias.map((d) => ({ titulo: etiquetaGrupo(d), atrasado: false, data: porDia.get(d)! }));
  if (atrasados.length > 0) grupos.unshift({ titulo: 'Atrasados', atrasado: true, data: atrasados });
  return grupos;
}

export default function Encargos() {
  const router = useRouter();
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista');
  const [filtro, setFiltro] = useState<FiltroEncargos>('activos');
  const { datos, cargando, error } = useCargar(() => listarEncargos(filtro), [], [filtro]);
  const grupos = agrupar(datos, filtro);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <Pestanas
        items={FILTROS}
        valor={filtro}
        onChange={(v) => setFiltro(v as FiltroEncargos)}
        derecha={
          <Pressable
            onPress={() => setVista(vista === 'lista' ? 'calendario' : 'lista')}
            accessibilityLabel={vista === 'lista' ? 'Ver calendario' : 'Ver lista'}
            hitSlop={8}
            style={{ paddingHorizontal: 12, paddingVertical: 10 }}
          >
            <Ionicons name={vista === 'lista' ? 'calendar-outline' : 'list-outline'} size={24} color={colores.texto} />
          </Pressable>
        }
      />
      {vista === 'calendario' ? (
        <CalendarioEntregas />
      ) : (
        <>
          {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}
          <SectionList
            sections={grupos}
            keyExtractor={(e) => e.id}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            ListEmptyComponent={cargando ? undefined : <Vacio icono="receipt-outline" texto="No hay encargos aquí. Toca «Nuevo encargo» para crear uno." />}
            renderSectionHeader={({ section }) => <GrupoTitulo titulo={section.titulo} cuenta={section.data.length} color={section.atrasado ? colores.peligro : colores.suave} />}
            renderItem={({ item, section }) => <TarjetaEncargo encargo={item} mostrarDia={section.atrasado} onPress={() => router.push(`/encargo/${item.id}`)} />}
          />
          <BotonFlotante etiqueta="+ Nuevo encargo" onPress={() => router.push('/encargo/nuevo')} />
        </>
      )}
    </View>
  );
}
