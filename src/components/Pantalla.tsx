import { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { colores } from '../theme';

/** Pantalla con desplazamiento. Fondo gris muy suave para que los recuadros blancos se distingan. */
export function Pantalla({ children, fondo = colores.fondoSuave }: { children: ReactNode; fondo?: string }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: fondo }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}
