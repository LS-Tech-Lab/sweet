import { normalizarTextoFactura } from '../../services/facturaNucleo';
import type { AliasMaterial } from '../../services/facturaNucleo';
import { uuid } from '../../utils/uuid';
import { getDb } from '../database';

export async function listarAliasMateriales(): Promise<AliasMaterial[]> {
  const db = await getDb();
  return db.getAllAsync<AliasMaterial>('SELECT id, texto, material_id, presentacion_id FROM material_alias ORDER BY texto COLLATE NOCASE');
}

/** Guarda o actualiza la equivalencia entre un nombre de factura y un material/presentación. */
export async function guardarAliasMaterial(texto: string, materialId: string, presentacionId: string | null): Promise<void> {
  const limpio = texto.trim();
  const norm = normalizarTextoFactura(limpio);
  if (!norm) return;
  const db = await getDb();
  await db.withTransactionAsync(async (tx) => {
    const existentes = await tx.getAllAsync<{ id: string; texto: string }>('SELECT id, texto FROM material_alias');
    const match = existentes.find((e) => normalizarTextoFactura(e.texto) === norm);
    if (match) {
      await tx.runAsync('UPDATE material_alias SET texto = ?, material_id = ?, presentacion_id = ? WHERE id = ?', [
        limpio,
        materialId,
        presentacionId,
        match.id,
      ]);
    } else {
      await tx.runAsync('INSERT INTO material_alias (id, texto, material_id, presentacion_id) VALUES (?, ?, ?, ?)', [
        uuid(),
        limpio,
        materialId,
        presentacionId,
      ]);
    }
  });
}

export async function eliminarAliasMaterial(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM material_alias WHERE id = ?', [id]);
}
