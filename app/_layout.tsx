import * as Notifications from 'expo-notifications';
import { Stack, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { getDb } from '../src/db/database';
import { configurarNotificaciones, pedirPermisos } from '../src/services/notificaciones';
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

  useEffect(() => {
    getDb()
      .then(() => setListo(true))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
    // Notificaciones: canal Android + permiso. Si falla, la app sigue funcionando.
    configurarNotificaciones()
      .then(() => pedirPermisos())
      .catch(() => {});
  }, []);

  // Tocar una notificación abre el encargo.
  useEffect(() => {
    if (!listo || !respuesta) return;
    if (respuesta.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = respuesta.notification.request.content.data?.encargoId;
    if (typeof id === 'number') router.push(`/encargo/${id}`);
  }, [listo, respuesta, router]);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colores.fondo }}>
        <Text style={{ color: colores.peligro }}>No se pudo abrir la base de datos: {error}</Text>
      </View>
    );
  }
  if (!listo) {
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
        screenOptions={{
          headerStyle: { backgroundColor: colores.fondo },
          headerTintColor: colores.marron,
          headerTitleStyle: { fontWeight: '700', color: colores.texto },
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
        <Stack.Screen name="registro/pago" options={{ title: 'Registrar pago' }} />
        <Stack.Screen name="registro/compra" options={{ title: 'Nueva compra' }} />
        <Stack.Screen name="registro/gasto" options={{ title: 'Nuevo gasto' }} />
      </Stack>
    </>
  );
}
