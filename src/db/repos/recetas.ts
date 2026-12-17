import { Contexto, LineaCalc, ResultadoReceta, calcularReceta, paramsDeReceta } from '../../services/costeo';
import { DatosReceta, Receta, RecetaLinea, UnidadBase } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';
import { costosBase } from './materiales';

export interface RecetaLista extends Receta {
  categoria: string | null;
}
export interface LineaDetalle extends RecetaLinea {
  material_nombre: string | null;
  unidad_base: UnidadBase | null;
  subreceta_nombre: string | null;
}
export interface LineaInput {
  componente: string;
  tipo: 'base' | 'opcional';
  material_id: string | null;
  subreceta_id: string | null;
  cantidad: number;
  incluido_en_costo: boolean;
  nota: string | null;
}

export async function listarRecetas(): Promise<RecetaLista[]> {
  const db = await getDb();
  return db.getAllAsync<RecetaLista>(
    `SELECT r.*, c.nombre AS categoria FROM recetas r LEFT JOIN categorias c ON c.id = r.categoria_id
     WHERE r.activa = 1 ORDER BY r.nombre COLLATE NOCASE`
  );
}

export async function obtenerReceta(id: string): Promise<Receta | null> {
  const db = await getDb();
  return db.getFirstAsync<Receta>('SELECT * FROM recetas WHERE id = ?', [id]);
}

export async function listarLineas(recetaId: string): Promise<LineaDetalle[]> {
  const db = await getDb();
  return db.getAllAsync<LineaDetalle>(
    `SELECT l.*, m.nombre AS material_nombre, m.unidad_base AS unidad_base, s.nombre AS subreceta_nombre
     FROM receta_lineas l
     LEFT JOIN materiales m ON m.id = l.material_id
     LEFT JOIN recetas s ON s.id = l.subreceta_id
     WHERE l.receta_id = ? ORDER BY l.id`,
    [recetaId]
  );
}

async function hayCiclo(recetaId: string, lineas: LineaInput[]): Promise<boolean> {
  const db = await getDb();
  const todas = await db.getAllAsync<{ receta_id: string; subreceta_id: string }>('SELECT receta_id, subreceta_id FROM receta_lineas WHERE subreceta_id IS NOT NULL');
  const hijos = new Map<string, string[]>();
  for (const t of todas) if (t.receta_id !== recetaId) hijos.set(t.receta_id, [...(hijos.get(t.receta_id) ?? []), t.subreceta_id]);
  hijos.set(recetaId, lineas.filter((l) => l.subreceta_id !== null).map((l) => l.subreceta_id as string));
  const visitados = new Set<string>();
  const alcanza = (desde: string): boolean => {
    for (const h of hijos.get(desde) ?? []) {
      if (h === recetaId) return true;
      if (visitados.has(h)) continue;
      visitados.add(h);
      if (alcanza(h)) return true;
    }
    return false;
  };
  return alcanza(recetaId);
}

/** Crea (sin id) o actualiza la receta y reemplaza todas sus líneas, en una transacción. */
export async function guardarReceta(d: DatosReceta, lineas: LineaInput[], id?: string): Promise<string> {
  const db = await getDb();
  if (id !== undefined && (await hayCiclo(id, lineas))) throw new Error('Una sub-receta usa esta misma receta (sería un ciclo). Quítala.');
  const recetaId = id ?? uuid();
  const ahora = new Date().toISOString();
  await db.withTransactionAsync(async (tx) => {
    const v = [d.nombre, d.categoria_id, d.presentacion, d.rendimiento_und, d.pct_mano_obra, d.pct_gas, d.pct_mantenimiento, d.factor_precio, d.precio_venta, d.alergenos, d.notas, d.activa];
    if (id === undefined) {
      await tx.runAsync(
        `INSERT INTO recetas (nombre, categoria_id, presentacion, rendimiento_und, pct_mano_obra, pct_gas, pct_mantenimiento, factor_precio, precio_venta, alergenos, notas, activa, creado_en, actualizado_en, id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...v, ahora, ahora, recetaId]
      );
    } else {
      await tx.runAsync(
        `UPDATE recetas SET nombre = ?, categoria_id = ?, presentacion = ?, rendimiento_und = ?, pct_mano_obra = ?, pct_gas = ?, pct_mantenimiento = ?,
         factor_precio = ?, precio_venta = ?, alergenos = ?, notas = ?, activa = ?, actualizado_en = ? WHERE id = ?`,
        [...v, ahora, id]
      );
      await tx.runAsync('DELETE FROM receta_lineas WHERE receta_id = ?', [id]);
    }
    for (const l of lineas) {
      await tx.runAsync(
        'INSERT INTO receta_lineas (id, receta_id, componente, tipo, material_id, subreceta_id, cantidad, incluido_en_costo, nota) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [uuid(), recetaId, l.componente, l.tipo, l.material_id, l.subreceta_id, l.cantidad, l.incluido_en_costo ? 1 : 0, l.nota]
      );
    }
  });
  return recetaId;
}

export async function eliminarReceta(id: string): Promise<void> {
  const db = await getDb();
  const uso = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM receta_lineas WHERE subreceta_id = ?', [id]);
  if ((uso?.n ?? 0) > 0) throw new Error('Esta receta se usa como sub-receta en otras recetas. Quítala de ahí primero.');
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync('UPDATE productos SET receta_id = NULL WHERE receta_id = ?', [id]); // los productos quedan sin receta
    await tx.runAsync('DELETE FROM receta_lineas WHERE receta_id = ?', [id]);
    await tx.runAsync('DELETE FROM recetas WHERE id = ?', [id]);
  });
}

/* ----------------------------- costeo global ----------------------------- */
export interface CosteoGlobal {
  costos: Map<string, number | null>;
  recetas: Map<string, { params: ReturnType<typeof paramsDeReceta>; lineas: LineaCalc[] }>;
  ctx: Contexto;
  resultados: Map<string, ResultadoReceta>;
}

/** Carga costos de materiales y recetas, y calcula todas las recetas. */
export async function costearTodas(): Promise<CosteoGlobal> {
  const db = await getDb();
  const [costos, recetas, lineas] = await Promise.all([
    costosBase(),
    db.getAllAsync<Receta>('SELECT * FROM recetas'),
    db.getAllAsync<RecetaLinea>('SELECT * FROM receta_lineas'),
  ]);
  const mapa = new Map<string, { params: ReturnType<typeof paramsDeReceta>; lineas: LineaCalc[] }>();
  for (const r of recetas) mapa.set(r.id, { params: paramsDeReceta(r), lineas: [] });
  for (const l of lineas) mapa.get(l.receta_id)?.lineas.push({ material_id: l.material_id, subreceta_id: l.subreceta_id, cantidad: l.cantidad, incluido_en_costo: l.incluido_en_costo });
  const ctx: Contexto = { costoMaterial: (id) => costos.get(id) ?? null, receta: (id) => mapa.get(id) };
  const resultados = new Map<string, ResultadoReceta>();
  for (const [id, r] of mapa) resultados.set(id, calcularReceta(r.params, r.lineas, ctx, id));
  return { costos, recetas: mapa, ctx, resultados };
}
