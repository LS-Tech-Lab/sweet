import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Linking, Modal, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { SelectorFecha } from '../../src/components/SelectorFecha';
import { Tarjeta } from '../../src/components/Tarjeta';
import { FUENTE, Text } from '../../src/components/Texto';
import { Vacio } from '../../src/components/Vacio';
import { guardarAliasMaterial, listarAliasMateriales } from '../../src/db/repos/alias';
import { insertarCompraDetallada } from '../../src/db/repos/compras';
import { MaterialLista, listarMateriales } from '../../src/db/repos/materiales';
import { buscarOCrearProveedor, listarProveedores } from '../../src/db/repos/proveedores';
import { useCargar } from '../../src/hooks/useCargar';
import { analizarFacturaConGemini, cargarConfigFactura, guardarApiKeyGemini } from '../../src/services/facturaIA';
import {
  AliasMaterial,
  LineaRevision,
  MonedaFactura,
  buscarCoincidencia,
  convertirMontoAUsd,
  normalizarTextoFactura,
  prepararCompraDesdeFactura,
} from '../../src/services/facturaNucleo';
import { cargarTasa } from '../../src/services/tasa';
import { colores, radio } from '../../src/theme';
import { Proveedor } from '../../src/types';
import { hoyISO } from '../../src/utils/fechas';
import { dinero, formatoEs } from '../../src/utils/moneda';
import { parseMonto } from '../../src/utils/validacion';

interface LineaUI {
  clave: string;
  textoOriginal: string;
  materialId: string | null;
  presentacionId: string | null;
  fuenteMatch: 'alias' | 'nombre' | 'manual' | null;
  cantidadTxt: string;
  precioUnitTxt: string;
  recordarAlias: boolean;
}

const fmtNumeroInput = (n: number | null) => {
  if (n === null || !Number.isFinite(n) || n <= 0) return '';
  return String(Math.round(n * 100) / 100);
};

const fmtMoneda = (monto: number, moneda: MonedaFactura) => (moneda === 'VES' ? `Bs ${formatoEs(monto)}` : dinero(monto));

