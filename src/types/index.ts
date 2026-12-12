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
