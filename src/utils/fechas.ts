import { addDays, format, parse } from 'date-fns';
import { es } from 'date-fns/locale';

const FF = 'yyyy-MM-dd';
const FH = 'HH:mm';

export const aFecha = (d: Date) => format(d, FF);
export const aHora = (d: Date) => format(d, FH);
export const hoyISO = () => aFecha(new Date());
export const combinar = (fecha: string, hora: string) => parse(`${fecha} ${hora}`, `${FF} ${FH}`, new Date());

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const etiquetaCorta = (fecha: string, hora: string) =>
  cap(format(combinar(fecha, hora), 'EEE d MMM, HH:mm', { locale: es }));
export const etiquetaLarga = (fecha: string, hora: string) =>
  cap(format(combinar(fecha, hora), "EEEE d 'de' MMMM, HH:mm", { locale: es }));
export const etiquetaFecha = (fecha: string) =>
  cap(format(parse(fecha, FF, new Date()), "EEE d 'de' MMM", { locale: es }));

export const fechaPorDefecto = () => {
  const d = addDays(new Date(), 1);
  d.setHours(12, 0, 0, 0);
  return d;
};

/** "Dom 20" */
export const etiquetaDiaCorta = (fecha: string) => cap(format(parse(fecha, FF, new Date()), 'EEE d', { locale: es }));

/** Título de grupo en listas: Hoy, Mañana, Ayer o "Dom 20 dic". */
export function etiquetaGrupo(fecha: string): string {
  const hoy = new Date();
  if (fecha === aFecha(hoy)) return 'Hoy';
  if (fecha === aFecha(addDays(hoy, 1))) return 'Mañana';
  if (fecha === aFecha(addDays(hoy, -1))) return 'Ayer';
  return cap(format(parse(fecha, FF, new Date()), 'EEE d MMM', { locale: es }));
}
