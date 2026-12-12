import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarClientes } from '../../src/db/repos/clientes';
import { useCargar } from '../../src/hooks/useCargar';
import { colores, radio } from '../../src/theme';

export default function Clientes() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');
  const { datos, cargando, error } = useCargar(listarClientes, []);
  const lista = datos.filter((c) => c.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ paddingHorizontal: 20, paddingVertical: 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: colores.tarjeta,
            borderWidth: 1.5,
            borderColor: colores.borde,
            borderRadius: radio.m,
            paddingHorizontal: 14,
          }}
        >
          <Ionicons name="search-outline" size={18} color={colores.suave} />
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar cliente"
            placeholderTextColor="#B8A89E"
            style={{ flex: 1, paddingVertical: 12, fontSize: 16, color: colores.texto }}
          />
        </View>
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}
      <FlatList
        data={lista}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 12, paddingBottom: 110 }}
        ListEmptyComponent={cargando ? undefined : <Vacio icono="people-outline" texto="Aún no hay clientes. Toca + para agregar uno." />}
        renderItem={({ item }) => (
          <Tarjeta onPress={() => router.push(`/cliente/${item.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colores.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colores.primarioOscuro }}>{item.nombre.trim().charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
              <Text style={{ color: colores.suave, fontSize: 13 }}>
                {item.telefono ? `${item.telefono} · ` : ''}
                {item.total_encargos} {item.total_encargos === 1 ? 'encargo' : 'encargos'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C9B9AF" />
          </Tarjeta>
        )}
      />
      <Pressable
        onPress={() => router.push('/cliente/nuevo')}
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
