import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Chip } from '../../src/components/Chip';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarIngredientes } from '../../src/db/repos/ingredientes';
import { listarRecetas, listarTodosLosItems } from '../../src/db/repos/recetas';
import { useCargar } from '../../src/hooks/useCargar';
import { calcularReceta, costoUnitarioBase } from '../../src/services/costeo';
import { colores } from '../../src/theme';
import { dinero } from '../../src/utils/moneda';

const BASE = { g: 'g', kg: 'g', ml: 'ml', l: 'ml', unidad: 'unidad' } as const;

export default function Costeo() {
  const router = useRouter();
  const [vista, setVista] = useState<'recetas' | 'ingredientes'>('recetas');
  const { datos, cargando, error } = useCargar(
    async () => {
      const [recetas, items, ingredientes] = await Promise.all([listarRecetas(), listarTodosLosItems(), listarIngredientes()]);
      return { recetas, items, ingredientes };
    },
    { recetas: [], items: [], ingredientes: [] } as Awaited<ReturnType<typeof cargarTipos>>
  );
  const { recetas, items, ingredientes } = datos;

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 12 }}>
        <Chip etiqueta="Recetas" activo={vista === 'recetas'} onPress={() => setVista('recetas')} />
        <Chip etiqueta="Ingredientes" activo={vista === 'ingredientes'} onPress={() => setVista('ingredientes')} />
      </View>
      {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}

      {vista === 'recetas' ? (
        <FlatList
          data={recetas}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 12, paddingBottom: 110 }}
          ListEmptyComponent={cargando ? undefined : <Vacio icono="calculator-outline" texto="Crea tus ingredientes y luego una receta para conocer su costo y el precio sugerido." />}
          renderItem={({ item }) => {
            const c = calcularReceta(item, items.filter((i) => i.receta_id === item.id));
            return (
              <Tarjeta onPress={() => router.push({ pathname: '/costeo/receta', params: { id: String(item.id) } })}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: colores.texto }}>{item.nombre}</Text>
                <Text style={{ color: colores.suave }}>
                  Costo {dinero(c.total)} · {item.porciones} {item.porciones === 1 ? 'porción' : 'porciones'} · {dinero(c.porPorcion)} c/u
                </Text>
                <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>
                  Precio sugerido {dinero(c.sugerido)}
                  {c.margenReal !== null ? ` · margen real ${c.margenReal.toFixed(0)}%` : ''}
                </Text>
              </Tarjeta>
            );
          }}
        />
      ) : (
        <FlatList
          data={ingredientes}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 12, paddingBottom: 110 }}
          ListEmptyComponent={cargando ? undefined : <Vacio icono="nutrition-outline" texto="Agrega los ingredientes que compras con su precio (ej. harina 1 kg a $2.50)." />}
          renderItem={({ item }) => (
            <Tarjeta onPress={() => router.push({ pathname: '/costeo/ingrediente', params: { id: String(item.id) } })}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
              <Text style={{ color: colores.suave }}>
                {dinero(item.precio_compra)} por {item.cantidad_compra} {item.unidad} · {costoUnitarioBase(item).toFixed(4)} $/{BASE[item.unidad]}
              </Text>
            </Tarjeta>
          )}
        />
      )}

      <Pressable
        onPress={() => router.push(vista === 'recetas' ? '/costeo/receta' : '/costeo/ingrediente')}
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

// Solo para tipar el estado inicial de useCargar.
async function cargarTipos() {
  const [recetas, items, ingredientes] = await Promise.all([listarRecetas(), listarTodosLosItems(), listarIngredientes()]);
  return { recetas, items, ingredientes };
}
