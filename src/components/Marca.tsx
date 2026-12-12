import { Image, Text, View } from 'react-native';
import { colores } from '../theme';

/** Logotipo para el encabezado: cupcake + "Sweet Mila's" con los colores de la marca. */
export function Marca() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Image source={require('../../assets/cupcake.png')} style={{ width: 34, height: 34 }} resizeMode="contain" />
      <Text style={{ fontSize: 22, fontWeight: '800', color: colores.primario }}>
        Sweet <Text style={{ color: colores.marron }}>Mila's</Text>
      </Text>
    </View>
  );
}
