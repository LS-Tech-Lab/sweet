import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './Texto';
import { listarProductos } from '../db/repos/productos';
import { colores } from '../theme';
import { Producto } from '../types';
import { dinero } from '../utils/moneda';
import { Boton } from './Boton';
import { Vacio } from './Vacio';

interface Props {
  /** Recibe las líneas de texto ("2 × Torta…") y el total a sumar al precio. */
  onAgregar: (texto: string, total: number) => void;
}

export function SelectorProductos({ onAgregar }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});

  const abrir = async () => {
    setCantidades({});
    setProductos(await listarProductos().catch(() => []));
    setAbierto(true);
  };
  const cambiar = (id: string, delta: number) =>
    setCantidades((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + delta) }));

  const elegidos = productos.filter((p) => (cantidades[p.id] ?? 0) > 0);
  const total = elegidos.reduce((s, p) => s + p.precio * (cantidades[p.id] ?? 0), 0);

  const confirmar = () => {
    const texto = elegidos.map((p) => `${cantidades[p.id]} × ${p.nombre}`).join('\n');
    onAgregar(texto, Math.round(total * 100) / 100);
    setAbierto(false);
  };

  return (
    <View>
      <Boton titulo="+ Agregar del catálogo" variante="secundario" compacto onPress={abrir} />
      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 20, gap: 14 }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colores.texto }}>Catálogo</Text>
          <FlatList
            data={productos}
            keyExtractor={(p) => String(p.id)}
            ListEmptyComponent={
              <View style={{ gap: 12 }}>
                <Vacio icono="pricetags-outline" texto="Aún no tienes productos. Crea el primero para armar encargos más rápido." />
                <Boton
                  titulo="Crear producto"
                  onPress={() => {
                    setAbierto(false);
                    router.push('/catalogo/nuevo');
                  }}
                />
              </View>
            }
            renderItem={({ item }) => {
              const cant = cantidades[item.id] ?? 0;
              return (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
                    <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>{dinero(item.precio)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Pressable onPress={() => cambiar(item.id, -1)} style={botonCantidad(cant === 0)}>
                      <Ionicons name="remove" size={20} color={colores.primarioOscuro} />
                    </Pressable>
                    <Text style={{ minWidth: 22, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colores.texto }}>{cant}</Text>
                    <Pressable onPress={() => cambiar(item.id, 1)} style={botonCantidad(false)}>
                      <Ionicons name="add" size={20} color={colores.primarioOscuro} />
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
          <Boton titulo={total > 0 ? `Agregar al encargo · ${dinero(total)}` : 'Agregar al encargo'} onPress={confirmar} deshabilitado={elegidos.length === 0} />
          <Boton titulo="Cerrar" variante="secundario" onPress={() => setAbierto(false)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const botonCantidad = (apagado: boolean) =>
  ({
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: apagado ? 0.4 : 1,
  }) as const;
