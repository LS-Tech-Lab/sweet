import { Estado } from './types';

// Paleta tomada del logo de Sweet Mila's: rosa frambuesa + marrón chocolate.
export const colores = {
  fondo: '#FFF9FC',
  tarjeta: '#FFFFFF',
  borde: '#F3E3EB',
  texto: '#3B2415',
  suave: '#8C7A70',
  primario: '#E24294',
  primarioOscuro: '#C42E7C',
  primarioSuave: '#FDE7F2',
  primarioTexto: '#FFFFFF',
  marron: '#5C3A21',
  peligro: '#C8372D',
  peligroSuave: '#FDECEA',
  exito: '#2F8F68',
  exitoSuave: '#E4F5EE',
};

export const radio = { s: 10, m: 14, l: 20, pill: 999 };

export const sombra = {
  shadowColor: '#5C3A21',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

export const colorEstado: Record<Estado, { fondo: string; texto: string }> = {
  pendiente: { fondo: '#FFF1D6', texto: '#9A6A00' },
  en_preparacion: { fondo: '#FDE7F2', texto: '#C42E7C' },
  listo: { fondo: '#E4F5EE', texto: '#2F8F68' },
  entregado: { fondo: '#F1ECE8', texto: '#7A675B' },
  cancelado: { fondo: '#FDECEA', texto: '#C8372D' },
};
