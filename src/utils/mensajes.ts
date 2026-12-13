import { NOMBRE_NEGOCIO } from '../config/negocio';
import { EncargoDetalle } from '../types';
import { etiquetaLarga } from './fechas';
import { bolivares, dinero } from './moneda';

const conBs = (n: number) => {
  const bs = bolivares(n);
  return bs ? `${dinero(n)} (≈ ${bs})` : dinero(n);
};

const nombre = (e: EncargoDetalle) => e.cliente_nombre.trim().split(/\s+/)[0];
const saldoDe = (e: EncargoDetalle) => Math.max(e.saldo, 0);

export function mensajeConfirmacion(e: EncargoDetalle): string {
  const saldo = saldoDe(e);
  return [
    `¡Hola ${nombre(e)}! Te confirmo tu pedido en ${NOMBRE_NEGOCIO}:`,
    '',
    e.descripcion,
    '',
    `Entrega: ${etiquetaLarga(e.fecha_entrega, e.hora_entrega)}`,
    `Total: ${conBs(e.precio_total)}`,
    `Abonado: ${dinero(e.pagado)}`,
    saldo > 0.004 ? `Saldo pendiente: ${conBs(saldo)}` : 'Pedido pagado por completo.',
    '',
    '¡Gracias por tu preferencia!',
  ].join('\n');
}

export function mensajeListo(e: EncargoDetalle): string {
  const saldo = saldoDe(e);
  return [
    `¡Hola ${nombre(e)}! Tu pedido ya está listo para la entrega (${etiquetaLarga(e.fecha_entrega, e.hora_entrega)}).`,
    saldo > 0.004 ? `Recuerda que queda un saldo de ${conBs(saldo)}.` : '',
    '¡Gracias por elegirnos!',
  ]
    .filter((l) => l !== '')
    .join('\n');
}

export function mensajeSaldo(e: EncargoDetalle): string {
  return `¡Hola ${nombre(e)}! Te recuerdo el saldo pendiente de tu pedido: ${conBs(saldoDe(e))}. Cuando puedas, avísame para coordinar el pago. ¡Gracias!`;
}
