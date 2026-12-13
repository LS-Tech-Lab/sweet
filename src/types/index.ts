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
}
export type DatosProducto = Pick<Producto, 'nombre' | 'precio' | 'notas'>;

export type UnidadMedida = 'g' | 'kg' | 'ml' | 'l' | 'unidad';
export const UNIDADES: UnidadMedida[] = ['g', 'kg', 'ml', 'l', 'unidad'];

export interface Foto {
  id: number;
  encargo_id: number;
  archivo: string;
  creado_en: string;
}

export interface Ingrediente {
  id: number;
  nombre: string;
  unidad: UnidadMedida;
  cantidad_compra: number; // cuánto trae el empaque que compras (ej. 1 kg)
  precio_compra: number; // lo que pagas por esa cantidad
  creado_en: string;
}
export type DatosIngrediente = Pick<Ingrediente, 'nombre' | 'unidad' | 'cantidad_compra' | 'precio_compra'>;

export interface Receta {
  id: number;
  nombre: string;
  porciones: number;
  margen: number; // % de ganancia sobre el costo
  precio_venta: number | null;
  notas: string | null;
  creado_en: string;
}
export type DatosReceta = Pick<Receta, 'nombre' | 'porciones' | 'margen' | 'precio_venta' | 'notas'>;

export interface RecetaItem {
  id: number;
  receta_id: number;
  ingrediente_id: number;
  cantidad: number;
  unidad: UnidadMedida;
}
/** Línea de receta con los datos del ingrediente (para calcular costos). */
export interface RecetaItemDetalle extends RecetaItem {
  ing_nombre: string;
  ing_unidad: UnidadMedida;
  ing_cantidad_compra: number;
  ing_precio_compra: number;
}
