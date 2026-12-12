import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { ColorValue } from 'react-native';
import { colores } from '../../src/theme';

const icono =
  (nombre: keyof typeof Ionicons.glyphMap) =>
  ({ color, size }: { color: ColorValue; size: number }) =>
    <Ionicons name={nombre} color={color as string} size={size} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colores.primario,
        tabBarInactiveTintColor: colores.suave,
        headerStyle: { backgroundColor: colores.fondo },
        headerShadowVisible: false,
        headerTintColor: colores.texto,
        tabBarStyle: { backgroundColor: colores.tarjeta, borderTopColor: colores.borde },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: icono('today-outline') }} />
      <Tabs.Screen name="encargos" options={{ title: 'Encargos', tabBarIcon: icono('list-outline') }} />
      <Tabs.Screen name="clientes" options={{ title: 'Clientes', tabBarIcon: icono('people-outline') }} />
      <Tabs.Screen name="caja" options={{ title: 'Caja', tabBarIcon: icono('cash-outline') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: icono('settings-outline') }} />
    </Tabs>
  );
}
