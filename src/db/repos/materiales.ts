import { costoBaseMaterial } from '../../services/costeo';
import { DatosMaterial, Material, PoliticaCosto, Presentacion } from '../../types';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export interface MaterialLista extends Material {
  categoria: string | null;
  entra_costeo: number;
  costoBase: number | null; // $ por g/ml/un
  presentaciones: Presentacion[];
}

/** Costo por unidad base de cada material: última compra (o promedio/máximo según su política) o, sin compras, el precio de referencia. */
export async function costosBase(): Promise<Map<string, number | null>> {
  const db = await getDb();
  const [materiales, compras, presentaciones] = await Promise.all([
    db.getAllAsync<{ id: string; politica_costo: PoliticaCosto }>('SELECT id, politica_costo FROM materiales'),
    db.getAllAsync<{ material_id: string; precio_unit: number; cantidad_base: number }>(
      `SELECT l.material_id, l.precio_unit, p.cantidad_base
       FROM compra_lineas l
       JOIN compras c ON c.id = l.compra_id
       JOIN material_presentaciones p ON p.id = l.presentacion_id
       WHERE l.material_id IS NOT NULL AND l.precio_unit IS NOT NULL
       ORDER BY c.fecha DESC, l.id DESC`
    ),
    db.getAllAsync<Presentacion>('SELECT * FROM material_presentaciones ORDER BY es_default DESC, id'),
  ]);
  const porMaterial = new Map<string, { precioBase: number }[]>();
  for (const c of compras) {
    const lista = porMaterial.get(c.material_id) ?? [];
    lista.push({ precioBase: c.precio_unit / c.cantidad_base });
    porMaterial.set(c.material_id, lista);
  }
  const refPorMaterial = new Map<string, number>();
  for (const p of presentaciones) {
    if (p.precio_ref !== null && !refPorMaterial.has(p.material_id)) refPorMaterial.set(p.material_id, p.precio_ref / p.cantidad_base);
  }
  const out = new Map<string, number | null>();
  for (const m of materiales) out.set(m.id, costoBaseMaterial(m.politica_costo, porMaterial.get(m.id) ?? [], refPorMaterial.get(m.id) ?? null));
  return out;
}

export async function listarMateriales(): Promise<MaterialLista[]> {
  const db = await getDb();
  const [filas, pres, costos] = await Promise.all([
    db.getAllAsync<Material & { categoria: string | null; entra_costeo: number | null }>(
      `SELECT m.*, c.nombre AS categoria, c.entra_costeo AS entra_costeo
       FROM materiales m LEFT JOIN categorias c ON c.id = m.categoria_id
       WHERE m.activo = 1 ORDER BY m.nombre COLLATE NOCASE`
    ),
    db.getAllAsync<Presentacion>('SELECT * FROM material_presentaciones ORDER BY es_default DESC, id'),
    costosBase(),
  ]);
  return filas.map((m) => ({
    ...m,
    entra_costeo: m.entra_costeo ?? 1,
    costoBase: costos.get(m.id) ?? null,
    presentaciones: pres.filter((p) => p.material_id === m.id),
  }));
}

export async function obtenerMaterial(id: string): Promise<{ material: Material; presentaciones: Presentacion[]; costoBase: number | null } | null> {
  const db = await getDb();
  const material = await db.getFirstAsync<Material>('SELECT * FROM materiales WHERE id = ?', [id]);
  if (!material) return null;
  const presentaciones = await db.getAllAsync<Presentacion>('SELECT * FROM material_presentaciones WHERE material_id = ? ORDER BY es_default DESC, id', [id]);
  return { material, presentaciones, costoBase: (await costosBase()).get(id) ?? null };
}

export interface PresentacionInput {
  id?: string;
  descripcion: string;
  cantidad_base: number;
  precio_ref: number | null;
  es_default: boolean;
}

/** Crea o actualiza el material y sus presentaciones (en una transacción). */
export async function guardarMaterial(d: DatosMaterial, pres: PresentacionInput[], id?: string): Promise<string> {
  const db = await getDb();
  const materialId = id ?? uuid();
  const ahora = new Date().toISOString();
  await db.withTransactionAsync(async (tx) => {
    if (id === undefined) {
      await tx.runAsync(
        'INSERT INTO materiales (id, nombre, categoria_id, unidad_base, politica_costo, notas, activo, creado_en, actualizado_en) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
        [materialId, d.nombre, d.categoria_id, d.unidad_base, d.politica_costo, d.notas, ahora, ahora]
      );
    } else {
      await tx.runAsync('UPDATE materiales SET nombre = ?, categoria_id = ?, unidad_base = ?, politica_costo = ?, notas = ?, actualizado_en = ? WHERE id = ?', [
        d.nombre, d.categoria_id, d.unidad_base, d.politica_costo, d.notas, ahora, id,
      ]);
      const existentes = await tx.getAllAsync<{ id: string; descripcion: string }>('SELECT id, descripcion FROM material_presentaciones WHERE material_id = ?', [id]);
      for (const e of existentes) {
        if (pres.some((p) => p.id === e.id)) continue;
        const usos = await tx.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM compra_lineas WHERE presentacion_id = ?', [e.id]);
        if ((usos?.n ?? 0) > 0) throw new Error(`La presentación "${e.descripcion}" tiene compras registradas y no se puede quitar.`);
        await tx.runAsync('DELETE FROM material_presentaciones WHERE id = ?', [e.id]);
      }
    }
    const hayDefault = pres.some((p) => p.es_default);
    for (const [i, p] of pres.entries()) {
      const esDefault = hayDefault ? (p.es_default ? 1 : 0) : i === 0 ? 1 : 0;
      if (p.id !== undefined) {
        await tx.runAsync('UPDATE material_presentaciones SET descripcion = ?, cantidad_base = ?, precio_ref = ?, es_default = ? WHERE id = ?', [p.descripcion, p.cantidad_base, p.precio_ref, esDefault, p.id]);
      } else {
        await tx.runAsync('INSERT INTO material_presentaciones (id, material_id, descripcion, cantidad_base, precio_ref, es_default) VALUES (?, ?, ?, ?, ?, ?)', [uuid(), materialId, p.descripcion, p.cantidad_base, p.precio_ref, esDefault]);
      }
    }
  });
  return materialId;
}

export async function eliminarMaterial(id: string): Promise<void> {
  const db = await getDb();
  const rec = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM receta_lineas WHERE material_id = ?', [id]);
  if ((rec?.n ?? 0) > 0) throw new Error(`Este material se usa en ${rec?.n} línea(s) de recetas. Quítalo de las recetas primero.`);
  const com = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM compra_lineas WHERE material_id = ?', [id]);
  if ((com?.n ?? 0) > 0) throw new Error(`Este material tiene ${com?.n} compra(s) registradas. Puedes desactivarlo en lugar de eliminarlo.`);
  await db.withTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM material_presentaciones WHERE material_id = ?', [id]);
    await tx.runAsync('DELETE FROM material_alias WHERE material_id = ?', [id]);
    await tx.runAsync('DELETE FROM material_equivalencias WHERE material_id = ?', [id]);
    await tx.runAsync('DELETE FROM materiales WHERE id = ?', [id]);
  });
}
