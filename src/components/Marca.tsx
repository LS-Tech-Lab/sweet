import { colores } from '../theme';
import { Text } from './Texto';

/** Nombre del negocio para el encabezado, con los colores del logo. */
export function Marca() {
  return (
    <Text style={{ fontSize: 21, fontWeight: '800', color: colores.primario }}>
      Sweet <Text style={{ color: colores.marron }}>Mila's</Text>
    </Text>
  );
}
