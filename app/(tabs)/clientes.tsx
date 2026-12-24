import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { BotonFlotante } from '../../src/components/BotonFlotante';
import { FUENTE, Text } from '../../src/components/Texto';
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
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colores.fondoSuave, borderRadius: radio.m, paddingHorizontal: 12 }}>
          <Ionicons name="search-outline" size={18} color={colores.suave} />
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar cliente"
            placeholderTextColor={colores.ejemplo}
            style={{ flex: 1, paddingVertical: 11, fontSize: 16, fontFamily: FUENTE.media, color: colores.texto }}
          />
        </View>
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}
      <FlatList
        data={lista}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={cargando ? undefined : <Vacio icono="people-outline" texto="Aún no hay clientes. Toca «Nuevo cliente» para agregar uno." />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/cliente/${item.id}`)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colores.borde, backgroundColor: pressed ? colores.fondoSuave : colores.fondo })}
          >
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
              {!!item.telefono && <Text style={{ fontSize: 14, color: colores.suave }}>{item.telefono}</Text>}
            </View>
            <Text style={{ fontSize: 13, color: colores.suave }}>
              {item.total_encargos} {item.total_encargos === 1 ? 'encargo' : 'encargos'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color="#B9A9A1" />
          </Pressable>
        )}
      />
      <BotonFlotante etiqueta="+ Nuevo cliente" onPress={() => router.push('/cliente/nuevo')} />
    </View>
  );
}
