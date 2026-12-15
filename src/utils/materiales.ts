import { UnidadBase } from '../types';
import { dinero } from './moneda';

/** Costo por unidad base -> texto legible: 0.0025 $/g -> "$2.50 / kg". */
export function precioLegible(costoBase: number | null, unidad: UnidadBase): string | null {
  if (costoBase === null) return null;
  if (unidad === 'g') return `${dinero(costoBase * 1000)} / kg`;
  if (unidad === 'ml') return `${dinero(costoBase * 1000)} / l`;
  return `${dinero(costoBase)} / un`;
}
export const etiquetaUnidadBase = (u: UnidadBase) => (u === 'g' ? 'gramos (g)' : u === 'ml' ? 'mililitros (ml)' : 'unidades (un)');
