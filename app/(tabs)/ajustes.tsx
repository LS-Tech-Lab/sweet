import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Switch, View } from 'react-native';
import { Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Chip } from '../../src/components/Chip';
import { Pantalla } from '../../src/components/Pantalla';
import { Seccion } from '../../src/components/Seccion';
import { Tarjeta } from '../../src/components/Tarjeta';
import { obtenerAjuste } from '../../src/db/repos/ajustes';
import { useCargar } from '../../src/hooks/useCargar';
import {
  ConfigFactura,
  MODELO_GEMINI_DEFECTO,
  cargarConfigFactura,
  guardarApiKeyGemini,
  guardarModeloGemini,
} from '../../src/services/facturaIA';
import { pedirPermisos, permisosConcedidos, programarNotificacion } from '../../src/services/notificaciones';
import { aplicarRespaldo, exportarRespaldo, leerRespaldoDeArchivo, resumenRespaldo } from '../../src/services/respaldo';
import {
  activarRecordatorioRespaldo,
  desactivarRecordatorioRespaldo,
  recordatorioRespaldoActivo,
} from '../../src/services/respaldoRecordatorio';
import { EstadoTasa, actualizarTasaAuto, cargarTasa, establecerModo, guardarTasaManual } from '../../src/services/tasa';
import { colores } from '../../src/theme';
import { formatoEs } from '../../src/utils/moneda';
import { parseMonto } from '../../src/utils/validacion';

