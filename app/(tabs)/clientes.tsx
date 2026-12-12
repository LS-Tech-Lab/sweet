import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarClientes } from '../../src/db/repos/clientes';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';

export default function Clientes() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');
  const { datos, cargando, error } = useCargar(listarClientes, []);
  const lista = datos.filter((c) => c.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ padding: 16, paddingBottom: 4 }}>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar cliente"
          placeholderTextColor={colores.suave}
          style={{
            backgroundColor: colores.tarjeta,
            borderWidth: 1,
            borderColor: colores.borde,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 16,
          }}
        />
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 16 }}>{error}</Text>}
      <FlatList
        data={lista}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
        ListEmptyComponent={cargando ? undefined : <Vacio texto="Aún no hay clientes. Toca + para agregar uno." />}
        renderItem={({ item }) => (
          <Tarjeta onPress={() => router.push(`/cliente/${item.id}`)}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
            {!!item.telefono && <Text style={{ color: colores.suave }}>{item.telefono}</Text>}
            <Text style={{ color: colores.suave, fontSize: 13 }}>
              {item.total_encargos} {item.total_encargos === 1 ? 'encargo' : 'encargos'}
            </Text>
          </Tarjeta>
        )}
      />
      <Pressable
        onPress={() => router.push('/cliente/nuevo')}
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
