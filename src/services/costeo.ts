import { Receta, RecetaItemDetalle, UnidadMedida } from '../types';

type Familia = 'masa' | 'volumen' | 'conteo';
const FAMILIA: Record<UnidadMedida, Familia> = { g: 'masa', kg: 'masa', ml: 'volumen', l: 'volumen', unidad: 'conteo' };
const A_BASE: Record<UnidadMedida, number> = { g: 1, kg: 1000, ml: 1, l: 1000, unidad: 1 };

/** Unidades que se pueden usar en una receta para un ingrediente comprado en `unidad`. */
export const unidadesCompatibles = (unidad: UnidadMedida): UnidadMedida[] =>
  (Object.keys(FAMILIA) as UnidadMedida[]).filter((u) => FAMILIA[u] === FAMILIA[unidad]);

interface DatosCompra {
  unidad: UnidadMedida;
  cantidad_compra: number;
  precio_compra: number;
}

/** Costo por unidad base (g, ml o unidad). */
export const costoUnitarioBase = (i: DatosCompra): number => {
  const base = i.cantidad_compra * A_BASE[i.unidad];
  return base > 0 ? i.precio_compra / base : 0;
};

/** Costo de una línea de receta. Devuelve 0 si las unidades no son compatibles. */
export function costoLinea(cantidad: number, unidad: UnidadMedida, compra: DatosCompra): number {
  if (FAMILIA[unidad] !== FAMILIA[compra.unidad]) return 0;
  return cantidad * A_BASE[unidad] * costoUnitarioBase(compra);
}

export const costoItem = (it: RecetaItemDetalle): number =>
  costoLinea(it.cantidad, it.unidad, { unidad: it.ing_unidad, cantidad_compra: it.ing_cantidad_compra, precio_compra: it.ing_precio_compra });

export interface ResultadoReceta {
  total: number;
  porPorcion: number;
  sugerido: number; // costo por porción + margen
  margenReal: number | null; // % de ganancia sobre el precio de venta (si hay precio)
}

export function calcularReceta(r: Pick<Receta, 'porciones' | 'margen' | 'precio_venta'>, items: RecetaItemDetalle[]): ResultadoReceta {
  const total = items.reduce((s, it) => s + costoItem(it), 0);
  const porPorcion = r.porciones > 0 ? total / r.porciones : total;
  const sugerido = porPorcion * (1 + r.margen / 100);
  const margenReal = r.precio_venta && r.precio_venta > 0 ? ((r.precio_venta - porPorcion) / r.precio_venta) * 100 : null;
  return { total, porPorcion, sugerido, margenReal };
}
