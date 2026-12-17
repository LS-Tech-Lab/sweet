// Motor de costos (puro: sin base de datos ni librerías de Expo, para poder probarlo con pruebas automáticas).
// Replica el cálculo de tu Excel "Recetas y Costos":
//   materiales = Σ cantidad × costo por unidad base (solo líneas incluidas en el costo)
//   mano de obra = materiales × % mano de obra · indirectos = materiales × (% gas + % mantenimiento)
//   costo total = materiales + mano de obra + indirectos · precio sugerido = costo total × factor
import { PoliticaCosto, UnidadBase, UnidadMedida } from '../types';

/* ----------------------------- unidades ----------------------------- */
const FACTOR: Record<UnidadMedida, number> = { g: 1, kg: 1000, ml: 1, l: 1000, unidad: 1 };
const BASE: Record<UnidadMedida, UnidadBase> = { g: 'g', kg: 'g', ml: 'ml', l: 'ml', unidad: 'un' };

export const aUnidadBase = (cantidad: number, unidad: UnidadMedida): number => cantidad * FACTOR[unidad];
export const unidadBaseDe = (u: UnidadMedida): UnidadBase => BASE[u];
/** Unidades en las que se puede escribir una cantidad para un material con esa unidad base. */
export const unidadesDeEntrada = (base: UnidadBase): UnidadMedida[] =>
  base === 'g' ? ['g', 'kg'] : base === 'ml' ? ['ml', 'l'] : ['unidad'];

/* ------------------------- costo de un material ------------------------- */
export interface CompraPrecio {
  precioBase: number; // $ por g/ml/un en esa compra
}
/**
 * Costo por unidad base (g/ml/un) de un material.
 * `compras` va de la más reciente a la más antigua. Sin compras se usa el precio de referencia de la presentación.
 */
export function costoBaseMaterial(politica: PoliticaCosto, compras: CompraPrecio[], precioRefBase: number | null): number | null {
  if (compras.length > 0) {
    const ultimas = compras.slice(0, 3).map((c) => c.precioBase);
    if (politica === 'promedio3') return ultimas.reduce((s, x) => s + x, 0) / ultimas.length;
    if (politica === 'maximo') return Math.max(...ultimas);
    return compras[0].precioBase;
  }
  return precioRefBase;
}

/* ------------------------------- recetas ------------------------------- */
export interface ParamsReceta {
  pct_mano_obra: number;
  pct_gas: number;
  pct_mantenimiento: number;
  factor_precio: number;
  rendimiento_und: number | null;
  precio_venta: number | null;
}
export interface LineaCalc {
  material_id: string | null;
  subreceta_id: string | null;
  cantidad: number;
  incluido_en_costo: boolean | number;
}
export interface Contexto {
  /** Costo por unidad base del material; null si aún no tiene precio. */
  costoMaterial: (materialId: string) => number | null;
  /** Para sub-recetas. */
  receta: (id: string) => { params: ParamsReceta; lineas: LineaCalc[] } | undefined;
}
export type EstadoReceta = 'OK' | 'Incompleta' | 'Precio igual al costo' | 'Ciclo';

export interface ResultadoReceta {
  materiales: number;
  manoObra: number;
  indirectos: number;
  total: number;
  precioSugerido: number;
  costoPorUnidad: number | null;
  precioPorUnidad: number | null;
  margenReal: number | null; // % de ganancia sobre tu precio de venta, si lo indicaste
  lineasSinPrecio: number;
  estado: EstadoReceta;
}

function sumarMateriales(lineas: LineaCalc[], ctx: Contexto, pila: string[]): { materiales: number; sinPrecio: number; ciclo: boolean } {
  let materiales = 0;
  let sinPrecio = 0;
  let ciclo = false;
  for (const l of lineas) {
    if (!l.incluido_en_costo) continue;
    if (l.material_id !== null) {
      const c = ctx.costoMaterial(l.material_id);
      if (c === null) sinPrecio++;
      else materiales += l.cantidad * c;
    } else if (l.subreceta_id !== null) {
      if (pila.includes(l.subreceta_id)) {
        ciclo = true;
        continue;
      }
      const sub = ctx.receta(l.subreceta_id);
      if (!sub) continue;
      // La sub-receta aporta sus MATERIALES (× nº de tandas); los % de la receta principal se aplican una sola vez.
      const r = sumarMateriales(sub.lineas, ctx, [...pila, l.subreceta_id]);
      materiales += l.cantidad * r.materiales;
      sinPrecio += r.sinPrecio;
      ciclo = ciclo || r.ciclo;
    }
  }
  return { materiales, sinPrecio, ciclo };
}

export function calcularReceta(params: ParamsReceta, lineas: LineaCalc[], ctx: Contexto, idPropio?: string): ResultadoReceta {
  const { materiales, sinPrecio, ciclo } = sumarMateriales(lineas, ctx, idPropio !== undefined ? [idPropio] : []);
  const manoObra = materiales * params.pct_mano_obra;
  const indirectos = materiales * (params.pct_gas + params.pct_mantenimiento);
  const total = materiales + manoObra + indirectos;
  const precioSugerido = total * params.factor_precio;
  const und = params.rendimiento_und && params.rendimiento_und > 0 ? params.rendimiento_und : null;
  const costoPorUnidad = und ? total / und : null;
  const precioPorUnidad = und ? precioSugerido / und : null;
  const costoRef = costoPorUnidad ?? total;
  const margenReal = params.precio_venta && params.precio_venta > 0 ? ((params.precio_venta - costoRef) / params.precio_venta) * 100 : null;
  const estado: EstadoReceta = ciclo ? 'Ciclo' : sinPrecio > 0 ? 'Incompleta' : params.factor_precio <= 1.0000001 ? 'Precio igual al costo' : 'OK';
  return { materiales, manoObra, indirectos, total, precioSugerido, costoPorUnidad, precioPorUnidad, margenReal, lineasSinPrecio: sinPrecio, estado };
}

/** Parámetros de cálculo de una receta guardada. */
export const paramsDeReceta = (r: {
  pct_mano_obra: number;
  pct_gas: number;
  pct_mantenimiento: number;
  factor_precio: number;
  rendimiento_und: number | null;
  precio_venta: number | null;
}): ParamsReceta => ({
  pct_mano_obra: r.pct_mano_obra,
  pct_gas: r.pct_gas,
  pct_mantenimiento: r.pct_mantenimiento,
  factor_precio: r.factor_precio,
  rendimiento_und: r.rendimiento_und,
  precio_venta: r.precio_venta,
});
