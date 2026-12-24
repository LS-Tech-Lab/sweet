import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FUENTE, Text } from './Texto';
import { listarClientes } from '../db/repos/clientes';
import { colores } from '../theme';
import { ClienteResumen } from '../types';
import { Boton } from './Boton';
import { Vacio } from './Vacio';

interface Props {
  valor: string | null;
  onChange: (id: string) => void;
  error?: string;
}

export function SelectorCliente({ valor, onChange, error }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [clientes, setClientes] = useState<ClienteResumen[]>([]);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    listarClientes().then(setClientes).catch(() => setClientes([]));
  }, [abierto]);

  const seleccionado = clientes.find((c) => c.id === valor);
  const filtrados = clientes.filter((c) => c.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Cliente</Text>
      <Pressable
        onPress={() => setAbierto(true)}
        style={{
          backgroundColor: colores.tarjeta,
          borderWidth: 1,
          borderColor: error ? colores.peligro : colores.borde,
          borderRadius: 14,
          paddingHorizontal: 12,
          paddingVertical: 12,
        }}
      >
        <Text style={{ fontSize: 16, color: seleccionado ? colores.texto : colores.suave }}>
          {seleccionado ? seleccionado.nombre : 'Seleccionar cliente'}
        </Text>
      </Pressable>
      {!!error && <Text style={{ color: colores.peligro, fontSize: 12 }}>{error}</Text>}

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 16, gap: 12 }}>
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar cliente"
            placeholderTextColor={colores.suave}
            style={{ fontFamily: FUENTE.media,
              backgroundColor: colores.tarjeta,
              borderWidth: 1,
              borderColor: colores.borde,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 16,
            }}
          />
          <FlatList
            data={filtrados}
            keyExtractor={(c) => String(c.id)}
            ListEmptyComponent={<Vacio texto="No hay clientes. Crea uno nuevo." />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.id);
                  setAbierto(false);
                  setBusqueda('');
                }}
                style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colores.borde }}
              >
                <Text style={{ fontSize: 16, color: colores.texto }}>{item.nombre}</Text>
              </Pressable>
            )}
          />
          <Boton
            titulo="+ Nuevo cliente"
            variante="secundario"
            onPress={() => {
              setAbierto(false);
              router.push('/cliente/nuevo');
            }}
          />
          <Boton titulo="Cerrar" variante="secundario" onPress={() => setAbierto(false)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