const TASA_VACIA: EstadoTasa = { tasa: null, fecha: null, modo: 'auto', fuente: 'oficial', fechaFuente: null };
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Ajustes() {
  const router = useRouter();
  const { datos, recargar } = useCargar(
    async () => ({
      permisos: await permisosConcedidos().catch(() => false),
      semanal: await recordatorioRespaldoActivo().catch(() => false),
      ultimo: await obtenerAjuste('ultimo_respaldo').catch(() => null),
      tasa: await cargarTasa().catch(() => TASA_VACIA),
      factura: await cargarConfigFactura().catch(() => ({ apiKey: '', modelo: MODELO_GEMINI_DEFECTO } as ConfigFactura)),
    }),
    {
      permisos: false,
      semanal: false,
      ultimo: null as string | null,
      tasa: TASA_VACIA,
      factura: { apiKey: '', modelo: MODELO_GEMINI_DEFECTO } as ConfigFactura,
    }
  );
  const [ocupado, setOcupado] = useState<null | 'exportar' | 'importar'>(null);
  const [tasaTxt, setTasaTxt] = useState('');
  const [actualizando, setActualizando] = useState(false);
  const [errorTasa, setErrorTasa] = useState<string | null>(null);
  const [geminiKey, setGeminiKey] = useState('');
  const [geminiModelo, setGeminiModelo] = useState(MODELO_GEMINI_DEFECTO);
  const [verAvanzadoFactura, setVerAvanzadoFactura] = useState(false);

  useEffect(() => {
    setTasaTxt(datos.tasa.tasa ? String(datos.tasa.tasa) : '');
  }, [datos.tasa.tasa]);

  useEffect(() => {
    setGeminiKey(datos.factura.apiKey);
    setGeminiModelo(datos.factura.modelo);
  }, [datos.factura.apiKey, datos.factura.modelo]);

  const activar = async () => {
    const ok = await pedirPermisos().catch(() => false);
    if (!ok) {
      Alert.alert('Notificaciones desactivadas', 'Actívalas en los ajustes del teléfono.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
      ]);
    }
    recargar();
  };

  const probar = async () => {
    try {
      if (!(await pedirPermisos())) return activar();
      await programarNotificacion(new Date(Date.now() + 5000), 'Prueba', 'Las notificaciones funcionan correctamente.', {});
      Alert.alert('Prueba programada', 'Llegará en unos 5 segundos. Puedes cerrar la app para probar.');
    } catch (e) {
      Alert.alert('No se pudo programar', msg(e));
    }
  };

  const cambiarSemanal = async (valor: boolean) => {
    try {
      if (valor) {
        if (!(await activarRecordatorioRespaldo())) return activar();
      } else {
        await desactivarRecordatorioRespaldo();
      }
    } catch (e) {
      Alert.alert('No se pudo cambiar', msg(e));
    }
    recargar();
  };

  const actualizarAhora = async () => {
    setActualizando(true);
    const r = await actualizarTasaAuto(true);
    setErrorTasa(r.error);
    setActualizando(false);
    recargar();
  };

  const cambiarModo = async (modo: 'auto' | 'manual') => {
    await establecerModo(modo);
    if (modo === 'auto') await actualizarAhora();
    else recargar();
  };

  const cambiarFuente = async (fuente: 'oficial' | 'paralelo') => {
    await establecerModo('auto', fuente);
    await actualizarAhora();
  };

  const guardarManual = async () => {
    const t = parseMonto(tasaTxt);
    if (tasaTxt.trim() === '') {
      await guardarTasaManual(null);
      Alert.alert('Tasa eliminada', 'Ya no se mostrarán equivalentes en bolívares.');
    } else if (t === null || t <= 0) {
      return Alert.alert('Tasa inválida', 'Escribe cuántos bolívares equivalen a $1 (ej. 45,50).');
    } else {
      await guardarTasaManual(t);
      Alert.alert('Tasa guardada', `$1 = Bs ${t}. Verás los equivalentes en bolívares.`);
    }
    recargar();
  };

  const exportar = async () => {
    setOcupado('exportar');
    try {
      await exportarRespaldo();
      recargar();
    } catch (e) {
      Alert.alert('No se pudo guardar la copia', msg(e));
    } finally {
      setOcupado(null);
    }
  };

  const importar = async () => {
    setOcupado('importar');
    try {
      const r = await leerRespaldoDeArchivo();
      setOcupado(null);
      if (!r) return;
      Alert.alert(
        'Recuperar una copia',
        `Contiene: ${resumenRespaldo(r)}.\n\nEsto REEMPLAZARÁ todos los datos actuales de la app (las fotos de referencia no van en la copia y se borrarán). Si no estás seguro, guarda una copia antes.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Reemplazar',
            style: 'destructive',
            onPress: async () => {
              setOcupado('importar');
              try {
                await aplicarRespaldo(r);
                Alert.alert('Copia recuperada', `Se restauró: ${resumenRespaldo(r)}.`);
                recargar();
              } catch (e) {
                Alert.alert('No se pudo recuperar', `${msg(e)}\n\nTus datos actuales no se modificaron.`);
              } finally {
                setOcupado(null);
              }
            },
          },
        ]
      );
    } catch (e) {
      setOcupado(null);
      Alert.alert('Archivo no válido', msg(e));
    }
  };

  return (
    <Pantalla>
      <Seccion titulo="Negocio">
        <Boton titulo="Catálogo de productos" variante="secundario" onPress={() => router.push('/catalogo')} />
        <Boton titulo="Materiales y recetas" variante="secundario" onPress={() => router.push('/costeo')} />
      </Seccion>

      <Seccion titulo="Moneda">
        <Text style={{ color: colores.suave }}>
          Muestra el equivalente en bolívares junto a los montos en $. En modo automático la tasa se actualiza sola desde DolarApi (BCV o paralelo) cuando hay internet; sin conexión se usa la última guardada.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Chip etiqueta="Automática" activo={datos.tasa.modo === 'auto'} onPress={() => cambiarModo('auto')} />
          <Chip etiqueta="Manual" activo={datos.tasa.modo === 'manual'} onPress={() => cambiarModo('manual')} />
        </View>
        {datos.tasa.modo === 'auto' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Chip etiqueta="BCV (oficial)" activo={datos.tasa.fuente === 'oficial'} onPress={() => cambiarFuente('oficial')} />
              <Chip etiqueta="Paralelo" activo={datos.tasa.fuente === 'paralelo'} onPress={() => cambiarFuente('paralelo')} />
            </View>
            <Tarjeta>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colores.texto }}>
                {datos.tasa.tasa ? `Bs ${formatoEs(datos.tasa.tasa)} por $1` : 'Aún sin tasa'}
              </Text>
              {datos.tasa.fechaFuente && (
                <Text style={{ color: colores.suave, fontSize: 12 }}>
                  Valor publicado el {format(new Date(datos.tasa.fechaFuente), "d 'de' MMM yyyy", { locale: es })}
                </Text>
              )}
              {datos.tasa.fecha && (
                <Text style={{ color: colores.suave, fontSize: 12 }}>
                  Última consulta: {format(new Date(datos.tasa.fecha), "d 'de' MMM yyyy, HH:mm", { locale: es })}
                </Text>
              )}
              {!!errorTasa && <Text style={{ color: colores.peligro, fontSize: 12 }}>{errorTasa} Se usa la última tasa guardada.</Text>}
            </Tarjeta>
            <Boton titulo="Actualizar ahora" variante="secundario" onPress={actualizarAhora} cargando={actualizando} />
          </>
        ) : (
          <>
            <Campo etiqueta="Bolívares por $1" value={tasaTxt} onChangeText={setTasaTxt} keyboardType="decimal-pad" placeholder="Ej: 45.50" />
            {datos.tasa.fecha && (
              <Text style={{ color: colores.suave, fontSize: 12 }}>
                Guardada: {format(new Date(datos.tasa.fecha), "d 'de' MMM yyyy, HH:mm", { locale: es })}
              </Text>
            )}
            <Boton titulo="Guardar tasa" variante="secundario" onPress={guardarManual} />
          </>
        )}
      </Seccion>

      <Seccion titulo="Copia de seguridad">
        <Text style={{ color: colores.suave }}>
          Guarda una copia de tus datos fuera del teléfono (Drive, correo, etc.). Recuperarla reemplaza todo lo actual. Las fotos de referencia no van en la copia.
        </Text>
        <Text style={{ color: colores.texto, fontWeight: '600' }}>
          Última copia: {datos.ultimo ? format(new Date(datos.ultimo), "d 'de' MMM yyyy, HH:mm", { locale: es }) : 'nunca'}
        </Text>
        <Tarjeta style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, color: colores.texto }}>Recordarme cada domingo (6 p. m.) guardar una copia</Text>
          <Switch value={datos.semanal} onValueChange={cambiarSemanal} trackColor={{ true: colores.primario, false: colores.borde }} thumbColor="#FFFFFF" />
        </Tarjeta>
        <Boton titulo="Guardar copia de mis datos" onPress={exportar} cargando={ocupado === 'exportar'} deshabilitado={ocupado !== null} />
        <Boton titulo="Recuperar una copia" variante="secundario" onPress={importar} cargando={ocupado === 'importar'} deshabilitado={ocupado !== null} />
      </Seccion>

      <Seccion titulo="Notificaciones">
        <Tarjeta>
          <Text style={{ color: colores.texto }}>
            Estado:{' '}
            <Text style={{ fontWeight: '700', color: datos.permisos ? colores.exito : colores.peligro }}>
              {datos.permisos ? 'Activadas' : 'Desactivadas'}
            </Text>
          </Text>
        </Tarjeta>
        {!datos.permisos && <Boton titulo="Activar notificaciones" onPress={activar} />}
        <Boton titulo="Enviar notificación de prueba" variante="secundario" onPress={probar} />
      </Seccion>

      <Seccion titulo="Otros teléfonos">
        <Boton titulo="Sincronización entre dispositivos" variante="secundario" onPress={() => router.push('/sync')} />
      </Seccion>

      <Seccion titulo="Lectura de facturas">
        <Text style={{ color: colores.suave }}>
          Usa tu clave gratuita de Google (Gemini) para leer compras desde una foto. Se guarda solo en este teléfono.
        </Text>
        <Tarjeta>
          <Text style={{ color: colores.texto }}>
            Estado:{' '}
            <Text style={{ fontWeight: '700', color: datos.factura.apiKey ? colores.exito : colores.suave }}>
              {datos.factura.apiKey ? 'Lista para leer facturas' : 'Sin configurar'}
            </Text>
          </Text>
        </Tarjeta>
        <Campo
          etiqueta="Clave de Gemini"
          value={geminiKey}
          onChangeText={setGeminiKey}
          placeholder="AIza..."
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        {verAvanzadoFactura ? (
          <Campo
            etiqueta="Modelo (avanzado)"
            value={geminiModelo}
            onChangeText={setGeminiModelo}
            placeholder={MODELO_GEMINI_DEFECTO}
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : (
          <Boton titulo="Avanzado: modelo de lectura" variante="secundario" compacto onPress={() => setVerAvanzadoFactura(true)} />
        )}
        <Boton
          titulo="Guardar clave de facturas"
          variante="secundario"
          onPress={async () => {
            await guardarApiKeyGemini(geminiKey);
            await guardarModeloGemini(geminiModelo);
            recargar();
            Alert.alert('Guardado', geminiKey.trim() ? 'Ya puedes registrar compras por foto.' : 'Se quitó la clave de facturas.');
          }}
        />
        <Boton
          titulo="Abrir Google AI Studio"
          variante="secundario"
          compacto
          onPress={() => Linking.openURL('https://aistudio.google.com/apikey').catch(() => {})}
        />
      </Seccion>

      <Seccion titulo="Acerca de">
        <Tarjeta>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.suave }}>Sweet Mila's · versión</Text>
            <Text style={{ color: colores.texto, fontWeight: '600' }}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>
          </View>
        </Tarjeta>
      </Seccion>
    </Pantalla>
  );
}
