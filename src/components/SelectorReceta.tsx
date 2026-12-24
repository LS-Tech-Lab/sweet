import { useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FUENTE, Text } from './Texto';
import { listarRecetas, RecetaLista } from '../db/repos/recetas';
import { colores, radio } from '../theme';
import { Boton } from './Boton';
import { Vacio } from './Vacio';

interface Props {
  valor: string | null;
  onChange: (id: string | null) => void;
}

/** Elige la receta con la que se calcula el costo y el margen de un producto. */
export function SelectorReceta({ valor, onChange }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [recetas, setRecetas] = useState<RecetaLista[]>([]);
  const [q, setQ] = useState('');
  const sel = recetas.find((r) => r.id === valor);

  const abrir = async () => {
    setRecetas(await listarRecetas().catch(() => []));
    setQ('');
    setAbierto(true);
  };
  const lista = recetas.filter((r) => r.nombre.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Receta vinculada (opcional)</Text>
      <Pressable onPress={abrir} style={{ backgroundColor: colores.tarjeta, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.m, paddingHorizontal: 14, paddingVertical: 12 }}>
        <Text style={{ fontSize: 16, color: valor ? colores.texto : colores.suave }}>{valor ? (sel?.nombre ?? `Receta #${valor}`) : 'Sin receta — toca para elegir'}</Text>
      </Pressable>
      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>Receta del producto</Text>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar" placeholderTextColor={colores.ejemplo} style={{ fontFamily: FUENTE.media, backgroundColor: colores.tarjeta, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.m, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 }} />
          <FlatList
            data={lista}
            keyExtractor={(r) => String(r.id)}
            ListEmptyComponent={<Vacio icono="calculator-outline" texto="No hay recetas todavía. Créalas en Más → Materiales y recetas." />}
            renderItem={({ item }) => (
              <Pressable onPress={() => { onChange(item.id); setAbierto(false); }} style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
                <Text style={{ fontSize: 16, color: colores.texto, fontWeight: item.id === valor ? '800' : '600' }}>{item.nombre}</Text>
                <Text style={{ color: colores.suave, fontSize: 12 }}>{item.categoria ?? ''}{item.presentacion ? ` · ${item.presentacion}` : ''}</Text>
              </Pressable>
            )}
          />
          {valor !== null && <Boton titulo="Quitar receta" variante="peligro" onPress={() => { onChange(null); setAbierto(false); }} />}
          <Boton titulo="Cerrar" variante="secundario" onPress={() => setAbierto(false)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
