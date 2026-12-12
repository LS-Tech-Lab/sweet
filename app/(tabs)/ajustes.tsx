import Constants from 'expo-constants';
import { Alert, Linking, Platform, Text, View } from 'react-native';
import { useState } from 'react';
import { Boton } from '../../src/components/Boton';
import { Pantalla } from '../../src/components/Pantalla';
import { Seccion } from '../../src/components/Seccion';
import { Tarjeta } from '../../src/components/Tarjeta';
import { VERSION_ESQUEMA } from '../../src/db/migrations';
import { useCargar } from '../../src/hooks/useCargar';
import { pedirPermisos, permisosConcedidos, programarNotificacion } from '../../src/services/notificaciones';
import { aplicarRespaldo, exportarRespaldo, leerRespaldoDeArchivo, resumenRespaldo } from '../../src/services/respaldo';
import { colores } from '../../src/theme';

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Ajustes() {
  const { datos: permisos, recargar } = useCargar(() => permisosConcedidos().catch(() => false), false);
  const [ocupado, setOcupado] = useState<null | 'exportar' | 'importar'>(null);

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

  const exportar = async () => {
    setOcupado('exportar');
    try {
      await exportarRespaldo();
    } catch (e) {
      Alert.alert('No se pudo exportar', msg(e));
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
        'Importar respaldo',
        `Contiene: ${resumenRespaldo(r)}.\n\nEsto REEMPLAZARÁ todos los datos actuales de la app. Si no estás seguro, exporta un respaldo antes.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Reemplazar',
            style: 'destructive',
            onPress: async () => {
              setOcupado('importar');
              try {
                await aplicarRespaldo(r);
                Alert.alert('Respaldo importado', `Se restauró: ${resumenRespaldo(r)}.`);
              } catch (e) {
                Alert.alert('No se pudo importar', `${msg(e)}\n\nTus datos actuales no se modificaron.`);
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
      <Seccion titulo="Notificaciones">
        <Tarjeta>
          <Text style={{ color: colores.texto }}>
            Estado:{' '}
            <Text style={{ fontWeight: '700', color: permisos ? colores.exito : colores.peligro }}>
              {permisos ? 'Activadas' : 'Desactivadas'}
            </Text>
          </Text>
          {Platform.OS === 'android' && <Text style={{ color: colores.suave, fontSize: 12 }}>Canal: Recordatorios de encargos</Text>}
        </Tarjeta>
        {!permisos && <Boton titulo="Activar notificaciones" onPress={activar} />}
        <Boton titulo="Enviar notificación de prueba" variante="secundario" onPress={probar} />
      </Seccion>

      <Seccion titulo="Respaldo">
        <Text style={{ color: colores.suave }}>
          Exporta todos tus datos a un archivo JSON y guárdalo fuera del teléfono (Drive, correo, etc.). Importar reemplaza todo lo actual.
        </Text>
        <Boton titulo="Exportar respaldo" onPress={exportar} cargando={ocupado === 'exportar'} deshabilitado={ocupado !== null} />
        <Boton titulo="Importar respaldo" variante="secundario" onPress={importar} cargando={ocupado === 'importar'} deshabilitado={ocupado !== null} />
      </Seccion>

      <Seccion titulo="Acerca de">
        <Tarjeta>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.suave }}>Sweet Mila's · versión</Text>
            <Text style={{ color: colores.texto, fontWeight: '600' }}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colores.suave }}>Versión del esquema de datos</Text>
            <Text style={{ color: colores.texto, fontWeight: '600' }}>{VERSION_ESQUEMA}</Text>
          </View>
        </Tarjeta>
      </Seccion>
    </Pantalla>
  );
}
