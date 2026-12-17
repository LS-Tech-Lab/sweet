import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { DIRECCION_NEGOCIO, INSTAGRAM_NEGOCIO, NOMBRE_NEGOCIO, TELEFONO_NEGOCIO } from '../config/negocio';
import { obtenerEncargo } from '../db/repos/encargos';
import { listarPagosDeEncargo } from '../db/repos/pagos';
import { EncargoDetalle, Pago, etiquetaEstado } from '../types';
import { etiquetaFecha, etiquetaLarga } from '../utils/fechas';
import { LOGO_BASE64 } from '../utils/logoBase64';
import { bolivares, dinero, getTasa } from '../utils/moneda';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl2br = (s: string) => esc(s).replace(/\n/g, '<br/>');

function construirHtml(e: EncargoDetalle, pagos: Pago[]): string {
  const saldo = Math.max(e.saldo, 0);
  const filasPagos = pagos.length
    ? pagos.map((p) => `<tr><td>${esc(etiquetaFecha(p.fecha))} · ${p.tipo === 'abono' ? 'Abono' : 'Saldo'}</td><td class="der">${dinero(p.monto)}</td></tr>`).join('')
    : '<tr><td colspan="2" class="suave">Sin pagos registrados</td></tr>';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<style>
  body { font-family: Helvetica, Arial, sans-serif; color: #3B2415; padding: 36px 40px; }
  .cab { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #E24294; padding-bottom: 14px; }
  .cab img { height: 70px; }
  .marca { font-size: 28px; font-weight: 800; color: #E24294; }
  .marca span { color: #5C3A21; }
  .contacto { font-size: 11px; color: #8C7A70; margin-top: 4px; }
  h2 { font-size: 16px; margin: 26px 0 8px; color: #C42E7C; text-transform: uppercase; letter-spacing: 1px; }
  .caja { background: #FFF4F9; border-radius: 12px; padding: 14px 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 7px 0; border-bottom: 1px solid #F3E3EB; }
  .der { text-align: right; font-weight: 700; }
  .suave { color: #8C7A70; }
  .total td { border-bottom: none; font-size: 16px; }
  .saldo { color: ${saldo > 0.004 ? '#C8372D' : '#2F8F68'}; }
  .pie { margin-top: 34px; text-align: center; font-size: 13px; color: #8C7A70; }
</style></head><body>
  <div class="cab">
    <img src="${LOGO_BASE64}"/>
    <div>
      <div class="marca">Sweet <span>Mila's</span></div>
      <div class="contacto">${esc(TELEFONO_NEGOCIO)} · ${esc(INSTAGRAM_NEGOCIO)}<br/>${esc(DIRECCION_NEGOCIO)}</div>
    </div>
  </div>

  <h2>Comprobante de pedido Nº ${e.id}</h2>
  <div class="caja">
    <table>
      <tr><td class="suave">Cliente</td><td class="der">${esc(e.cliente_nombre)}</td></tr>
      <tr><td class="suave">Entrega</td><td class="der">${esc(etiquetaLarga(e.fecha_entrega, e.hora_entrega))}</td></tr>
      <tr><td class="suave">Estado</td><td class="der">${esc(etiquetaEstado(e.estado))}</td></tr>
    </table>
  </div>

  <h2>Detalle</h2>
  <div style="font-size:14px; line-height:1.6;">${nl2br(e.descripcion)}</div>
  ${e.notas ? `<div class="suave" style="font-size:13px; margin-top:8px;">Notas: ${nl2br(e.notas)}</div>` : ''}

  <h2>Pagos</h2>
  <table>${filasPagos}</table>

  <h2>Resumen</h2>
  <table>
    <tr><td>Total</td><td class="der">${dinero(e.precio_total)}</td></tr>
    <tr><td>Pagado</td><td class="der">${dinero(e.pagado)}</td></tr>
    <tr class="total"><td><b>Saldo</b></td><td class="der saldo">${dinero(saldo)}</td></tr>
  </table>
  ${
    getTasa()
      ? `<table style="margin-top:8px"><tr><td class="suave">Total en Bs (tasa ${getTasa()})</td><td class="der">${bolivares(e.precio_total)}</td></tr>
         <tr><td class="suave">Saldo en Bs</td><td class="der">${bolivares(saldo)}</td></tr></table>`
      : ''
  }

  <div class="pie">¡Gracias por tu preferencia!<br/>${esc(NOMBRE_NEGOCIO)}</div>
</body></html>`;
}

/** Genera el comprobante en PDF y abre el menú de compartir (WhatsApp, correo, etc.). */
export async function compartirComprobante(encargoId: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
  const e = await obtenerEncargo(encargoId);
  if (!e) throw new Error('Encargo no encontrado.');
  const pagos = await listarPagosDeEncargo(encargoId);

  const { uri } = await Print.printToFileAsync({ html: construirHtml(e, pagos), width: 595, height: 842 });

  const limpio =
    e.cliente_nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cliente';
  const destino = new File(Paths.cache, `comprobante-${limpio}-${e.fecha_entrega}.pdf`);
  if (destino.exists) destino.delete();
  new File(uri).copy(destino);

  await Sharing.shareAsync(destino.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Compartir comprobante' });
}
