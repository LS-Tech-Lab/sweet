import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { actualizarIngrediente, crearIngrediente, eliminarIngrediente, obtenerIngrediente } from '../../src/db/repos/ingredientes';
import { useCargar } from '../../src/hooks/useCargar';
import { costoUnitarioBase } from '../../src/services/costeo';
import { colores } from '../../src/theme';
import { Ingrediente, UNIDADES, UnidadMedida } from '../../src/types';
import { parseMonto } from '../../src/utils/validacion';

const BASE = { g: 'g', kg: 'g', ml: 'ml', l: 'ml', unidad: 'unidad' } as const;

function Formulario({ inicial }: { inicial?: Ingrediente }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [unidad, setUnidad] = useState<UnidadMedida>(inicial?.unidad ?? 'kg');
  const [cantidad, setCantidad] = useState(inicial ? String(inicial.cantidad_compra) : '1');
  const [precio, setPrecio] = useState(inicial ? String(inicial.precio_compra) : '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const c = parseMonto(cantidad);
  const p = parseMonto(precio);
  const vista = c && c > 0 && p !== null ? costoUnitarioBase({ unidad, cantidad_compra: c, precio_compra: p }) : null;

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (nombre.trim() === '') e.nombre = 'Escribe el nombre';
    if (c === null || c <= 0) e.cantidad = 'Cantidad mayor a 0';
    if (p === null) e.precio = 'Precio inválido';
    setErrores(e);
    if (Object.keys(e).length > 0 || c === null || p === null) return;
    setGuardando(true);
    try {
      const datos = { nombre: nombre.trim(), unidad, cantidad_compra: c, precio_compra: p };
      if (inicial) await actualizarIngrediente(inicial.id, datos);
      else await crearIngrediente(datos);
      router.back();
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = () =>
    Alert.alert('Eliminar ingrediente', `¿Eliminar "${inicial?.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarIngrediente(inicial!.id);
            router.back();
          } catch (err) {
            Alert.alert('No se puede eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  return (
    <Pantalla>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} placeholder="Ej: Harina de trigo" />
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Unidad en que lo compras</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {UNIDADES.map((u) => (
          <Chip key={u} etiqueta={u} activo={u === unidad} onPress={() => setUnidad(u)} />
        ))}
      </View>
      <Campo etiqueta={`Cantidad que trae el empaque (${unidad})`} value={cantidad} onChangeText={setCantidad} keyboardType="decimal-pad" error={errores.cantidad} />
      <Campo etiqueta="Precio que pagas por esa cantidad" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad" error={errores.precio} placeholder="0" />
      {vista !== null && (
        <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>
          Costo: ${vista.toFixed(4)} por {BASE[unidad]}
        </Text>
      )}
      <Boton titulo="Guardar" onPress={guardar} cargando={guardando} />
      {inicial && <Boton titulo="Eliminar ingrediente" variante="peligro" onPress={eliminar} />}
    </Pantalla>
  );
}

export default function PantallaIngrediente() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { datos, cargando } = useCargar<Ingrediente | null>(async () => (id ? obtenerIngrediente(Number(id)) : null), null, [id]);
  if (id && cargando) return null;
  return <Formulario inicial={datos ?? undefined} />;
}
