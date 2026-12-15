import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Chip } from '../../src/components/Chip';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { MaterialLista, listarMateriales } from '../../src/db/repos/materiales';
import { CosteoGlobal, RecetaLista, costearTodas, listarRecetas } from '../../src/db/repos/recetas';
import { useCargar } from '../../src/hooks/useCargar';
import { colores, radio } from '../../src/theme';
import { dinero } from '../../src/utils/moneda';
import { precioLegible } from '../../src/utils/materiales';

interface Datos {
  materiales: MaterialLista[];
  recetas: RecetaLista[];
  costeo: CosteoGlobal | null;
}

export default function MaterialesYRecetas() {
  const router = useRouter();
  const [vista, setVista] = useState<'recetas' | 'materiales'>('recetas');
  const [q, setQ] = useState('');
  const { datos, cargando, error } = useCargar<Datos>(
    async () => {
      const [materiales, recetas, costeo] = await Promise.all([listarMateriales(), listarRecetas(), costearTodas()]);
      return { materiales, recetas, costeo };
    },
    { materiales: [], recetas: [], costeo: null }
  );
  const buscar = q.trim().toLowerCase();
  const materiales = datos.materiales.filter((m) => (m.nombre + ' ' + (m.categoria ?? '')).toLowerCase().includes(buscar));
  const recetas = datos.recetas.filter((r) => (r.nombre + ' ' + (r.categoria ?? '')).toLowerCase().includes(buscar));
  const sinPrecio = datos.materiales.filter((m) => m.entra_costeo === 1 && m.costoBase === null).length;

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 12 }}>
        <Chip etiqueta={`Recetas (${datos.recetas.length})`} activo={vista === 'recetas'} onPress={() => setVista('recetas')} />
        <Chip etiqueta={`Materiales (${datos.materiales.length})`} activo={vista === 'materiales'} onPress={() => setVista('materiales')} />
      </View>
      <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colores.tarjeta, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.m, paddingHorizontal: 14 }}>
          <Ionicons name="search-outline" size={18} color={colores.suave} />
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar" placeholderTextColor="#B8A89E" style={{ flex: 1, paddingVertical: 11, fontSize: 16, color: colores.texto }} />
        </View>
        {vista === 'materiales' && sinPrecio > 0 && (
          <Text style={{ color: colores.primarioOscuro, fontSize: 12, marginTop: 6 }}>{sinPrecio} material(es) sin precio: las recetas que los usan quedan incompletas.</Text>
        )}
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}

      {vista === 'recetas' ? (
        <FlatList
          data={recetas}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 12, paddingBottom: 110 }}
          ListEmptyComponent={cargando ? undefined : <Vacio icono="calculator-outline" texto="Crea tus materiales y luego una receta para conocer su costo y el precio sugerido." />}
          renderItem={({ item }) => {
            const c = datos.costeo?.resultados.get(item.id);
            return (
              <Tarjeta onPress={() => router.push({ pathname: '/costeo/receta', params: { id: String(item.id) } })}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 17, fontWeight: '800', color: colores.texto, flex: 1 }}>{item.nombre}</Text>
                  {c && c.estado !== 'OK' && (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: c.estado === 'Incompleta' ? colores.peligro : colores.suave }}>{c.estado}</Text>
                  )}
                </View>
                {!!item.categoria && <Text style={{ color: colores.suave, fontSize: 12 }}>{item.categoria}{item.presentacion ? ` · ${item.presentacion}` : ''}</Text>}
                {c && (
                  <Text style={{ color: colores.suave }}>
                    Costo {dinero(c.total)}
                    {c.costoPorUnidad !== null ? ` · ${dinero(c.costoPorUnidad)} c/u` : ''}
                  </Text>
                )}
                {c && <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Precio sugerido {dinero(c.precioSugerido)}{c.precioPorUnidad !== null ? ` · ${dinero(c.precioPorUnidad)} c/u` : ''}</Text>}
              </Tarjeta>
            );
          }}
        />
      ) : (
        <FlatList
          data={materiales}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 12, paddingBottom: 110 }}
          ListEmptyComponent={cargando ? undefined : <Vacio icono="nutrition-outline" texto="Agrega los materiales que compras (harina, huevos, cajas…) con su presentación y precio." />}
          renderItem={({ item }) => {
            const precio = precioLegible(item.costoBase, item.unidad_base);
            return (
              <Tarjeta onPress={() => router.push({ pathname: '/costeo/material', params: { id: String(item.id) } })}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
                <Text style={{ color: colores.suave, fontSize: 12 }}>
                  {item.categoria ?? 'Sin categoría'}
                  {item.entra_costeo === 0 ? ' · no entra al costeo' : ''}
                </Text>
                <Text style={{ color: precio ? colores.primarioOscuro : colores.peligro, fontWeight: '700' }}>{precio ?? 'Falta precio'}</Text>
              </Tarjeta>
            );
          }}
        />
      )}

      <Pressable
        onPress={() => router.push(vista === 'recetas' ? '/costeo/receta' : '/costeo/material')}
        style={({ pressed }) => ({
          position: 'absolute', right: 20, bottom: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: colores.primario,
          alignItems: 'center', justifyContent: 'center', shadowColor: colores.primario, shadowOpacity: 0.35, shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 }, elevation: 6, transform: [{ scale: pressed ? 0.95 : 1 }],
        })}
      >
        <Ionicons name="add" size={32} color={colores.primarioTexto} />
      </Pressable>
    </View>
  );
}
