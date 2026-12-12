import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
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
  const [filtro, setFiltro] = useState<FiltroEncargos>('activos');
  const { datos, cargando, error } = useCargar(() => listarEncargos(filtro), [], [filtro]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 4 }}>
        {FILTROS.map((f) => {
          const activo = f.valor === filtro;
          return (
            <Pressable
              key={f.valor}
              onPress={() => setFiltro(f.valor)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: activo ? colores.primario : colores.borde,
                backgroundColor: activo ? colores.primario : colores.tarjeta,
              }}
            >
              <Text style={{ color: activo ? colores.primarioTexto : colores.texto, fontSize: 13, fontWeight: '600' }}>{f.texto}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 16 }}>{error}</Text>}
      <FlatList
        data={datos}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
        ListEmptyComponent={cargando ? undefined : <Vacio texto="No hay encargos aquí. Toca + para crear uno." />}
        renderItem={({ item }) => <TarjetaEncargo encargo={item} onPress={() => router.push(`/encargo/${item.id}`)} />}
      />
      <Pressable
        onPress={() => router.push('/encargo/nuevo')}
        style={{
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colores.primario,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 4,
        }}
      >
        <Ionicons name="add" size={30} color={colores.primarioTexto} />
      </Pressable>
    </View>
  );
}
