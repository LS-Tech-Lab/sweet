import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { Text } from '../src/components/Texto';
import { Boton } from '../src/components/Boton';
import { Campo } from '../src/components/Campo';
import { Pantalla } from '../src/components/Pantalla';
import { Seccion } from '../src/components/Seccion';
import { Tarjeta } from '../src/components/Tarjeta';
import { ConfigNube } from '../src/config/nube';
import { useCargar } from '../src/hooks/useCargar';
import { useEstadoSync } from '../src/hooks/useEstadoSync';
import { Descarte, borrarDescartes, leerDescartes } from '../src/services/conectorPowerSync';
import { cargarConfig, cerrarSesion, conectarSync, configCompleta, crearCuenta, guardarConfig, iniciarSesion, obtenerSesion } from '../src/services/nube';
import { colores } from '../src/theme';

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Sincronizacion() {
  const estado = useEstadoSync();
  const { datos, recargar } = useCargar(
    async () => ({ config: await cargarConfig(), sesion: await obtenerSesion(), descartes: await leerDescartes() }),
    { config: { supabaseUrl: '', supabaseAnonKey: '', powersyncUrl: '' } as ConfigNube, sesion: null as Awaited<ReturnType<typeof obtenerSesion>>, descartes: [] as Descarte[] }
  );
  const [cfg, setCfg] = useState<ConfigNube>(datos.config);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [verConexion, setVerConexion] = useState(false);
  useEffect(() => setCfg(datos.config), [datos.config]);

  const listaConfig = configCompleta(datos.config);
  const ejecutar = async (f: () => Promise<void>) => {
    setOcupado(true);
    try {
      await f();
    } catch (e) {
      Alert.alert('No se pudo completar', msg(e));
    } finally {
      setOcupado(false);
      recargar();
    }
  };

  const estadoTexto = !listaConfig
    ? 'Sin configurar: la app funciona solo en este teléfono.'
    : !datos.sesion
      ? 'Configurada. Falta iniciar sesión.'
      : estado.error
        ? `Error: ${estado.error}`
        : estado.subiendo || estado.bajando
          ? 'Sincronizando…'
          : estado.conectado
            ? estado.sincronizadoAlgunaVez
              ? 'Al día'
              : 'Conectado, esperando los primeros datos…'
            : estado.conectando
              ? 'Conectando…'
              : 'Sin conexión (los cambios se guardan y se envían al volver el internet).';

  return (
    <Pantalla>
      <Seccion titulo="Estado">
        <Tarjeta>
          <Text style={{ fontSize: 17, fontWeight: '800', color: estado.error ? colores.peligro : colores.texto }}>{estadoTexto}</Text>
          {estado.ultimaSync && <Text style={{ color: colores.suave, fontSize: 12 }}>Última sincronización: {format(estado.ultimaSync, "d 'de' MMM yyyy, HH:mm", { locale: es })}</Text>}
          {datos.sesion && <Text style={{ color: colores.suave, fontSize: 12 }}>Cuenta: {datos.sesion.user.email}</Text>}
        </Tarjeta>
        {datos.sesion && listaConfig && <Boton titulo="Reintentar conexión" variante="secundario" compacto onPress={() => ejecutar(async () => void (await conectarSync()))} cargando={ocupado} />}
      </Seccion>

      {!listaConfig || verConexion ? (
      <Seccion titulo="1 · Conexión a la nube">
        <Text style={{ color: colores.suave }}>Los 3 datos salen de tu proyecto de Supabase y de tu instancia de PowerSync. Se guardan solo en este teléfono.</Text>
        <Campo etiqueta="Dirección de Supabase (URL)" value={cfg.supabaseUrl} onChangeText={(t) => setCfg({ ...cfg, supabaseUrl: t })} autoCapitalize="none" autoCorrect={false} placeholder="https://xxxx.supabase.co" />
        <Campo etiqueta="Clave pública de Supabase (anon key)" value={cfg.supabaseAnonKey} onChangeText={(t) => setCfg({ ...cfg, supabaseAnonKey: t })} autoCapitalize="none" autoCorrect={false} placeholder="eyJ…" />
        <Campo etiqueta="Dirección de PowerSync (URL)" value={cfg.powersyncUrl} onChangeText={(t) => setCfg({ ...cfg, powersyncUrl: t })} autoCapitalize="none" autoCorrect={false} placeholder="https://xxxx.powersync.journeyapps.com" />
        <Boton titulo="Guardar conexión" variante="secundario" onPress={() => ejecutar(async () => { await guardarConfig(cfg); Alert.alert('Guardado', 'Ahora inicia sesión.'); })} cargando={ocupado} />
      </Seccion>
      ) : (
        <Boton titulo="Avanzado: datos de conexión" variante="secundario" onPress={() => setVerConexion(true)} />
      )}

      <Seccion titulo="2 · Cuenta">
        {datos.sesion ? (
          <Boton titulo="Cerrar sesión (los datos del teléfono no se borran)" variante="peligro" onPress={() => ejecutar(cerrarSesion)} cargando={ocupado} />
        ) : (
          <>
            <Text style={{ color: colores.suave }}>Usa la MISMA cuenta en todos los dispositivos. En el primero, crea la cuenta; en los demás, inicia sesión.</Text>
            <Campo etiqueta="Correo" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
            <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry autoCapitalize="none" />
            <Boton titulo="Iniciar sesión" onPress={() => ejecutar(() => iniciarSesion(email, clave))} cargando={ocupado} deshabilitado={!listaConfig} />
            <Boton
              titulo="Crear cuenta (primer dispositivo)"
              variante="secundario"
              deshabilitado={!listaConfig}
              onPress={() =>
                ejecutar(async () => {
                  const r = await crearCuenta(email, clave);
                  if (r.requiereConfirmacion) Alert.alert('Confirma tu correo', 'Te enviamos un enlace. Ábrelo y luego toca "Iniciar sesión".');
                })
              }
            />
          </>
        )}
      </Seccion>

      {datos.descartes.length > 0 && (
        <Seccion titulo="Cambios que la nube rechazó" detalle={String(datos.descartes.length)}>
          <Text style={{ color: colores.suave, fontSize: 12 }}>Se descartaron para no bloquear la sincronización (por ejemplo, datos que ya no existían). Si falta algo, revísalo.</Text>
          {datos.descartes.slice(0, 5).map((d, i) => (
            <Tarjeta key={i}>
              <Text style={{ color: colores.texto, fontWeight: '600' }}>{d.tabla} · {d.operacion}</Text>
              <Text style={{ color: colores.suave, fontSize: 12 }}>{d.codigo} · {d.mensaje}</Text>
            </Tarjeta>
          ))}
          <Boton titulo="Limpiar lista" variante="secundario" compacto onPress={() => ejecutar(borrarDescartes)} />
        </Seccion>
      )}
    </Pantalla>
  );
}
