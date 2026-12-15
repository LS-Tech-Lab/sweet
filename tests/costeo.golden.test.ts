// Prueba "golden": el motor de costos debe dar los mismos resultados que las columnas calculadas de tu Excel (Recetas_y_Costos_v2).
import { readFileSync } from 'node:fs';
import { Contexto, LineaCalc, ParamsReceta, calcularReceta } from '../src/services/costeo';

const fx = JSON.parse(readFileSync(new URL('./fixture-recetas.json', import.meta.url), 'utf8'));
const costo = new Map<string, number | null>();
for (const i of fx.ingredientes) costo.set(i.id, i.precio != null && i.cantidad > 0 ? i.precio / i.cantidad : null);

// Ids de texto del Excel -> números (el motor usa ids numéricos)
const idIng = new Map<string, number>(fx.ingredientes.map((i: any, k: number) => [i.id, k + 1]));
const costoNum = new Map<number, number | null>();
for (const [k, v] of costo) costoNum.set(idIng.get(k)!, v);
const ctx: Contexto = { costoMaterial: (id) => costoNum.get(id) ?? null, receta: () => undefined };

let fallos = 0;
const cerca = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) < 1e-6);
for (const r of fx.recetas) {
  const lineas: LineaCalc[] = fx.lineas
    .filter((l: any) => l.receta === r.id)
    .map((l: any) => ({ material_id: idIng.get(l.ing)!, subreceta_id: null, cantidad: l.cantidad, incluido_en_costo: l.incluido }));
  const p: ParamsReceta = { pct_mano_obra: r.mo, pct_gas: r.gas, pct_mantenimiento: r.mant, factor_precio: r.factor, rendimiento_und: r.rend, precio_venta: null };
  const out = calcularReceta(p, lineas, ctx);
  const e = r.esp;
  const checks: [string, boolean][] = [
    ['materiales', cerca(out.materiales, e.materiales)],
    ['mano de obra', cerca(out.manoObra, e.mano)],
    ['indirectos', cerca(out.indirectos, e.indirectos)],
    ['total', cerca(out.total, e.total)],
    ['precio sugerido', cerca(out.precioSugerido, e.sugerido)],
    ['costo por unidad', cerca(out.costoPorUnidad, e.porUnidad ?? null)],
    ['líneas sin precio', out.lineasSinPrecio === e.sinPrecio],
    ['estado', String(e.estado).startsWith(out.estado)],
  ];
  for (const [n, ok] of checks) if (!ok) { fallos++; console.log(`✗ ${r.id} ${r.nombre}: ${n} (motor=${JSON.stringify(out)} excel=${JSON.stringify(e)})`); }
}
console.log(`${fx.recetas.length} recetas comparadas con el Excel · ${fallos === 0 ? 'TODAS COINCIDEN ✔' : fallos + ' diferencias ✘'}`);
process.exit(fallos === 0 ? 0 : 1);
