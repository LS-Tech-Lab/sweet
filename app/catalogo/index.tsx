import { useRouter } from 'expo-router';
import { FlatList, View } from 'react-native';
import { Text } from '../../src/components/Texto';
import { BotonFlotante } from '../../src/components/BotonFlotante';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarProductos } from '../../src/db/repos/productos';
import { CosteoGlobal, costearTodas } from '../../src/db/repos/recetas';
import { Producto } from '../../src/types';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { dinero } from '../../src/utils/moneda';

export default function Catalogo() {
  const router = useRouter();
  const { datos, cargando, error } = useCargar<{ productos: Producto[]; costeo: CosteoGlobal | null }>(
    async () => {
      const [productos, costeo] = await Promise.all([listarProductos(), costearTodas()]);
      return { productos, costeo };
    },
    { productos: [], costeo: null }
  );

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      {!!error && <Text style={{ color: colores.peligro, padding: 20 }}>{error}</Text>}
      <FlatList
        data={datos.productos}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 110 }}
        ListEmptyComponent={cargando ? undefined : <Vacio icono="pricetags-outline" texto="Tu catálogo está vacío. Toca + para agregar tortas, mini dulces y sus precios." />}
        renderItem={({ item }) => (
          <Tarjeta onPress={() => router.push(`/catalogo/editar/${item.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{item.nombre}</Text>
              {!!item.notas && <Text numberOfLines={1} style={{ color: colores.suave, fontSize: 13 }}>{item.notas}</Text>}
              {(() => {
                const c = item.receta_id !== null ? datos.costeo?.resultados.get(item.receta_id) : undefined;
                if (!c) return null;
                const costo = c.costoPorUnidad ?? c.total;
                const margen = item.precio > 0 ? ((item.precio - costo) / item.precio) * 100 : null;
                return (
                  <Text style={{ fontSize: 12, color: margen !== null && margen < 0 ? colores.peligro : colores.exito, fontWeight: '600' }}>
                    Costo {dinero(costo)}{margen !== null ? ` · margen ${margen.toFixed(0)}%` : ''}{c.estado === 'Incompleta' ? ' (receta incompleta)' : ''}
                  </Text>
                );
              })()}
            </View>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colores.primarioOscuro }}>{dinero(item.precio)}</Text>
          </Tarjeta>
        )}
      />
      <BotonFlotante etiqueta="+ Nuevo producto" onPress={() => router.push('/catalogo/nuevo')} />
    </View>
  );
}
