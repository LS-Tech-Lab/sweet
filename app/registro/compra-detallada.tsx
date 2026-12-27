import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FUENTE, Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { SelectorFecha } from '../../src/components/SelectorFecha';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { LineaCompraInput, insertarCompraDetallada } from '../../src/db/repos/compras';
import { MaterialLista, listarMateriales } from '../../src/db/repos/materiales';
import { buscarOCrearProveedor, listarProveedores } from '../../src/db/repos/proveedores';
import { useCargar } from '../../src/hooks/useCargar';
import { colores, radio } from '../../src/theme';
import { Proveedor } from '../../src/types';
import { hoyISO } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';
import { parseMonto } from '../../src/utils/validacion';

interface LineaUI extends LineaCompraInput {
  clave: string;
}
interface Borrador {
  material: MaterialLista | null; // null = línea libre
  presentacionId: string | null;
  descripcion: string;
  cantidad: string;
  precio: string; // $ por presentación (o importe total si es línea libre)
}

export default function CompraDetallada() {
  const router = useRouter();
  const { datos } = useCargar(
    async () => ({ materiales: await listarMateriales(), proveedores: await listarProveedores() }),
    { materiales: [] as MaterialLista[], proveedores: [] as Proveedor[] }
  );
  const [fecha, setFecha] = useState(hoyISO());
  const [proveedor, setProveedor] = useState('');
  const [lineas, setLineas] = useState<LineaUI[]>([]);
  const [pick, setPick] = useState(false);
  const [q, setQ] = useState('');
  const [bor, setBor] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);

  const total = lineas.reduce((s, l) => s + l.importe, 0);
  const lista = datos.materiales.filter((m) => m.nombre.toLowerCase().includes(q.trim().toLowerCase()));

  const elegir = (m: MaterialLista) => {
    const pres = m.presentaciones.find((p) => p.es_default) ?? m.presentaciones[0];
    const sugerido = m.costoBase !== null && pres ? m.costoBase * pres.cantidad_base : (pres?.precio_ref ?? null);
    setBor({ material: m, presentacionId: pres?.id ?? null, descripcion: m.nombre, cantidad: '1', precio: sugerido === null ? '' : String(Math.round(sugerido * 100) / 100) });
  };

  const agregar = () => {
    if (!bor) return;
    const c = parseMonto(bor.cantidad);
    const p = parseMonto(bor.precio);
    if (bor.material) {
      if (bor.presentacionId === null) return Alert.alert('Falta la presentación', 'Este material no tiene presentaciones. Agrégalas en Materiales y recetas.');
      if (c === null || c <= 0 || p === null || p <= 0) return Alert.alert('Datos inválidos', 'Escribe una cantidad y un precio mayores a 0.');
      const pres = bor.material.presentaciones.find((x) => x.id === bor.presentacionId);
      setLineas((ls) => [...ls, { clave: `l${Date.now()}`, material_id: bor.material!.id, presentacion_id: bor.presentacionId, descripcion: `${bor.material!.nombre}${pres ? ` (${pres.descripcion})` : ''}`, cantidad: c, precio_unit: p, importe: Math.round(c * p * 100) / 100 }]);
    } else {
      if (bor.descripcion.trim() === '' || p === null || p <= 0) return Alert.alert('Datos inválidos', 'Escribe una descripción y un importe mayor a 0.');
      setLineas((ls) => [...ls, { clave: `l${Date.now()}`, material_id: null, presentacion_id: null, descripcion: bor.descripcion.trim(), cantidad: 1, precio_unit: null, importe: p }]);
    }
    setBor(null);
    setPick(false);
  };

  const guardar = async () => {
    if (lineas.length === 0) return Alert.alert('Sin líneas', 'Agrega al menos un artículo.');
    setGuardando(true);
    try {
      const nombre = proveedor.trim();
      const proveedorId = nombre ? await buscarOCrearProveedor(nombre) : null;
      await insertarCompraDetallada({ fecha, proveedor: nombre || null, proveedor_id: proveedorId }, lineas);
      router.back();
      Alert.alert('Compra guardada', 'Los precios de tus materiales quedaron actualizados.');
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  };

  const pres = bor?.material?.presentaciones.find((p) => p.id === bor.presentacionId);
  const importe = bor ? (parseMonto(bor.cantidad) ?? 0) * (parseMonto(bor.precio) ?? 0) : 0;

  return (
    <Pantalla>
      <Stack.Screen
        options={{
          title: 'Compra por materiales',
          headerRight: () => (
            <Pressable onPress={() => router.replace('/registro/compra-foto')} hitSlop={10}>
              <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Foto</Text>
            </Pressable>
          ),
        }}
      />
      <SelectorFecha fecha={fecha} onChange={setFecha} />
      <Campo etiqueta="Proveedor (opcional)" value={proveedor} onChangeText={setProveedor} autoCapitalize="words" />
      {datos.proveedores.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {datos.proveedores.slice(0, 8).map((p) => (
            <Chip key={p.id} etiqueta={p.nombre} activo={p.nombre.toLowerCase() === proveedor.trim().toLowerCase()} onPress={() => setProveedor(p.nombre)} />
          ))}
        </View>
      )}

      <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 6 }}>Artículos</Text>
      {lineas.length === 0 && <Text style={{ color: colores.suave }}>Agrega lo que compraste. Los precios de los materiales actualizan el costo de tus recetas.</Text>}
      {lineas.map((l) => (
        <Tarjeta key={l.clave} onPress={() => Alert.alert('Quitar artículo', l.descripcion, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Quitar', style: 'destructive', onPress: () => setLineas((ls) => ls.filter((x) => x.clave !== l.clave)) }])}>
          <Text style={{ color: colores.texto, fontWeight: '600' }}>{l.descripcion}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.suave }}>{l.precio_unit !== null ? `${l.cantidad} × ${dinero(l.precio_unit)}` : 'Sin material'}</Text>
            <Text style={{ fontWeight: '800', color: colores.marron }}>{dinero(l.importe)}</Text>
          </View>
        </Tarjeta>
      ))}
      <Boton titulo="+ Agregar artículo" variante="secundario" compacto onPress={() => { setQ(''); setBor(null); setPick(true); }} />

      <Tarjeta style={{ backgroundColor: colores.primarioSuave, borderColor: colores.primarioSuave, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '800', color: colores.primarioOscuro }}>Total de la compra</Text>
        <Text style={{ fontWeight: '800', color: colores.primarioOscuro, fontSize: 18 }}>{dinero(total)}</Text>
      </Tarjeta>
      <Boton titulo="Guardar compra" onPress={guardar} cargando={guardando} />

      <Modal visible={pick} animationType="slide" onRequestClose={() => { setBor(null); setPick(false); }}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
          {!bor ? (
            <View style={{ flex: 1, padding: 20, gap: 12 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>¿Qué compraste?</Text>
              <TextInput value={q} onChangeText={setQ} placeholder="Buscar material" placeholderTextColor={colores.ejemplo} style={{ fontFamily: FUENTE.media, backgroundColor: colores.tarjeta, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.m, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 }} />
              <FlatList
                data={lista}
                keyExtractor={(m) => String(m.id)}
                ListEmptyComponent={<Vacio icono="nutrition-outline" texto="No hay materiales con ese nombre." />}
                renderItem={({ item }) => (
                  <Pressable onPress={() => elegir(item)} style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
                    <Text style={{ fontSize: 16, color: colores.texto, fontWeight: '600' }}>{item.nombre}</Text>
                    <Text style={{ color: colores.suave, fontSize: 12 }}>{item.categoria ?? ''}{item.presentaciones.length === 0 ? ' · sin presentaciones' : ''}</Text>
                  </Pressable>
                )}
              />
              <Boton titulo="Otro (sin material)" variante="secundario" onPress={() => setBor({ material: null, presentacionId: null, descripcion: '', cantidad: '1', precio: '' })} />
              <Boton titulo="Cerrar" variante="secundario" onPress={() => setPick(false)} />
            </View>
          ) : (
            <Pantalla>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>{bor.material ? bor.material.nombre : 'Artículo sin material'}</Text>
              {bor.material ? (
                <>
                  {bor.material.presentaciones.length === 0 && <Text style={{ color: colores.peligro }}>Este material no tiene presentaciones. Agrégalas en Materiales y recetas.</Text>}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {bor.material.presentaciones.map((p) => (
                      <Chip key={p.id} etiqueta={p.descripcion} activo={p.id === bor.presentacionId} onPress={() => setBor({ ...bor, presentacionId: p.id })} />
                    ))}
                  </View>
                  <Campo etiqueta={`Cantidad de presentaciones${pres ? ` (cada una: ${pres.cantidad_base} ${bor.material.unidad_base})` : ''}`} value={bor.cantidad} onChangeText={(t) => setBor({ ...bor, cantidad: t })} keyboardType="decimal-pad" />
                  <Campo etiqueta="Precio por presentación ($)" value={bor.precio} onChangeText={(t) => setBor({ ...bor, precio: t })} keyboardType="decimal-pad" />
                  <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Importe: {dinero(importe)}</Text>
                </>
              ) : (
                <>
                  <Campo etiqueta="Descripción" value={bor.descripcion} onChangeText={(t) => setBor({ ...bor, descripcion: t })} />
                  <Campo etiqueta="Importe ($)" value={bor.precio} onChangeText={(t) => setBor({ ...bor, precio: t })} keyboardType="decimal-pad" />
                </>
              )}
              <Boton titulo="Agregar a la compra" onPress={agregar} />
              <Boton titulo="Volver" variante="secundario" onPress={() => setBor(null)} />
            </Pantalla>
          )}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}
