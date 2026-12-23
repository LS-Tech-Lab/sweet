import { createContext, useContext } from 'react';
import { Text as TextoRN, StyleSheet, TextProps } from 'react-native';

/** Familias de la letra Figtree (en Android cada grosor es un archivo distinto). */
export const FUENTE = {
  normal: 'Figtree_400Regular',
  media: 'Figtree_500Medium',
  seminegrita: 'Figtree_600SemiBold',
  negrita: 'Figtree_700Bold',
  extranegrita: 'Figtree_800ExtraBold',
} as const;

const POR_PESO: Record<string, string> = {
  '400': FUENTE.normal, normal: FUENTE.normal,
  '500': FUENTE.media,
  '600': FUENTE.seminegrita,
  '700': FUENTE.negrita, bold: FUENTE.negrita,
  '800': FUENTE.extranegrita, '900': FUENTE.extranegrita,
};

// Un texto anidado sin grosor propio hereda el del texto que lo contiene.
const PesoPadre = createContext<string>('400');

/** Reemplaza al Text de React Native: aplica Figtree según el `fontWeight` del estilo, sin tocar el resto del código. */
export function Text({ style, children, ...resto }: TextProps) {
  const { fontWeight, ...plano } = (StyleSheet.flatten(style) ?? {}) as Record<string, any>;
  const heredado = useContext(PesoPadre);
  const peso = String(fontWeight ?? heredado);
  return (
    <PesoPadre.Provider value={peso}>
      <TextoRN {...resto} style={[{ fontFamily: POR_PESO[peso] ?? FUENTE.normal }, plano]}>
        {children}
      </TextoRN>
    </PesoPadre.Provider>
  );
}
