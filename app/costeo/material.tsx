import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { Tarjeta } from '../../src/components/Tarjeta';
import { buscarOCrearCategoria, listarCategorias } from '../../src/db/repos/categorias';
import { PresentacionInput, eliminarMaterial, guardarMaterial, obtenerMaterial } from '../../src/db/repos/materiales';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { Categoria, Material, PoliticaCosto, Presentacion, UnidadBase } from '../../src/types';
import { dinero } from '../../src/utils/moneda';
import { etiquetaUnidadBase, precioLegible } from '../../src/utils/materiales';
import { parseMonto, vacioANull } from '../../src/utils/validacion';

interface Cargado {
  material: Material | null;
  presentaciones: Presentacion[];
  costoBase: number | null;
  categorias: Categoria[];
}
interface Fila {
  clave: string;
  id?: string;
  descripcion: string;
  cantidad: string;
  precio: string;
  principal: boolean;
}
const POLITICAS: { v: PoliticaCosto; t: string }[] = [
  { v: 'ultimo', t: 'Último precio' },
  { v: 'promedio3', t: 'Promedio 3 compras' },
  { v: 'maximo', t: 'Máximo 3 compras' },
];

function Formulario({ material, presentaciones, costoBase, categorias: categoriasIniciales }: Cargado) {
  const router = useRouter();
  const [nombre, setNombre] = useState(material?.nombre ?? '');
  const [categorias, setCategorias] = useState(categoriasIniciales);
  const [categoriaId, setCategoriaId] = useState<string | null>(material?.categoria_id ?? null);
  const [nuevaCat, setNuevaCat] = useState<string | null>(null);
  const [unidad, setUnidad] = useState<UnidadBase>(material?.unidad_base ?? 'g');
  const [politica, setPolitica] = useState<PoliticaCosto>(material?.politica_costo ?? 'ultimo');
  const [notas, setNotas] = useState(material?.notas ?? '');
  const [filas, setFilas] = useState<Fila[]>(
    presentaciones.map((p) => ({ clave: `p${p.id}`, id: p.id, descripcion: p.descripcion, cantidad: String(p.cantidad_base), precio: p.precio_ref === null ? '' : String(p.precio_ref), principal: !!p.es_default }))
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const cambiar = (clave: string, parcial: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...parcial } : f)));
  const marcarPrincipal = (clave: string) => setFilas((fs) => fs.map((f) => ({ ...f, principal: f.clave === clave })));

  const agregarCategoria = async () => {
    if (!nuevaCat || nuevaCat.trim() === '') return setNuevaCat(null);
    const idNueva = await buscarOCrearCategoria('material', nuevaCat, 1);
    setCategorias(await listarCategorias('material'));
    setCategoriaId(idNueva);
    setNuevaCat(null);
  };

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (nombre.trim() === '') e.nombre = 'Escribe el nombre';
    const pres: PresentacionInput[] = [];
    for (const f of filas) {
      const c = parseMonto(f.cantidad);
      const p = f.precio.trim() === '' ? null : parseMonto(f.precio);
      if (f.descripcion.trim() === '' || c === null || c <= 0 || (f.precio.trim() !== '' && p === null)) {
        e.pres = 'Cada presentación necesita descripción, cantidad mayor a 0 y un precio válido (o vacío).';
        break;
      }
      pres.push({ id: f.id, descripcion: f.descripcion.trim(), cantidad_base: c, precio_ref: p, es_default: f.principal });
    }
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    setGuardando(true);
    try {
      await guardarMaterial({ nombre: nombre.trim(), categoria_id: categoriaId, unidad_base: unidad, politica_costo: politica, notas: vacioANull(notas) }, pres, material?.id);
      router.back();
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = () =>
    Alert.alert('Eliminar material', `¿Eliminar "${material?.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarMaterial(material!.id);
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
      {material && (
        <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Costo actual: {precioLegible(costoBase, unidad) ?? 'sin precio todavía'}</Text>
      )}

      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Categoría</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {categorias.map((c) => (
          <Chip key={c.id} etiqueta={c.nombre} activo={c.id === categoriaId} onPress={() => setCategoriaId(c.id === categoriaId ? null : c.id)} />
        ))}
        <Chip etiqueta="+ Nueva" activo={nuevaCat !== null} onPress={() => setNuevaCat(nuevaCat === null ? '' : null)} />
      </View>
      {nuevaCat !== null && (
        <View style={{ gap: 8 }}>
          <Campo etiqueta="Nueva categoría" value={nuevaCat} onChangeText={setNuevaCat} autoFocus />
          <Boton titulo="Agregar categoría" variante="secundario" compacto onPress={agregarCategoria} />
        </View>
      )}

      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Unidad base (en la que se mide en las recetas)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['g', 'ml', 'un'] as UnidadBase[]).map((u) => (
          <Chip key={u} etiqueta={etiquetaUnidadBase(u)} activo={u === unidad} onPress={() => setUnidad(u)} />
        ))}
      </View>

      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Cómo calcular su costo</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {POLITICAS.map((p) => (
          <Chip key={p.v} etiqueta={p.t} activo={p.v === politica} onPress={() => setPolitica(p.v)} />
        ))}
      </View>

      <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 8 }}>Presentaciones</Text>
      <Text style={{ color: colores.suave, fontSize: 12 }}>
        Cómo lo compras (ej. "Paquete 1 kg" = 1000 g). El precio de referencia se usa hasta que registres una compra; luego manda la última compra.
      </Text>
      {filas.map((f) => {
        const c = parseMonto(f.cantidad);
        const p = f.precio.trim() === '' ? null : parseMonto(f.precio);
        const vista = c && c > 0 && p !== null ? precioLegible(p / c, unidad) : null;
        return (
          <Tarjeta key={f.clave}>
            <Campo etiqueta="Descripción" value={f.descripcion} onChangeText={(t) => cambiar(f.clave, { descripcion: t })} placeholder="Ej: Paquete 1 kg" />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Campo etiqueta={`Cantidad (${unidad})`} value={f.cantidad} onChangeText={(t) => cambiar(f.clave, { cantidad: t })} keyboardType="decimal-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Campo etiqueta="Precio ref. ($)" value={f.precio} onChangeText={(t) => cambiar(f.clave, { precio: t })} keyboardType="decimal-pad" />
              </View>
            </View>
            {vista && <Text style={{ color: colores.primarioOscuro, fontSize: 12 }}>Equivale a {vista}</Text>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <Chip etiqueta={f.principal ? 'Principal ✓' : 'Hacer principal'} activo={f.principal} onPress={() => marcarPrincipal(f.clave)} />
              <Chip etiqueta="Quitar" activo={false} onPress={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))} />
            </View>
          </Tarjeta>
        );
      })}
      {!!errores.pres && <Text style={{ color: colores.peligro, fontSize: 12 }}>{errores.pres}</Text>}
      <Boton titulo="+ Agregar presentación" variante="secundario" compacto onPress={() => setFilas((fs) => [...fs, { clave: `n${Date.now()}`, descripcion: '', cantidad: '', precio: '', principal: fs.length === 0 }])} />

      <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar material" onPress={guardar} cargando={guardando} />
      {material && <Boton titulo="Eliminar material" variante="peligro" onPress={eliminar} />}
    </Pantalla>
  );
}

export default function PantallaMaterial() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { datos, cargando } = useCargar<Cargado | null>(
    async () => {
      const categorias = await listarCategorias('material');
      const m = id ? await obtenerMaterial(id) : null;
      return { material: m?.material ?? null, presentaciones: m?.presentaciones ?? [], costoBase: m?.costoBase ?? null, categorias };
    },
    null,
    [id]
  );
  if (cargando || !datos) return null;
  return <Formulario {...datos} />;
}
