import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { CalendarioEntregas } from '../../src/components/CalendarioEntregas';
import { Chip } from '../../src/components/Chip';
import { TarjetaEncargo } from '../../src/components/TarjetaEncargo';
import { Vacio } from '../../src/components/Vacio';
import { FiltroEncargos, listarEncargos } from '../../src/db/repos/encargos';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';

const FILTROS: { valor: FiltroEncargos; texto: string }[] = [
  { valor: 'activos', texto: 'Activos' },
  { valor: 'entregado', texto: 'Entregados' },
  { valor: 'cancelado', texto: 'Cancelados' },
  { valor: 'todos', texto: 'Todos' },
];

export default function Encargos() {
  const router = useRouter();
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista');
  const [filtro, setFiltro] = useState<FiltroEncargos>('activos');
  const { datos, cargando, error } = useCargar(() => listarEncargos(filtro), [], [filtro]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ height: 56 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 8, alignItems: 'center' }}>
          <Chip etiqueta="Lista" activo={vista === 'lista'} onPress={() => setVista('lista')} />
          <Chip etiqueta="Calendario" activo={vista === 'calendario'} onPress={() => setVista('calendario')} />
          {vista === 'lista' && <View style={{ width: 1, height: 22, backgroundColor: colores.borde, marginHorizontal: 4 }} />}
          {vista === 'lista' &&
            FILTROS.map((f) => <Chip key={f.valor} etiqueta={f.texto} activo={f.valor === filtro} onPress={() => setFiltro(f.valor)} />)}
        </ScrollView>
      </View>
      {vista === 'calendario' && <CalendarioEntregas />}
      {vista === 'lista' && !!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}
      {vista === 'lista' && (
      <FlatList
        data={datos}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14, paddingBottom: 110 }}
        ListEmptyComponent={cargando ? undefined : <Vacio icono="receipt-outline" texto="No hay encargos aquí. Toca + para crear uno." />}
        renderItem={({ item }) => <TarjetaEncargo encargo={item} onPress={() => router.push(`/encargo/${item.id}`)} />}
      />
      )}
      <Pressable
        onPress={() => router.push('/encargo/nuevo')}
        style={({ pressed }) => ({
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 60,
          height: 60,
          borderRadius: 30,
          backgroundColor: colores.primario,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: colores.primario,
          shadowOpacity: 0.35,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        })}
      >
        <Ionicons name="add" size={32} color={colores.primarioTexto} />
      </Pressable>
    </View>
  );
}
