import { Pressable } from 'react-native';
import { colores } from '../theme';
import { Text } from './Texto';

/** Botón de acción principal: pastilla rosa con texto, abajo a la derecha. */
export function BotonFlotante({ etiqueta, onPress }: { etiqueta: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={etiqueta}
      style={({ pressed }) => ({
        position: 'absolute',
        right: 16,
        bottom: 16,
        backgroundColor: colores.primario,
        borderRadius: 26,
        paddingHorizontal: 20,
        paddingVertical: 13,
        elevation: 4,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: colores.primarioTexto, fontSize: 15, fontWeight: '700' }}>{etiqueta}</Text>
    </Pressable>
  );
}
