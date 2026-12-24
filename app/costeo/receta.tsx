import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Modal, Pressable, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FUENTE, Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Bs } from '../../src/components/Bs';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { Tarjeta } from '../../src/components/Tarjeta';
import { Vacio } from '../../src/components/Vacio';
import { listarCategorias } from '../../src/db/repos/categorias';
import { MaterialLista, listarMateriales } from '../../src/db/repos/materiales';
import { CosteoGlobal, LineaInput, RecetaLista, costearTodas, eliminarReceta, guardarReceta, listarLineas, listarRecetas, obtenerReceta } from '../../src/db/repos/recetas';
import { useCargar } from '../../src/hooks/useCargar';
import { Contexto, aUnidadBase, calcularReceta, unidadesDeEntrada } from '../../src/services/costeo';
import { colores, radio } from '../../src/theme';
import { Categoria, Receta, UnidadBase, UnidadMedida } from '../../src/types';
import { dinero } from '../../src/utils/moneda';
import { parseMonto, vacioANull } from '../../src/utils/validacion';

interface Linea {
  clave: string;
  componente: string;
  tipo: 'base' | 'opcional';
  material_id: string | null;
  subreceta_id: string | null;
  nombre: string;
  unidad_base: UnidadBase | null;
  cantidad: number; // en unidad base (o nº de tandas si es sub-receta)
  incluido: boolean;
  nota: string | null;
}
interface Cargado {
  receta: Receta | null;
  lineas: Linea[];
  categorias: Categoria[];
  materiales: MaterialLista[];
  recetas: RecetaLista[];
  costeo: CosteoGlobal;
}
interface Borrador extends Linea {
  cantidadTxt: string;
  unidadSel: UnidadMedida;
  indice: number | null; // null = línea nueva
}

const pct = (x: number) => String(Math.round(x * 10000) / 100);
const ET_UNIDAD: Record<UnidadBase, UnidadMedida> = { g: 'g', ml: 'ml', un: 'unidad' };