export default function CompraPorFoto() {
  const router = useRouter();
  const { datos, recargar } = useCargar(
    async () => {
      const [materiales, proveedores, aliases, cfg, tasa] = await Promise.all([
        listarMateriales(),
        listarProveedores(),
        listarAliasMateriales(),
        cargarConfigFactura(),
        cargarTasa(),
      ]);
      return { materiales, proveedores, aliases, tieneClave: !!cfg.apiKey, tasaApp: tasa.tasa };
    },
    {
      materiales: [] as MaterialLista[],
      proveedores: [] as Proveedor[],
      aliases: [] as AliasMaterial[],
      tieneClave: false,
      tasaApp: null as number | null,
    }
  );

  const [claveInput, setClaveInput] = useState('');
  const [guardandoClave, setGuardandoClave] = useState(false);

  const [fase, setFase] = useState<'elegir' | 'leyendo' | 'revisar'>('elegir');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [verFoto, setVerFoto] = useState(false);

  const [proveedor, setProveedor] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [moneda, setMoneda] = useState<MonedaFactura>('USD');
  const [tasaTxt, setTasaTxt] = useState('');
  const [totalDetectado, setTotalDetectado] = useState<number | null>(null);
  const [notasFactura, setNotasFactura] = useState<string | null>(null);
  const [lineas, setLineas] = useState<LineaUI[]>([]);
  const [guardando, setGuardando] = useState(false);

  // Selector de material para una línea
  const [claveEditando, setClaveEditando] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [materialElegido, setMaterialElegido] = useState<MaterialLista | null>(null);

  const guardarClave = async () => {
    const limpia = claveInput.trim();
    if (!limpia) return Alert.alert('Falta la clave', 'Pega la clave que copiaste de Google AI Studio.');
    setGuardandoClave(true);
    try {
      await guardarApiKeyGemini(limpia);
      setClaveInput('');
      await recargar();
    } finally {
      setGuardandoClave(false);
    }
  };

  const procesarImagen = async (origen: 'camara' | 'galeria') => {
    try {
      if (origen === 'camara') {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) {
          return Alert.alert('Permiso necesario', 'Activa el permiso de cámara en los ajustes del teléfono para tomar foto de la factura.');
        }
      }
      const r =
        origen === 'camara'
          ? await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
      if (r.canceled || !r.assets?.length) return;

      const asset = r.assets[0];
      if (!asset.base64) {
        return Alert.alert('No se pudo cargar la foto', 'Intenta elegir o tomar la foto de nuevo.');
      }

      setFotoUri(asset.uri);
      setFase('leyendo');

      const factura = await analizarFacturaConGemini(asset.base64, asset.mimeType ?? 'image/jpeg');
      setProveedor(factura.proveedor ?? '');
      setFecha(factura.fecha ?? hoyISO());
      setMoneda(factura.moneda);
      if (factura.tasa_detectada) setTasaTxt(fmtNumeroInput(factura.tasa_detectada));
      else if (datos.tasaApp) setTasaTxt(fmtNumeroInput(datos.tasaApp));
      setTotalDetectado(factura.total);
      setNotasFactura(factura.notas);

      const ahora = Date.now();
      const nuevas: LineaUI[] = factura.lineas.map((l, idx) => {
        const match = buscarCoincidencia(l.texto, datos.aliases, datos.materiales);
        return {
          clave: `f${ahora}-${idx}`,
          textoOriginal: l.texto,
          materialId: match?.material_id ?? null,
          presentacionId: match?.presentacion_id ?? null,
          fuenteMatch: match?.fuente ?? null,
          cantidadTxt: String(l.cantidad),
          precioUnitTxt: fmtNumeroInput(l.precio_unit ?? (l.importe !== null ? l.importe / l.cantidad : null)),
          recordarAlias: match?.fuente === 'nombre',
        };
      });
      setLineas(nuevas);
      setFase('revisar');

      if (nuevas.length === 0) {
        Alert.alert(
          'No encontré artículos',
          factura.notas || 'La foto no parece legible. Puedes agregar los artículos a mano o probar con otra foto más clara.'
        );
      }
    } catch (e) {
      setFase('elegir');
      Alert.alert('No se pudo leer la factura', e instanceof Error ? e.message : String(e));
    }
  };

  const cambiarLinea = (clave: string, parcial: Partial<LineaUI>) =>
    setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...parcial } : l)));

  const agregarLineaManual = () => {
    setLineas((ls) => [
      ...ls,
      {
        clave: `m${Date.now()}`,
        textoOriginal: '',
        materialId: null,
        presentacionId: null,
        fuenteMatch: null,
        cantidadTxt: '1',
        precioUnitTxt: '',
        recordarAlias: true,
      },
    ]);
  };

  const abrirSelector = (clave: string) => {
    setClaveEditando(clave);
    setBusqueda('');
    setMaterialElegido(null);
  };

  const cerrarSelector = () => {
    setClaveEditando(null);
    setMaterialElegido(null);
  };

  const confirmarMaterial = (mat: MaterialLista | null, presId: string | null) => {
    if (!claveEditando) return;
    const actual = lineas.find((l) => l.clave === claveEditando);
    const distinto = mat && actual ? normalizarTextoFactura(actual.textoOriginal) !== normalizarTextoFactura(mat.nombre) : false;
    cambiarLinea(claveEditando, {
      materialId: mat?.id ?? null,
      presentacionId: presId,
      fuenteMatch: mat ? 'manual' : null,
      recordarAlias: Boolean(mat && distinto),
    });
    cerrarSelector();
  };

  const tasaNum = moneda === 'VES' ? parseMonto(tasaTxt) : null;
  const tasaValida = moneda === 'USD' || (tasaNum !== null && tasaNum > 0);

  const subtotalLinea = (l: LineaUI) => {
    const c = parseMonto(l.cantidadTxt);
    const p = parseMonto(l.precioUnitTxt);
    if (c === null || p === null || c <= 0 || p <= 0) return 0;
    return Math.round(c * p * 100) / 100;
  };

  const sumaOriginal = Math.round(lineas.reduce((s, l) => s + subtotalLinea(l), 0) * 100) / 100;
  const totalUsdVista = tasaValida ? convertirMontoAUsd(sumaOriginal, moneda, tasaNum) : null;
  const tolerancia = moneda === 'VES' ? Math.max(5, (totalDetectado ?? 0) * 0.02) : Math.max(0.05, (totalDetectado ?? 0) * 0.02);
  const hayDiferenciaTotal = totalDetectado !== null && sumaOriginal > 0 && Math.abs(totalDetectado - sumaOriginal) > tolerancia;

  const guardarCompra = async () => {
    if (lineas.length === 0) return Alert.alert('Sin artículos', 'Agrega al menos un artículo para guardar.');
    if (!tasaValida) {
      return Alert.alert('Falta la tasa', 'Escribe cuántos bolívares equivalen a $1 para convertir la factura.');
    }

    const revision: LineaRevision[] = [];
    for (const l of lineas) {
      const desc = l.textoOriginal.trim();
      const mat = l.materialId ? datos.materiales.find((m) => m.id === l.materialId) : null;
      if (!desc && !mat) {
        return Alert.alert('Falta un nombre', 'Escribe el nombre del artículo o elige un material.');
      }
      const c = parseMonto(l.cantidadTxt);
      const p = parseMonto(l.precioUnitTxt);
      if (c === null || c <= 0 || p === null || p <= 0) {
        return Alert.alert('Datos incompletos', `Revisa cantidad y precio de "${desc || mat?.nombre || 'artículo'}".`);
      }
      if (mat && mat.presentaciones.length > 0 && !l.presentacionId) {
        return Alert.alert('Falta presentación', `Elige la presentación de "${mat.nombre}".`);
      }
      revision.push({
        clave: l.clave,
        textoOriginal: desc || mat?.nombre || 'Artículo',
        material_id: l.materialId,
        presentacion_id: l.presentacionId,
        cantidad: c,
        precio_unit: p,
        importe: Math.round(c * p * 100) / 100,
        recordarAlias: l.recordarAlias,
      });
    }

    setGuardando(true);
    try {
      const preparada = prepararCompraDesdeFactura(revision, moneda, tasaNum, datos.materiales, datos.aliases);
      const nombreProv = proveedor.trim();
      const proveedorId = nombreProv ? await buscarOCrearProveedor(nombreProv) : null;
      await insertarCompraDetallada(
        {
          fecha,
          proveedor: nombreProv || null,
          proveedor_id: proveedorId,
          moneda: preparada.moneda,
          tasa_bs: preparada.tasa_bs,
          origen: 'foto_factura',
        },
        preparada.lineas
      );

      for (const a of preparada.aliases) {
        await guardarAliasMaterial(a.texto, a.material_id, a.presentacion_id).catch(() => {});
      }

      const vinculados = preparada.lineas.filter((l) => l.material_id !== null).length;
      const detalle =
        vinculados > 0
          ? `Total: ${dinero(preparada.totalUsd)}. Se actualizaron ${vinculados} material(es)${preparada.aliases.length > 0 ? ' y se recordaron sus nombres para la próxima factura' : ''}.`
          : `Total: ${dinero(preparada.totalUsd)}.`;
      router.back();
      Alert.alert('Compra guardada', detalle);
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  };

  const materialesFiltrados = datos.materiales.filter((m) =>
    normalizarTextoFactura(m.nombre).includes(normalizarTextoFactura(busqueda))
  );

  const lineaEditando = claveEditando ? lineas.find((l) => l.clave === claveEditando) ?? null : null;

  return (
    <Pantalla>
      <Stack.Screen options={{ title: 'Compra por foto' }} />

      {!datos.tieneClave ? (
        <>
          <Tarjeta style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="sparkles-outline" size={24} color={colores.primario} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto, flex: 1 }}>Activa la lectura de facturas</Text>
            </View>
            <Text style={{ color: colores.suave, lineHeight: 20 }}>
              La app usa tu clave gratuita de Google (Gemini) para leer el texto de la foto. Solo la configuras una vez y queda guardada en este teléfono.
            </Text>
            <Text style={{ color: colores.texto, fontSize: 13, lineHeight: 20 }}>
              1. Abre aistudio.google.com y entra con tu cuenta de Google.{'\n'}
              2. Toca "Get API key" → "Create API key" y copia el código.{'\n'}
              3. Pégalo abajo y toca Guardar.
            </Text>
            <Pressable onPress={() => Linking.openURL('https://aistudio.google.com/apikey').catch(() => {})} hitSlop={8}>
              <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Abrir Google AI Studio</Text>
            </Pressable>
            <Campo
              etiqueta="Clave de Gemini"
              value={claveInput}
              onChangeText={setClaveInput}
              placeholder="AIza..."
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />
            <Boton titulo="Guardar clave" onPress={guardarClave} cargando={guardandoClave} />
          </Tarjeta>
          <Boton titulo="Registrar por materiales sin foto" variante="secundario" onPress={() => router.replace('/registro/compra-detallada')} />
        </>
      ) : fase === 'elegir' ? (
        <>
          <Tarjeta style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="receipt-outline" size={26} color={colores.primario} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto, flex: 1 }}>Sube la foto de tu factura</Text>
            </View>
            <Text style={{ color: colores.suave, lineHeight: 20 }}>
              La app detecta proveedor, fecha, moneda (Bs o $) y cada artículo para que solo revises y guardes.
            </Text>
            <Text style={{ color: colores.suave, fontSize: 13 }}>
              Consejo: toma la foto de frente, con buena luz y sin cortar el total. Necesitas internet solo mientras se lee la foto.
            </Text>
          </Tarjeta>
          <Boton titulo="Tomar foto de la factura" onPress={() => procesarImagen('camara')} />
          <Boton titulo="Elegir foto de la galería" variante="secundario" onPress={() => procesarImagen('galeria')} />
          <Boton titulo="Cambiar clave en Ajustes" variante="secundario" compacto onPress={() => router.push('/ajustes')} />
        </>
      ) : fase === 'leyendo' ? (
        <Tarjeta style={{ alignItems: 'center', paddingVertical: 28, gap: 14 }}>
          {fotoUri && (
            <Image source={{ uri: fotoUri }} style={{ width: 120, height: 150, borderRadius: radio.m, backgroundColor: colores.fondoSuave }} resizeMode="cover" />
          )}
          <ActivityIndicator size="large" color={colores.primario} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>Leyendo la factura…</Text>
          <Text style={{ color: colores.suave, textAlign: 'center' }}>Esto tarda unos segundos. Luego podrás revisar y corregir todo antes de guardar.</Text>
        </Tarjeta>
      ) : (
        <>
          {fotoUri && (
            <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => setVerFoto(true)}>
                <Image source={{ uri: fotoUri }} style={{ width: 58, height: 74, borderRadius: radio.s, backgroundColor: colores.fondoSuave }} resizeMode="cover" />
              </Pressable>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontWeight: '700', color: colores.texto }}>Revisa los datos leídos</Text>
                <Pressable onPress={() => setVerFoto(true)} hitSlop={6}>
                  <Text style={{ color: colores.primarioOscuro, fontSize: 13, fontWeight: '600' }}>Toca la foto para verla en grande</Text>
                </Pressable>
              </View>
              <Pressable onPress={() => setFase('elegir')} hitSlop={10}>
                <Text style={{ color: colores.suave, fontWeight: '600', fontSize: 13 }}>Otra foto</Text>
              </Pressable>
            </Tarjeta>
          )}

          {!!notasFactura && (
            <Tarjeta style={{ backgroundColor: colores.ambarSuave, borderColor: colores.ambarSuave }}>
              <Text style={{ color: colores.ambar, fontSize: 13, fontWeight: '600' }}>Nota de la factura: {notasFactura}</Text>
            </Tarjeta>
          )}

          <SelectorFecha fecha={fecha} onChange={setFecha} />
          <Campo etiqueta="Proveedor (opcional)" value={proveedor} onChangeText={setProveedor} autoCapitalize="words" />
          {datos.proveedores.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {datos.proveedores.slice(0, 6).map((p) => (
                <Chip key={p.id} etiqueta={p.nombre} activo={p.nombre.toLowerCase() === proveedor.trim().toLowerCase()} onPress={() => setProveedor(p.nombre)} />
              ))}
            </View>
          )}

          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600', marginTop: 4 }}>Moneda de la factura</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip etiqueta="Dólares ($)" activo={moneda === 'USD'} onPress={() => setMoneda('USD')} />
            <Chip etiqueta="Bolívares (Bs)" activo={moneda === 'VES'} onPress={() => setMoneda('VES')} />
          </View>
          {moneda === 'VES' && (
            <Tarjeta style={{ gap: 8 }}>
              <Campo
                etiqueta="Tasa de cambio (Bs por $1)"
                value={tasaTxt}
                onChangeText={setTasaTxt}
                keyboardType="decimal-pad"
                placeholder="Ej: 45.50"
                error={!tasaValida ? 'Escribe una tasa mayor a 0 para convertir a dólares.' : undefined}
              />
              <Text style={{ color: colores.suave, fontSize: 12 }}>
                Caja y el costo de tus recetas se guardan en $. Aquí se convierte solo con esta tasa.
              </Text>
            </Tarjeta>
          )}

          <Text style={{ fontSize: 16, fontWeight: '800', color: colores.texto, marginTop: 6 }}>
            Artículos ({lineas.length})
          </Text>

          {lineas.length === 0 && (
            <Text style={{ color: colores.suave }}>No hay artículos. Toca "+ Agregar artículo" o vuelve a tomar otra foto.</Text>
          )}

          {lineas.map((l) => {
            const mat = l.materialId ? datos.materiales.find((m) => m.id === l.materialId) ?? null : null;
            const pres = mat && l.presentacionId ? mat.presentaciones.find((p) => p.id === l.presentacionId) ?? null : null;
            const sub = subtotalLinea(l);
            const subUsd = tasaValida && sub > 0 ? convertirMontoAUsd(sub, moneda, tasaNum) : null;
            const nombreDistinto = mat && normalizarTextoFactura(l.textoOriginal) !== normalizarTextoFactura(mat.nombre);

            return (
              <Tarjeta key={l.clave} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Campo
                      etiqueta="En la factura dice"
                      value={l.textoOriginal}
                      onChangeText={(t) => cambiarLinea(l.clave, { textoOriginal: t })}
                      placeholder="Nombre del artículo"
                    />
                  </View>
                  <Pressable
                    onPress={() =>
                      Alert.alert('Quitar artículo', l.textoOriginal || '¿Quitar esta fila?', [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Quitar', style: 'destructive', onPress: () => setLineas((ls) => ls.filter((x) => x.clave !== l.clave)) },
                      ])
                    }
                    style={{ marginTop: 22, padding: 10 }}
                    hitSlop={8}
                  >
                    <Ionicons name="trash-outline" size={20} color={colores.peligro} />
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => abrirSelector(l.clave)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: radio.m,
                    backgroundColor: mat ? colores.exitoSuave : colores.ambarSuave,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: mat ? colores.exito : colores.ambar }}>
                      {mat ? `✓ ${mat.nombre}${pres ? ` (${pres.descripcion})` : ''}` : 'Sin vincular a un material'}
                    </Text>
                    {mat && l.fuenteMatch === 'alias' && (
                      <Text style={{ fontSize: 11, color: colores.exito }}>Recordado de una factura anterior</Text>
                    )}
                    {!mat && (
                      <Text style={{ fontSize: 11, color: colores.ambar }}>Toca aquí para actualizar el costo de tus recetas</Text>
                    )}
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: mat ? colores.exito : colores.ambar }}>
                    {mat ? 'Cambiar' : 'Elegir'}
                  </Text>
                </Pressable>

                {mat && nombreDistinto && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    <Chip
                      etiqueta={l.recordarAlias ? 'Recordar este nombre ✓' : 'No recordar este nombre'}
                      activo={l.recordarAlias}
                      onPress={() => cambiarLinea(l.clave, { recordarAlias: !l.recordarAlias })}
                    />
                  </View>
                )}

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Campo
                      etiqueta="Cantidad"
                      value={l.cantidadTxt}
                      onChangeText={(t) => cambiarLinea(l.clave, { cantidadTxt: t })}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Campo
                      etiqueta={moneda === 'VES' ? 'Precio unit. (Bs)' : 'Precio unit. ($)'}
                      value={l.precioUnitTxt}
                      onChangeText={(t) => cambiarLinea(l.clave, { precioUnitTxt: t })}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colores.suave, fontSize: 13 }}>Subtotal</Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontWeight: '800', color: colores.marron }}>{fmtMoneda(sub, moneda)}</Text>
                    {moneda === 'VES' && subUsd !== null && (
                      <Text style={{ fontSize: 12, color: colores.suave }}>≈ {dinero(subUsd)}</Text>
                    )}
                  </View>
                </View>
              </Tarjeta>
            );
          })}

          <Boton titulo="+ Agregar artículo" variante="secundario" compacto onPress={agregarLineaManual} />

          {hayDiferenciaTotal && totalDetectado !== null && (
            <Tarjeta style={{ backgroundColor: colores.ambarSuave, borderColor: colores.ambarSuave }}>
              <Text style={{ color: colores.ambar, fontSize: 13, fontWeight: '600' }}>
                La factura indica {fmtMoneda(totalDetectado, moneda)}, pero los artículos suman {fmtMoneda(sumaOriginal, moneda)}. Revisa si falta algún artículo o si hay IVA/descuento.
              </Text>
            </Tarjeta>
          )}

          <Tarjeta style={{ backgroundColor: colores.primarioSuave, borderColor: colores.primarioSuave, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontWeight: '800', color: colores.primarioOscuro }}>Total a guardar</Text>
              <Text style={{ fontWeight: '800', color: colores.primarioOscuro, fontSize: 20 }}>
                {totalUsdVista !== null ? dinero(totalUsdVista) : '—'}
              </Text>
            </View>
            {moneda === 'VES' && (
              <Text style={{ color: colores.primarioOscuro, fontSize: 13, textAlign: 'right' }}>
                Original en factura: {fmtMoneda(sumaOriginal, 'VES')}
              </Text>
            )}
          </Tarjeta>

          <Boton titulo="Guardar compra" onPress={guardarCompra} cargando={guardando} />
        </>
      )}

      {/* Modal para ampliar la foto */}
      <Modal visible={verFoto} animationType="fade" onRequestClose={() => setVerFoto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center' }}>
          {fotoUri && <Image source={{ uri: fotoUri }} style={{ flex: 1 }} resizeMode="contain" />}
          <View style={{ padding: 16 }}>
            <Boton titulo="Cerrar foto" variante="secundario" onPress={() => setVerFoto(false)} />
          </View>
        </SafeAreaView>
      </Modal>

      {/* Modal para vincular un artículo con un material y presentación */}
      <Modal visible={claveEditando !== null} animationType="slide" onRequestClose={cerrarSelector}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
          {!materialElegido ? (
            <View style={{ flex: 1, padding: 20, gap: 12 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>¿Qué material es?</Text>
              {lineaEditando?.textoOriginal ? (
                <Text style={{ color: colores.suave }}>En la factura: "{lineaEditando.textoOriginal}"</Text>
              ) : null}
              <TextInput
                value={busqueda}
                onChangeText={setBusqueda}
                placeholder="Buscar material"
                placeholderTextColor={colores.ejemplo}
                style={{
                  fontFamily: FUENTE.media,
                  backgroundColor: colores.tarjeta,
                  borderWidth: 1.5,
                  borderColor: colores.borde,
                  borderRadius: radio.m,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  fontSize: 16,
                  color: colores.texto,
                }}
              />
              <FlatList
                data={materialesFiltrados}
                keyExtractor={(m) => String(m.id)}
                ListEmptyComponent={<Vacio icono="nutrition-outline" texto="No hay materiales con ese nombre." />}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      if (item.presentaciones.length <= 1) {
                        confirmarMaterial(item, item.presentaciones[0]?.id ?? null);
                      } else {
                        setMaterialElegido(item);
                      }
                    }}
                    style={{ paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colores.borde }}
                  >
                    <Text style={{ fontSize: 16, color: colores.texto, fontWeight: '600' }}>{item.nombre}</Text>
                    <Text style={{ color: colores.suave, fontSize: 12 }}>
                      {item.categoria ?? ''}{item.presentaciones.length > 0 ? ` · ${item.presentaciones.map((p) => p.descripcion).join(', ')}` : ' · sin presentaciones'}
                    </Text>
                  </Pressable>
                )}
              />
              <Boton titulo="Dejar sin material" variante="secundario" onPress={() => confirmarMaterial(null, null)} />
              <Boton titulo="Cerrar" variante="secundario" onPress={cerrarSelector} />
            </View>
          ) : (
            <Pantalla>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colores.texto }}>{materialElegido.nombre}</Text>
              <Text style={{ color: colores.suave }}>¿Qué presentación compraste?</Text>
              <View style={{ gap: 10, marginTop: 6 }}>
                {materialElegido.presentaciones.map((p) => (
                  <Tarjeta key={p.id} onPress={() => confirmarMaterial(materialElegido, p.id)}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colores.texto }}>{p.descripcion}</Text>
                    <Text style={{ color: colores.suave, fontSize: 13 }}>
                      Trae {p.cantidad_base} {materialElegido.unidad_base}
                    </Text>
                  </Tarjeta>
                ))}
              </View>
              <Boton titulo="Volver" variante="secundario" onPress={() => setMaterialElegido(null)} />
            </Pantalla>
          )}
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}
