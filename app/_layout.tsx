import 'react-native-url-polyfill/auto';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold, useFonts } from '@expo-google-fonts/figtree';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { MargenInferior } from '../src/components/MargenInferior';
import { Text } from '../src/components/Texto';
import { getDb, huboMigracion } from '../src/db/database';
import { configurarNotificaciones, pedirPermisos } from '../src/services/notificaciones';
import { reconciliarRecordatorios } from '../src/services/recordatoriosEncargo';
import { inicializarRecordatorioRespaldo } from '../src/services/respaldoRecordatorio';
import { iniciarNube } from '../src/services/nube';
import { actualizarTasaAuto, cargarTasa } from '../src/services/tasa';
import { FUENTE } from '../src/components/Texto';
import { colores } from '../src/theme';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: colores.fondo }}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: colores.texto }}>Algo salió mal</Text>
      <Text style={{ color: colores.suave }}>{error.message}</Text>
      <Text onPress={retry} style={{ color: colores.primario, fontWeight: '700' }}>
        Reintentar
      </Text>
    </View>
  );
}

export default function RootLayout() {
  const router = useRouter();
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const respuesta = Notifications.useLastNotificationResponse();
  const [fuentesListas, errorFuentes] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold });

  useEffect(() => {
    getDb()
      .then(async () => {
        // Tras migrar desde la base anterior, las notificaciones viejas apuntan a ids que ya no existen: se cancelan
        // y se reprograman con los ids nuevos.
        if (huboMigracion()) await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
        await cargarTasa().catch(() => {});
        setListo(true);
        reconciliarRecordatorios().catch(() => {});
        iniciarNube().catch(() => {}); // sincronización (si hay cuenta configurada)
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    // Notificaciones: canal Android + permiso + aviso semanal de respaldo. Si falla, la app sigue funcionando.
    configurarNotificaciones()
      .then(() => pedirPermisos())
      .then(async (ok) => {
        if (ok) {
          await getDb();
          await inicializarRecordatorioRespaldo();
        }
      })
      .catch(() => {});
  }, []);

  // Tasa en Bs: se actualiza sola al abrir la app y al volver a ella (si la última consulta tiene más de 6 h).
  useEffect(() => {
    if (!listo) return;
    actualizarTasaAuto().catch(() => {});
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') {
        actualizarTasaAuto().catch(() => {});
        reconciliarRecordatorios().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [listo]);

  // Tocar una notificación: abre el encargo, o Ajustes si es el aviso de respaldo.
  useEffect(() => {
    if (!listo || !respuesta) return;
    if (respuesta.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const data = respuesta.notification.request.content.data;
    if (typeof data?.encargoId === 'string') router.push(`/encargo/${data.encargoId}`);
    else if (data?.ir === 'ajustes') router.push('/ajustes');
  }, [listo, respuesta, router]);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colores.fondo }}>
        <Text style={{ color: colores.peligro }}>No se pudo abrir la base de datos: {error}</Text>
      </View>
    );
  }
  if (!listo || (!fuentesListas && !errorFuentes)) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colores.fondo }}>
        <ActivityIndicator color={colores.primario} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenLayout={({ children, route }) => (route.name === '(tabs)' ? <>{children}</> : <MargenInferior>{children}</MargenInferior>)}
        screenOptions={{
          headerStyle: { backgroundColor: colores.fondo },
          headerTintColor: colores.marron,
          headerTitleStyle: { fontFamily: FUENTE.negrita, fontSize: 18, color: colores.texto },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colores.fondo },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="encargo/nuevo" options={{ title: 'Nuevo encargo' }} />
        <Stack.Screen name="encargo/[id]" options={{ title: 'Encargo' }} />
        <Stack.Screen name="encargo/editar/[id]" options={{ title: 'Editar encargo' }} />
        <Stack.Screen name="cliente/nuevo" options={{ title: 'Nuevo cliente' }} />
        <Stack.Screen name="cliente/[id]" options={{ title: 'Cliente' }} />
        <Stack.Screen name="cliente/editar/[id]" options={{ title: 'Editar cliente' }} />
        <Stack.Screen name="catalogo/index" options={{ title: 'Catálogo' }} />
        <Stack.Screen name="catalogo/nuevo" options={{ title: 'Nuevo producto' }} />
        <Stack.Screen name="catalogo/editar/[id]" options={{ title: 'Editar producto' }} />
        <Stack.Screen name="costeo/index" options={{ title: 'Materiales y recetas' }} />
        <Stack.Screen name="costeo/material" options={{ title: 'Material' }} />
        <Stack.Screen name="costeo/receta" options={{ title: 'Receta' }} />
        <Stack.Screen name="movimiento" options={{ title: 'Movimiento' }} />
        <Stack.Screen name="resumen" options={{ title: 'Resumen mensual' }} />
        <Stack.Screen name="sync" options={{ title: 'Sincronización' }} />
        <Stack.Screen name="registro/pago" options={{ title: 'Registrar pago' }} />
        <Stack.Screen name="registro/compra" options={{ title: 'Nueva compra' }} />
        <Stack.Screen name="registro/compra-detallada" options={{ title: 'Compra por materiales' }} />
        <Stack.Screen name="registro/compra-foto" options={{ title: 'Compra por foto' }} />
        <Stack.Screen name="registro/gasto" options={{ title: 'Nuevo gasto' }} />
      </Stack>
    </>
  );
}
