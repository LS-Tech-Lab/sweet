import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { ColorValue } from 'react-native';
import { EstadoSync } from '../../src/components/EstadoSync';
import { Marca } from '../../src/components/Marca';
import { FUENTE } from '../../src/components/Texto';
import { colores } from '../../src/theme';

const icono =
  (nombre: keyof typeof Ionicons.glyphMap, activo: keyof typeof Ionicons.glyphMap) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) =>
    <Ionicons name={focused ? activo : nombre} color={color as string} size={size} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colores.fondo },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerRight: () => <EstadoSync />,
        headerTitleStyle: { fontFamily: FUENTE.extranegrita, fontSize: 24, color: colores.texto },
        tabBarActiveTintColor: colores.primario,
        tabBarInactiveTintColor: '#8C7B73',
        tabBarLabelStyle: { fontFamily: FUENTE.seminegrita, fontSize: 11 },
        tabBarStyle: { backgroundColor: '#FFFFFF', borderTopColor: colores.borde },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Hoy', headerTitle: () => <Marca />, tabBarIcon: icono('today-outline', 'today') }} />
      <Tabs.Screen name="encargos" options={{ title: 'Encargos', tabBarIcon: icono('list-outline', 'list') }} />
      <Tabs.Screen name="clientes" options={{ title: 'Clientes', tabBarIcon: icono('people-outline', 'people') }} />
      <Tabs.Screen name="caja" options={{ title: 'Caja', tabBarIcon: icono('wallet-outline', 'wallet') }} />
      <Tabs.Screen name="ajustes" options={{ title: 'Ajustes', tabBarIcon: icono('settings-outline', 'settings') }} />
    </Tabs>
  );
}
