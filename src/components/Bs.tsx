import { StyleProp, TextStyle } from 'react-native';
import { Text } from './Texto';
import { colores } from '../theme';
import { bolivares, useTasa } from '../utils/moneda';

/** Equivalente en bolívares (solo se muestra si hay una tasa configurada en Ajustes). */
export function Bs({ monto, style }: { monto: number; style?: StyleProp<TextStyle> }) {
  useTasa(); // se actualiza sola cuando cambia la tasa
  const t = bolivares(monto);
  return t ? <Text style={[{ fontSize: 12, color: colores.suave }, style]}>≈ {t}</Text> : null;
}