function Editor({ receta, lineas: lineasIniciales, categorias, materiales, recetas, costeo }: Cargado) {
  const router = useRouter();
  const [nombre, setNombre] = useState(receta?.nombre ?? '');
  const [categoriaId, setCategoriaId] = useState<string | null>(receta?.categoria_id ?? null);
  const [presentacion, setPresentacion] = useState(receta?.presentacion ?? '');
  const [rendimiento, setRendimiento] = useState(receta?.rendimiento_und ? String(receta.rendimiento_und) : '');
  const [manoObra, setManoObra] = useState(receta ? pct(receta.pct_mano_obra) : '100');
  const [gas, setGas] = useState(receta ? pct(receta.pct_gas) : '30');
  const [mant, setMant] = useState(receta ? pct(receta.pct_mantenimiento) : '30');
  const [factor, setFactor] = useState(receta ? String(receta.factor_precio) : '1.3');
  const [precioVenta, setPrecioVenta] = useState(receta?.precio_venta ? String(receta.precio_venta) : '');
  const [alergenos, setAlergenos] = useState(receta?.alergenos ?? '');
  const [notas, setNotas] = useState(receta?.notas ?? '');
  const [lineas, setLineas] = useState<Linea[]>(lineasIniciales);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const [pick, setPick] = useState<null | 'material' | 'sub'>(null);
  const [busca, setBusca] = useState('');
  const [bor, setBor] = useState<Borrador | null>(null);

  /* ---------- cálculo en vivo ---------- */
  const num = (t: string, def = 0) => parseMonto(t) ?? def;
  const params = {
    pct_mano_obra: num(manoObra) / 100,
    pct_gas: num(gas) / 100,
    pct_mantenimiento: num(mant) / 100,
    factor_precio: num(factor, 1),
    rendimiento_und: num(rendimiento) > 0 ? num(rendimiento) : null,
    precio_venta: num(precioVenta) > 0 ? num(precioVenta) : null,
  };
  const ctx: Contexto = { costoMaterial: costeo.ctx.costoMaterial, receta: (id) => (id === receta?.id ? undefined : costeo.ctx.receta(id)) };
  const calc = calcularReceta(params, lineas.map((l) => ({ material_id: l.material_id, subreceta_id: l.subreceta_id, cantidad: l.cantidad, incluido_en_costo: l.incluido })), ctx, receta?.id);
  const costoLinea = (l: Linea): number | null => {
    if (l.material_id !== null) {
      const c = ctx.costoMaterial(l.material_id);
      return c === null ? null : c * l.cantidad;
    }
    const sub = l.subreceta_id !== null ? ctx.receta(l.subreceta_id) : undefined;
    return sub ? calcularReceta(sub.params, sub.lineas, ctx, l.subreceta_id ?? undefined).materiales * l.cantidad : null;
  };
  const sinPrecio = lineas.filter((l) => l.incluido && l.material_id !== null && ctx.costoMaterial(l.material_id) === null).map((l) => l.nombre);
  const componentes = [...new Set(lineas.map((l) => l.componente))];

  /* ---------- líneas ---------- */
  const abrirMaterial = (m: MaterialLista) =>
    setBor({ clave: `n${Date.now()}`, componente: componentes[componentes.length - 1] ?? 'Receta', tipo: 'base', material_id: m.id, subreceta_id: null, nombre: m.nombre, unidad_base: m.unidad_base, cantidad: 0, incluido: true, nota: null, cantidadTxt: '', unidadSel: ET_UNIDAD[m.unidad_base], indice: null });
  const abrirSub = (r: RecetaLista) =>
    setBor({ clave: `n${Date.now()}`, componente: 'Relleno', tipo: 'base', material_id: null, subreceta_id: r.id, nombre: r.nombre, unidad_base: null, cantidad: 0, incluido: true, nota: null, cantidadTxt: '1', unidadSel: 'unidad', indice: null });
  const editar = (i: number) => {
    const l = lineas[i];
    setBor({ ...l, cantidadTxt: String(l.cantidad), unidadSel: l.unidad_base ? ET_UNIDAD[l.unidad_base] : 'unidad', indice: i });
  };
  const guardarLinea = () => {
    if (!bor) return;
    const c = parseMonto(bor.cantidadTxt);
    if (c === null || c <= 0) return Alert.alert('Cantidad inválida', 'Escribe una cantidad mayor a 0.');
    const cantidad = bor.material_id !== null ? aUnidadBase(c, bor.unidadSel) : c;
    const l: Linea = { clave: bor.clave, componente: bor.componente.trim() || 'Receta', tipo: bor.tipo, material_id: bor.material_id, subreceta_id: bor.subreceta_id, nombre: bor.nombre, unidad_base: bor.unidad_base, cantidad, incluido: bor.incluido, nota: vacioANull(bor.nota ?? '') };
    setLineas((ls) => (bor.indice === null ? [...ls, l] : ls.map((x, i) => (i === bor.indice ? l : x))));
    setBor(null);
    setPick(null);
  };

  /* ---------- guardar / eliminar ---------- */
  const guardar = async () => {
    const e: Record<string, string> = {};
    if (nombre.trim() === '') e.nombre = 'Escribe el nombre de la receta';
    if (parseMonto(factor) === null || num(factor) <= 0) e.factor = 'Debe ser mayor a 0';
    for (const [k, t] of [['mo', manoObra], ['gas', gas], ['mant', mant]] as const) if (parseMonto(t) === null) e[k] = 'Valor inválido';
    if (rendimiento.trim() !== '' && parseMonto(rendimiento) === null) e.rend = 'Valor inválido';
    if (precioVenta.trim() !== '' && parseMonto(precioVenta) === null) e.precio = 'Monto inválido';
    if (lineas.length === 0) e.lineas = 'Agrega al menos un material';
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    setGuardando(true);
    try {
      const entrada: LineaInput[] = lineas.map((l) => ({ componente: l.componente, tipo: l.tipo, material_id: l.material_id, subreceta_id: l.subreceta_id, cantidad: l.cantidad, incluido_en_costo: l.incluido, nota: l.nota }));
      await guardarReceta(
        { nombre: nombre.trim(), categoria_id: categoriaId, presentacion: vacioANull(presentacion), rendimiento_und: params.rendimiento_und, pct_mano_obra: params.pct_mano_obra, pct_gas: params.pct_gas, pct_mantenimiento: params.pct_mantenimiento, factor_precio: params.factor_precio, precio_venta: params.precio_venta, alergenos: vacioANull(alergenos), notas: vacioANull(notas), activa: 1 },
        entrada,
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
            Alert.alert('No se puede eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  const filtrados = pick === 'material' ? materiales.filter((m) => m.entra_costeo === 1 && m.nombre.toLowerCase().includes(busca.trim().toLowerCase())) : recetas.filter((r) => r.id !== receta?.id && r.nombre.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <Pantalla>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} placeholder="Ej: Bizcocho de vainilla" />
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Categoría</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {categorias.map((c) => (
          <Chip key={c.id} etiqueta={c.nombre} activo={c.id === categoriaId} onPress={() => setCategoriaId(c.id === categoriaId ? null : c.id)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Campo etiqueta="Presentación" value={presentacion} onChangeText={setPresentacion} placeholder="Ej: 1 kg" /></View>
        <View style={{ flex: 1 }}><Campo etiqueta="Rinde (unidades)" value={rendimiento} onChangeText={setRendimiento} keyboardType="decimal-pad" error={errores.rend} /></View>
      </View>

      <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 6 }}>Materiales</Text>
      {lineas.length === 0 && <Text style={{ color: colores.suave }}>Aún no agregas materiales.</Text>}
      {componentes.map((comp) => (
        <Tarjeta key={comp}>
          <Text style={{ fontWeight: '800', color: colores.primarioOscuro }}>{comp}</Text>
          {lineas.map((l, i) =>
            l.componente !== comp ? null : (
              <Pressable key={l.clave} onPress={() => editar(i)} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, opacity: l.incluido ? 1 : 0.5 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colores.texto }}>{l.subreceta_id !== null ? `${l.cantidad} × ` : `${l.cantidad} ${l.unidad_base} · `}{l.nombre}</Text>
                  <Text style={{ color: colores.suave, fontSize: 11 }}>{l.tipo === 'opcional' ? 'Opcional' : 'Base'}{l.incluido ? '' : ' · fuera del costo'}</Text>
                </View>
                {(() => {
                  const c = costoLinea(l);
                  return <Text style={{ fontWeight: '700', color: c === null ? colores.peligro : colores.marron }}>{c === null ? 'sin precio' : dinero(c)}</Text>;
                })()}
              </Pressable>
            )
          )}
        </Tarjeta>
      ))}
      {!!errores.lineas && <Text style={{ color: colores.peligro, fontSize: 12 }}>{errores.lineas}</Text>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Boton titulo="+ Material" variante="secundario" compacto onPress={() => { setBusca(''); setPick('material'); }} /></View>
        <View style={{ flex: 1 }}><Boton titulo="+ Sub-receta" variante="secundario" compacto onPress={() => { setBusca(''); setPick('sub'); }} /></View>
      </View>

      <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 6 }}>Costos y precio</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Campo etiqueta="Mano de obra (%)" value={manoObra} onChangeText={setManoObra} keyboardType="decimal-pad" error={errores.mo} /></View>
        <View style={{ flex: 1 }}><Campo etiqueta="Gas (%)" value={gas} onChangeText={setGas} keyboardType="decimal-pad" error={errores.gas} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Campo etiqueta="Mantenimiento (%)" value={mant} onChangeText={setMant} keyboardType="decimal-pad" error={errores.mant} /></View>
        <View style={{ flex: 1 }}><Campo etiqueta="Factor de precio (×)" value={factor} onChangeText={setFactor} keyboardType="decimal-pad" error={errores.factor} /></View>
      </View>
      <Text style={{ color: colores.suave, fontSize: 12 }}>Los % se aplican sobre el costo de los materiales. Precio sugerido = costo total × factor.</Text>
      <Campo etiqueta="Tu precio de venta por unidad (opcional)" value={precioVenta} onChangeText={setPrecioVenta} keyboardType="decimal-pad" error={errores.precio} placeholder="0" />

      <Tarjeta style={{ backgroundColor: colores.primarioSuave, borderColor: colores.primarioSuave }}>
        <Text style={{ color: colores.suave, fontWeight: '600' }}>Costeo</Text>
        {([['Materiales', calc.materiales], ['Mano de obra', calc.manoObra], ['Indirectos (gas y mantenimiento)', calc.indirectos]] as const).map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.texto }}>{k}</Text>
            <Text style={{ fontWeight: '600', color: colores.texto }}>{dinero(v)}</Text>
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colores.texto, fontWeight: '800' }}>Costo total</Text>
          <Text style={{ fontWeight: '800', color: colores.texto }}>{dinero(calc.total)}</Text>
        </View>
        {calc.costoPorUnidad !== null && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.texto }}>Costo por unidad</Text>
            <Text style={{ fontWeight: '600', color: colores.texto }}>{dinero(calc.costoPorUnidad)}</Text>
          </View>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text style={{ color: colores.primarioOscuro, fontWeight: '800' }}>Precio sugerido</Text>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontWeight: '800', color: colores.primarioOscuro, fontSize: 18 }}>{dinero(calc.precioSugerido)}</Text>
            <Bs monto={calc.precioSugerido} />
            {calc.precioPorUnidad !== null && <Text style={{ fontSize: 12, color: colores.primarioOscuro }}>{dinero(calc.precioPorUnidad)} por unidad</Text>}
          </View>
        </View>
        {calc.margenReal !== null && (
          <Text style={{ color: calc.margenReal < 0 ? colores.peligro : colores.exito, fontWeight: '700' }}>Con tu precio de venta ganas {calc.margenReal.toFixed(0)}% por unidad</Text>
        )}
        {calc.estado === 'Ciclo' && <Text style={{ color: colores.peligro, fontWeight: '700' }}>Hay un ciclo de sub-recetas.</Text>}
        {sinPrecio.length > 0 && (
          <Text style={{ color: colores.peligro, fontSize: 12 }}>Incompleta: sin precio → {[...new Set(sinPrecio)].join(', ')}. Registra una compra o un precio de referencia.</Text>
        )}
      </Tarjeta>

      <Campo etiqueta="Alérgenos (opcional)" value={alergenos} onChangeText={setAlergenos} placeholder="Ej: gluten, lácteos, huevo" />
      <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar receta" onPress={guardar} cargando={guardando} />
      {receta && <Boton titulo="Eliminar receta" variante="peligro" onPress={eliminar} />}

      {/* elegir material o sub-receta */}
      <Modal visible={pick !== null && bor === null} animationType="slide" onRequestClose={() => setPick(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>{pick === 'material' ? 'Elige un material' : 'Elige una sub-receta'}</Text>
          <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar" placeholderTextColor={colores.ejemplo} style={{ fontFamily: FUENTE.media, backgroundColor: colores.tarjeta, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.m, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 }} />
          <FlatList
            data={filtrados as (MaterialLista | RecetaLista)[]}
            keyExtractor={(x) => String(x.id)}
            ListEmptyComponent={<Vacio icono="search-outline" texto={pick === 'material' ? 'No hay materiales. Créalos en Materiales y recetas.' : 'No hay otras recetas.'} />}
            renderItem={({ item }) => (
              <Pressable onPress={() => (pick === 'material' ? abrirMaterial(item as MaterialLista) : abrirSub(item as RecetaLista))} style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colores.borde }}>
                <Text style={{ fontSize: 16, color: colores.texto, fontWeight: '600' }}>{item.nombre}</Text>
                <Text style={{ color: colores.suave, fontSize: 12 }}>{(item as MaterialLista).categoria ?? ''}</Text>
              </Pressable>
            )}
          />
          <Boton titulo="Cerrar" variante="secundario" onPress={() => setPick(null)} />
        </SafeAreaView>
      </Modal>

      {/* detalle de la línea */}
      <Modal visible={bor !== null} animationType="slide" onRequestClose={() => setBor(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
          {bor && (
            <Pantalla>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>{bor.nombre}</Text>
              <Campo etiqueta={bor.material_id !== null ? 'Cantidad en la receta' : 'Tandas de la sub-receta (ej. 0.5 = media)'} value={bor.cantidadTxt} onChangeText={(t) => setBor({ ...bor, cantidadTxt: t })} keyboardType="decimal-pad" autoFocus />
              {bor.unidad_base && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {unidadesDeEntrada(bor.unidad_base).map((u) => (
                    <Chip key={u} etiqueta={u} activo={u === bor.unidadSel} onPress={() => setBor({ ...bor, unidadSel: u })} />
                  ))}
                </View>
              )}
              <Campo etiqueta="Componente (parte de la receta)" value={bor.componente} onChangeText={(t) => setBor({ ...bor, componente: t })} placeholder="Receta, Relleno, Cobertura…" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[...new Set([...componentes, 'Receta', 'Relleno', 'Cobertura'])].map((c) => (
                  <Chip key={c} etiqueta={c} activo={c === bor.componente} onPress={() => setBor({ ...bor, componente: c })} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip etiqueta="Base" activo={bor.tipo === 'base'} onPress={() => setBor({ ...bor, tipo: 'base' })} />
                <Chip etiqueta="Opcional" activo={bor.tipo === 'opcional'} onPress={() => setBor({ ...bor, tipo: 'opcional' })} />
              </View>
              <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ flex: 1, color: colores.texto }}>Incluir en el costo</Text>
                <Switch value={bor.incluido} onValueChange={(v) => setBor({ ...bor, incluido: v })} trackColor={{ true: colores.primario, false: colores.borde }} thumbColor="#FFFFFF" />
              </Tarjeta>
              <Boton titulo="Guardar línea" onPress={guardarLinea} />
              {bor.indice !== null && (
                <Boton titulo="Quitar de la receta" variante="peligro" onPress={() => { setLineas((ls) => ls.filter((_, i) => i !== bor.indice)); setBor(null); setPick(null); }} />
              )}
              <Boton titulo="Cancelar" variante="secundario" onPress={() => { setBor(null); setPick(null); }} />
            </Pantalla>
          )}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}

export default function PantallaReceta() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { datos, cargando } = useCargar<Cargado | null>(
    async () => {
      const [categorias, materiales, recetas, costeo] = await Promise.all([listarCategorias('receta'), listarMateriales(), listarRecetas(), costearTodas()]);
      const receta = id ? await obtenerReceta(id) : null;
      const lineas: Linea[] = id
        ? (await listarLineas(id)).map((l) => ({ clave: `l${l.id}`, componente: l.componente, tipo: l.tipo, material_id: l.material_id, subreceta_id: l.subreceta_id, nombre: l.material_nombre ?? l.subreceta_nombre ?? '(eliminado)', unidad_base: l.unidad_base, cantidad: l.cantidad, incluido: !!l.incluido_en_costo, nota: l.nota }))
        : [];
      return { receta, lineas, categorias, materiales, recetas, costeo };
    },
    null,
    [id]
  );
  if (cargando || !datos) return null;
  return <Editor {...datos} />;
}
