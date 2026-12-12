import { Estado } from './types';

export const colores = {
  fondo: '#F7F5F2',
  tarjeta: '#FFFFFF',
  borde: '#E6E1DA',
  texto: '#2B2623',
  suave: '#7A716A',
  primario: '#8A5A44',
  primarioTexto: '#FFFFFF',
  peligro: '#B3402F',
  exito: '#4F7A5A',
};

export const colorEstado: Record<Estado, { fondo: string; texto: string }> = {
  pendiente: { fondo: '#F1E8D8', texto: '#7A5A1E' },
  en_preparacion: { fondo: '#E3E8F3', texto: '#34507F' },
  listo: { fondo: '#E0EFE4', texto: '#3B6B49' },
  entregado: { fondo: '#ECEAE6', texto: '#6B645D' },
  cancelado: { fondo: '#F6E0DC', texto: '#9A3B2D' },
};
