export type Estado = 'pendiente' | 'en_preparacion' | 'listo' | 'entregado' | 'cancelado';

export const ESTADOS: { valor: Estado; etiqueta: string }[] = [
  { valor: 'pendiente', etiqueta: 'Pendiente' },
  { valor: 'en_preparacion', etiqueta: 'En preparación' },
  { valor: 'listo', etiqueta: 'Listo' },
  { valor: 'entregado', etiqueta: 'Entregado' },
  { valor: 'cancelado', etiqueta: 'Cancelado' },
];

export const ESTADOS_FINALES: Estado[] = ['entregado', 'cancelado'];

export const etiquetaEstado = (e: Estado) => ESTADOS.find((x) => x.valor === e)?.etiqueta ?? e;

export interface Cliente {
  id: number;
  nombre: string;
  telefono: string | null;
  notas: string | null;
  creado_en: string;
}
export type DatosCliente = Pick<Cliente, 'nombre' | 'telefono' | 'notas'>;
export interface ClienteResumen extends Cliente {
  total_encargos: number;
}

export interface Encargo {
  id: number;
  cliente_id: number;
  descripcion: string;
  fecha_entrega: string; // YYYY-MM-DD (hora local)
  hora_entrega: string; // HH:mm (hora local)
  estado: Estado;
  precio_total: number;
  abono: number; // abono inicial declarado (informativo); el saldo usa la tabla pagos
  notas: string | null;
  creado_en: string; // ISO UTC
}
export type DatosEncargo = Omit<Encargo, 'id' | 'creado_en' | 'abono'>;
export interface EncargoDetalle extends Encargo {
  cliente_nombre: string;
  cliente_telefono: string | null;
  pagado: number;
  saldo: number; // precio_total - pagado
}

export interface Pago {
  id: number;
  encargo_id: number;
  fecha: string; // YYYY-MM-DD
  monto: number;
  tipo: 'abono' | 'saldo';
}

export type TipoRecordatorio = 'comprar' | 'preparar' | 'entregar' | 'cobrar';

export const ETIQUETA_RECORDATORIO: Record<TipoRecordatorio, string> = {
  comprar: 'Comprar insumos',
  preparar: 'Iniciar preparación',
  entregar: 'Entregar / empacar',
  cobrar: 'Cobrar saldo',
};

export interface Recordatorio {
  id: number;
  encargo_id: number;
  tipo: TipoRecordatorio;
  fecha_hora: string; // ISO con zona horaria local
  notificacion_id: string | null;
  activo: number; // 1 = programado, 0 = inactivo
}

export interface Producto {
  id: number;
  nombre: string;
  precio: number;
  notas: string | null;
  creado_en: string;
  receta_id: number | null; // receta con la que se calcula el costo/margen del producto
  categoria_id: number | null;
}
export type DatosProducto = Pick<Producto, 'nombre' | 'precio' | 'notas' | 'receta_id'>;

export type UnidadMedida = 'g' | 'kg' | 'ml' | 'l' | 'unidad';
export const UNIDADES: UnidadMedida[] = ['g', 'kg', 'ml', 'l', 'unidad'];

export interface Foto {
  id: number;
  encargo_id: number;
  archivo: string;
  creado_en: string;
}


// ---------- Modelo unificado de materiales y recetas (esquema 4) ----------
export type UnidadBase = 'g' | 'ml' | 'un';
export type PoliticaCosto = 'ultimo' | 'promedio3' | 'maximo';
export type TipoCategoria = 'material' | 'producto' | 'receta';

export interface Categoria {
  id: number;
  tipo: TipoCategoria;
  nombre: string;
  entra_costeo: number; // 1 = sus materiales entran al costo de las recetas
}

export interface Proveedor {
  id: number;
  nombre: string;
  telefono: string | null;
  notas: string | null;
  creado_en: string;
}

export interface Material {
  id: number;
  nombre: string;
  categoria_id: number | null;
  unidad_base: UnidadBase;
  politica_costo: PoliticaCosto;
  notas: string | null;
  activo: number;
  codigo_legado: string | null;
  creado_en: string;
  actualizado_en: string;
}
export type DatosMaterial = Pick<Material, 'nombre' | 'categoria_id' | 'unidad_base' | 'politica_costo' | 'notas'>;

export interface Presentacion {
  id: number;
  material_id: number;
  descripcion: string; // "Saco 25 kg", "Paquete 900 g"
  cantidad_base: number; // cuántos g/ml/un trae
  precio_ref: number | null; // precio de referencia en $ (se usa si aún no hay compras)
  es_default: number;
}

export interface CompraLinea {
  id: number;
  compra_id: number;
  material_id: number | null;
  presentacion_id: number | null;
  descripcion: string;
  cantidad: number; // cuántas presentaciones se compraron
  precio_unit: number | null; // $ por presentación
  importe: number;
}

export interface Receta {
  id: number;
  nombre: string;
  categoria_id: number | null;
  presentacion: string | null; // "1 kg", "20 personas"
  rendimiento_und: number | null; // unidades/porciones que rinde
  pct_mano_obra: number; // fracción: 1 = 100 % de los materiales
  pct_gas: number;
  pct_mantenimiento: number;
  factor_precio: number; // precio sugerido = costo total × factor
  precio_venta: number | null; // tu precio real por unidad (opcional)
  alergenos: string | null;
  notas: string | null;
  activa: number;
  codigo_legado: string | null;
  creado_en: string;
  actualizado_en: string | null;
}
export type DatosReceta = Omit<Receta, 'id' | 'creado_en' | 'actualizado_en' | 'codigo_legado'>;

export interface RecetaLinea {
  id: number;
  receta_id: number;
  componente: string; // "Receta", "Relleno", "Cobertura"…
  tipo: 'base' | 'opcional';
  material_id: number | null;
  subreceta_id: number | null; // alternativa a material: usa otra receta
  cantidad: number; // en unidad base del material (g/ml/un) o nº de tandas si es sub-receta
  incluido_en_costo: number;
  nota: string | null;
}
