import { Stack, useRouter } from 'expo-router';
import { Alert, Pressable } from 'react-native';
import { Text } from '../../src/components/Texto';
import { FormularioEgreso } from '../../src/components/FormularioEgreso';
import { insertarCompra } from '../../src/db/repos/compras';
import { colores } from '../../src/theme';

export default function NuevaCompra() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.replace('/registro/compra-detallada')} hitSlop={10}>
              <Text style={{ color: colores.primarioOscuro, fontWeight: '700' }}>Por materiales</Text>
            </Pressable>
          ),
        }}
      />
      <FormularioEgreso
        conProveedor
        onGuardar={async (d) => {
          await insertarCompra(d);
          router.back();
          Alert.alert('Compra guardada');
        }}
      />
    </>
  );
}
