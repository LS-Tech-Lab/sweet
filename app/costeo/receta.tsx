import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Modal, Pressable, SafeAreaView, Text, View } from 'react-native';
import { Boton } from '../../src/components/Boton';
import { Bs } from '../../src/components/Bs';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarIngredientes } from '../../src/db/repos/ingredientes';
import { eliminarReceta, guardarReceta, listarItemsDeReceta, obtenerReceta } from '../../src/db/repos/recetas';
import { useCargar } from '../../src/hooks/useCargar';
import { calcularReceta, costoItem, unidadesCompatibles } from '../../src/services/costeo';
import { colores } from '../../src/theme';
import { Ingrediente, Receta, RecetaItemDetalle, UnidadMedida } from '../../src/types';
import { dinero } from '../../src/utils/moneda';
import { parseMonto, vacioANull } from '../../src/utils/validacion';

interface Cargado {
  receta: Receta | null;
  items: RecetaItemDetalle[];
  ingredientes: Ingrediente[];
}

function Editor({ receta, items: itemsIniciales, ingredientes }: Cargado) {
  const router = useRouter();
  const [nombre, setNombre] = useState(receta?.nombre ?? '');
  const [porciones, setPorciones] = useState(receta ? String(receta.porciones) : '1');
  const [margen, setMargen] = useState(receta ? String(receta.margen) : '100');
  const [precioVenta, setPrecioVenta] = useState(receta?.precio_venta ? String(receta.precio_venta) : '');
  const [notas, setNotas] = useState(receta?.notas ?? '');
  const [lineas, setLineas] = useState<RecetaItemDetalle[]>(itemsIniciales);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  // selector de ingrediente
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState<Ingrediente | null>(null);
  const [cant, setCant] = useState('');
  const [uni, setUni] = useState<UnidadMedida>('g');

  const nPor = parseMonto(porciones);
  const nMar = parseMonto(margen);
  const nPre = parseMonto(precioVenta);
  const calc = calcularReceta({ porciones: nPor && nPor > 0 ? nPor : 1, margen: nMar ?? 0, precio_venta: nPre && nPre > 0 ? nPre : null }, lineas);

  const elegirIngrediente = (i: Ingrediente) => {
    setElegido(i);
    setUni(i.unidad);
    setCant('');
  };
  const agregarLinea = () => {
    const c = parseMonto(cant);
    if (!elegido || c === null || c <= 0) return Alert.alert('Cantidad inválida', 'Escribe una cantidad mayor a 0.');
    setLineas((l) => [
      ...l,
      {
        id: -Date.now(),
        receta_id: receta?.id ?? 0,
        ingrediente_id: elegido.id,
        cantidad: c,
        unidad: uni,
        ing_nombre: elegido.nombre,
        ing_unidad: elegido.unidad,
        ing_cantidad_compra: elegido.cantidad_compra,
        ing_precio_compra: elegido.precio_compra,
      },
    ]);
    setElegido(null);
    setAbierto(false);
  };

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (nombre.trim() === '') e.nombre = 'Escribe el nombre de la receta';
    if (nPor === null || nPor <= 0) e.porciones = 'Debe ser mayor a 0';
    if (nMar === null) e.margen = 'Valor inválido';
    if (precioVenta.trim() !== '' && nPre === null) e.precio = 'Monto inválido';
    if (lineas.length === 0) e.lineas = 'Agrega al menos un ingrediente';
    setErrores(e);
    if (Object.keys(e).length > 0 || nPor === null || nMar === null) return;
    setGuardando(true);
    try {
      await guardarReceta(
        { nombre: nombre.trim(), porciones: nPor, margen: nMar, precio_venta: nPre && nPre > 0 ? nPre : null, notas: vacioANull(notas) },
        lineas.map((l) => ({ ingrediente_id: l.ingrediente_id, cantidad: l.cantidad, unidad: l.unidad })),
        receta?.id
      );
      router.back();
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = () =>
    Alert.alert('Eliminar receta', `¿Eliminar "${receta?.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarReceta(receta!.id);
            router.back();
          } catch (err) {
            Alert.alert('No se pudo eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  return (
    <Pantalla>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} placeholder="Ej: Torta de chocolate" />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Campo etiqueta="Porciones que rinde" value={porciones} onChangeText={setPorciones} keyboardType="decimal-pad" error={errores.porciones} />
        </View>
        <View style={{ flex: 1 }}>
          <Campo etiqueta="Ganancia deseada (%)" value={margen} onChangeText={setMargen} keyboardType="decimal-pad" error={errores.margen} />
        </View>
      </View>
      <Campo etiqueta="Tu precio de venta por porción (opcional)" value={precioVenta} onChangeText={setPrecioVenta} keyboardType="decimal-pad" error={errores.precio} placeholder="0" />

      <Tarjeta>
        <Text style={{ fontWeight: '700', color: colores.texto }}>Ingredientes</Text>
        {lineas.length === 0 && <Text style={{ color: colores.suave }}>Aún no agregas ingredientes.</Text>}
        {lineas.map((l) => (
          <Pressable
            key={l.id}
            onPress={() =>
              Alert.alert('Quitar ingrediente', `¿Quitar ${l.ing_nombre} de la receta?`, [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Quitar', style: 'destructive', onPress: () => setLineas((x) => x.filter((y) => y.id !== l.id)) },
              ])
            }
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text style={{ color: colores.texto, flex: 1 }}>
              {l.cantidad} {l.unidad} · {l.ing_nombre}
            </Text>
            <Text style={{ fontWeight: '700', color: colores.marron }}>{dinero(costoItem(l))}</Text>
          </Pressable>
        ))}
        {!!errores.lineas && <Text style={{ color: colores.peligro, fontSize: 12 }}>{errores.lineas}</Text>}
        <Boton titulo="+ Agregar ingrediente" variante="secundario" compacto onPress={() => { setElegido(null); setAbierto(true); }} />
      </Tarjeta>

      <Tarjeta style={{ backgroundColor: colores.primarioSuave, borderColor: colores.primarioSuave }}>
        <Text style={{ color: colores.suave, fontWeight: '600' }}>Costeo</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colores.texto }}>Costo total</Text>
          <Text style={{ fontWeight: '700', color: colores.texto }}>{dinero(calc.total)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colores.texto }}>Costo por porción</Text>
          <Text style={{ fontWeight: '700', color: colores.texto }}>{dinero(calc.porPorcion)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Precio sugerido</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontWeight: '800', color: colores.primarioOscuro, fontSize: 18 }}>{dinero(calc.sugerido)}</Text>
            <Bs monto={calc.sugerido} />
          </View>
        </View>
        {calc.margenReal !== null && (
          <Text style={{ color: calc.margenReal < 0 ? colores.peligro : colores.exito, fontWeight: '700' }}>
            Con tu precio de venta ganas {calc.margenReal.toFixed(0)}% por porción
          </Text>
        )}
      </Tarjeta>

      <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar receta" onPress={guardar} cargando={guardando} />
      {receta && <Boton titulo="Eliminar receta" variante="peligro" onPress={eliminar} />}

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 20, gap: 14 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>{elegido ? elegido.nombre : 'Elige un ingrediente'}</Text>
          {!elegido ? (
            <>
              <FlatList
                data={ingredientes}
                keyExtractor={(i) => String(i.id)}
                ListEmptyComponent={<Vacio icono="nutrition-outline" texto="Primero crea tus ingredientes en Recetas y costeo → Ingredientes." />}
                renderItem={({ item }) => (
                  <Pressable onPress={() => elegirIngrediente(item)} style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
                    <Text style={{ fontSize: 16, color: colores.texto, fontWeight: '600' }}>{item.nombre}</Text>
                    <Text style={{ color: colores.suave, fontSize: 13 }}>{dinero(item.precio_compra)} por {item.cantidad_compra} {item.unidad}</Text>
                  </Pressable>
                )}
              />
              <Boton titulo="Cerrar" variante="secundario" onPress={() => setAbierto(false)} />
            </>
          ) : (
            <>
              <Campo etiqueta="Cantidad en la receta" value={cant} onChangeText={setCant} keyboardType="decimal-pad" autoFocus />
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {unidadesCompatibles(elegido.unidad).map((u) => (
                  <Chip key={u} etiqueta={u} activo={u === uni} onPress={() => setUni(u)} />
                ))}
              </View>
              <Boton titulo="Agregar a la receta" onPress={agregarLinea} />
              <Boton titulo="Volver" variante="secundario" onPress={() => setElegido(null)} />
            </>
          )}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}

export default function PantallaReceta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { datos, cargando } = useCargar<Cargado>(
    async () => ({
      receta: id ? await obtenerReceta(Number(id)) : null,
      items: id ? await listarItemsDeReceta(Number(id)) : [],
      ingredientes: await listarIngredientes(),
    }),
    { receta: null, items: [], ingredientes: [] },
    [id]
  );
  if (cargando) return null;
  return <Editor receta={datos.receta} items={datos.items} ingredientes={datos.ingredientes} />;
}
