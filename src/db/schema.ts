// Esquema local de PowerSync (SQLite sincronizable). Se genera a partir de la misma lista de tablas del respaldo
// para que ambos nunca se desalineen. Los ids son texto (UUID). Las tablas "locales" no se sincronizan.
import { Schema, Table, column } from '@powersync/react-native';
import { TABLAS } from '../services/respaldoNucleo';

const TIPO = { int: column.integer, num: column.real, txt: column.text } as const;

/** Tablas que viven solo en cada teléfono (cada dispositivo programa sus propias notificaciones). */
export const TABLAS_LOCALES = ['recordatorios', 'ajustes'];

const INDICES: Record<string, Record<string, string[]>> = {
  encargos: { cliente: ['cliente_id'], entrega: ['fecha_entrega', 'hora_entrega'] },
  pagos: { encargo: ['encargo_id'] },
  recordatorios: { encargo: ['encargo_id'] },
  compra_lineas: { compra: ['compra_id'], material: ['material_id'] },
  receta_lineas: { receta: ['receta_id'], material: ['material_id'] },
  material_presentaciones: { material: ['material_id'] },
  fotos: { encargo: ['encargo_id'] },
};

const tablas: Record<string, Table> = {};
for (const t of TABLAS) {
  const cols: Record<string, any> = {};
  for (const c of t.cols) if (c.n !== 'id') cols[c.n] = TIPO[c.t];
  if (t.n === 'recordatorios') cols.firma = column.text; // huella del encargo con la que se programó
  tablas[t.n] = new Table(cols, { localOnly: TABLAS_LOCALES.includes(t.n), indexes: INDICES[t.n] });
}
tablas.fotos = new Table(
  { encargo_id: column.text, archivo: column.text, creado_en: column.text, subida: column.integer },
  { indexes: INDICES.fotos }
);
tablas.ajustes = new Table({ clave: column.text, valor: column.text }, { localOnly: true });

export const AppSchema = new Schema(tablas);
export const NOMBRES_TABLAS = Object.keys(tablas);
