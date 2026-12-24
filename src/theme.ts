import { Estado } from './types';

// Paleta: frambuesa y chocolate del logo de Sweet Mila's. El rosa se reserva para acciones y selección;
// el color de cada estado de encargo es lo que da significado a la pantalla.
export const colores = {
  fondo: '#FFFFFF',
  fondoSuave: '#F7F5F6',
  tarjeta: '#FFFFFF',
  borde: '#EAE4E2',
  bordeFuerte: '#D6CCC8',
  texto: '#2B1A12',
  suave: '#6F5F58',
  ejemplo: '#7D6E67', // textos de ejemplo e iconos inactivos
  primario: '#C9227A',
  primarioOscuro: '#A81864',
  primarioSuave: '#FCE8F3',
  primarioTexto: '#FFFFFF',
  marron: '#5C3A21',
  peligro: '#C62828',
  peligroSuave: '#FBE9E9',
  exito: '#17794F',
  exitoSuave: '#E3F4EB',
  ambar: '#9A6100',
  ambarSuave: '#FFF1D6',
};

export const radio = { s: 6, m: 10, l: 12, pill: 999 };
export const sombra = {} as const; // el nuevo diseño no usa sombras: separa con líneas finas

export const colorEstado: Record<Estado, { fondo: string; texto: string }> = {
  pendiente: { fondo: colores.ambarSuave, texto: colores.ambar },
  en_preparacion: { fondo: colores.primarioSuave, texto: colores.primario },
  listo: { fondo: colores.exitoSuave, texto: colores.exito },
  entregado: { fondo: '#EFEBE9', texto: colores.suave },
  cancelado: { fondo: colores.peligroSuave, texto: colores.peligro },
};

/** Color de la barra lateral y del texto de estado en las filas de encargos. */
export const colorBarra: Record<Estado, string> = {
  pendiente: colores.ambar,
  en_preparacion: colores.primario,
  listo: colores.exito,
  entregado: '#8C7B73',
  cancelado: colores.peligro,
};
