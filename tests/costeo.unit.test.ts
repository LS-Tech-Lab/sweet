// Pruebas de sub-recetas, ciclos y políticas de costo del motor.
import { Contexto, LineaCalc, ParamsReceta, calcularReceta, costoBaseMaterial } from '../src/services/costeo';

let fallos = 0;
const ok = (c: boolean, msg: string) => {
  console.log(`${c ? '✔' : '✘'} ${msg}`);
  if (!c) fallos++;
};
const cerca = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-9;

const base: ParamsReceta = { pct_mano_obra: 1, pct_gas: 0.3, pct_mantenimiento: 0.3, factor_precio: 1.3, rendimiento_und: 10, precio_venta: null };
const costos = new Map<string, number | null>([['1', 0.002], ['2', 0.5], ['3', null]]);

// receta 10 = relleno: 1000 g de material 1 (=2.0) + 4 un de material 2 (=2.0) → materiales 4.0
const recetas = new Map<string, { params: ParamsReceta; lineas: LineaCalc[] }>();
recetas.set('10', { params: base, lineas: [{ material_id: '1', subreceta_id: null, cantidad: 1000, incluido_en_costo: 1 }, { material_id: '2', subreceta_id: null, cantidad: 4, incluido_en_costo: 1 }] });
const ctx: Contexto = { costoMaterial: (id) => costos.get(id) ?? null, receta: (id) => recetas.get(id) };

// 1) sub-receta: aporta sus MATERIALES × tandas; los % del padre se aplican una sola vez
const padre: LineaCalc[] = [
  { material_id: '1', subreceta_id: null, cantidad: 500, incluido_en_costo: 1 }, // 1.0
  { material_id: null, subreceta_id: '10', cantidad: 0.5, incluido_en_costo: 1 }, // 0.5 × 4.0 = 2.0
];
const r1 = calcularReceta(base, padre, ctx);
ok(cerca(r1.materiales, 3.0), `sub-receta: materiales = 1.0 + 0.5×4.0 = ${r1.materiales}`);
ok(cerca(r1.total, 3.0 * 2.6), `los % (100 % + 30 % + 30 %) se aplican una sola vez: total = ${r1.total}`);
ok(cerca(r1.precioSugerido, 3.0 * 2.6 * 1.3), 'precio sugerido = total × factor');
ok(r1.estado === 'OK', 'estado OK');

// 2) líneas excluidas y sin precio
const r2 = calcularReceta(base, [
  { material_id: '1', subreceta_id: null, cantidad: 500, incluido_en_costo: 1 },
  { material_id: '2', subreceta_id: null, cantidad: 100, incluido_en_costo: 0 }, // fuera del costo
  { material_id: '3', subreceta_id: null, cantidad: 10, incluido_en_costo: 1 }, // sin precio
], ctx);
ok(cerca(r2.materiales, 1.0) && r2.lineasSinPrecio === 1 && r2.estado === 'Incompleta', 'excluye líneas fuera del costo y marca Incompleta');

// 3) la sub-receta propaga sus materiales sin precio
recetas.set('11', { params: base, lineas: [{ material_id: '3', subreceta_id: null, cantidad: 5, incluido_en_costo: 1 }] });
const r3 = calcularReceta(base, [{ material_id: null, subreceta_id: '11', cantidad: 1, incluido_en_costo: 1 }], ctx);
ok(r3.lineasSinPrecio === 1 && r3.estado === 'Incompleta', 'un material sin precio dentro de una sub-receta deja incompleta a la receta principal');

// 4) ciclos: A usa B y B usa A → no se cuelga y avisa
recetas.set('20', { params: base, lineas: [{ material_id: null, subreceta_id: '21', cantidad: 1, incluido_en_costo: 1 }, { material_id: '1', subreceta_id: null, cantidad: 100, incluido_en_costo: 1 }] });
recetas.set('21', { params: base, lineas: [{ material_id: null, subreceta_id: '20', cantidad: 1, incluido_en_costo: 1 }] });
const r4 = calcularReceta(base, recetas.get('20')!.lineas, ctx, '20');
ok(r4.estado === 'Ciclo' && cerca(r4.materiales, 0.2), 'detecta ciclos de sub-recetas sin colgarse');

// 5) margen real y costo por unidad
const r5 = calcularReceta({ ...base, precio_venta: 5 }, padre, ctx);
ok(cerca(r5.costoPorUnidad, (3.0 * 2.6) / 10), 'costo por unidad = total / rendimiento');
ok(r5.margenReal !== null && cerca(r5.margenReal, ((5 - (3.0 * 2.6) / 10) / 5) * 100), 'margen real sobre tu precio de venta');
const r6 = calcularReceta({ ...base, factor_precio: 1 }, padre, ctx);
ok(r6.estado === 'Precio igual al costo', 'factor 1 → "Precio igual al costo"');

// 6) políticas de costo
const compras = [{ precioBase: 0.004 }, { precioBase: 0.002 }, { precioBase: 0.003 }, { precioBase: 0.1 }];
ok(costoBaseMaterial('ultimo', compras, 0.001) === 0.004, 'política último: la compra más reciente');
ok(cerca(costoBaseMaterial('promedio3', compras, 0.001), 0.003), 'política promedio3: promedio de las últimas 3 (ignora la cuarta)');
ok(costoBaseMaterial('maximo', compras, 0.001) === 0.004, 'política máximo: el mayor de las últimas 3');
ok(costoBaseMaterial('ultimo', [], 0.001) === 0.001 && costoBaseMaterial('ultimo', [], null) === null, 'sin compras usa el precio de referencia (o null)');

console.log(fallos === 0 ? '\nTODAS LAS PRUEBAS PASARON ✔' : `\n${fallos} PRUEBAS FALLARON ✘`);
process.exit(fallos === 0 ? 0 : 1);
