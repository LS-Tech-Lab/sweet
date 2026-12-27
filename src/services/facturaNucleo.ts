// Lógica pura de lectura de facturas y coincidencia con materiales (sin Expo, para poder probarla en Node).
import type { Presentacion, UnidadBase } from '../types';

export type MonedaFactura = 'USD' | 'VES';

export interface LineaFacturaExtraida {
  texto: string;
  cantidad: number;
  precio_unit: number | null;
  importe: number | null;
  unidad_sugerida: string | null;
}

export interface FacturaExtraida {
  proveedor: string | null;
  fecha: string | null; // YYYY-MM-DD si la factura la trae clara
  moneda: MonedaFactura;
  tasa_detectada: number | null; // Bs por $1 si la factura imprime la tasa
  total: number | null;
  lineas: LineaFacturaExtraida[];
  notas: string | null;
}

export interface AliasMaterial {
  id: string;
  texto: string;
  material_id: string;
  presentacion_id: string | null;
}

export interface MaterialBasico {
  id: string;
  nombre: string;
  unidad_base: UnidadBase;
  presentaciones: Presentacion[];
}

export interface CoincidenciaMaterial {
  material_id: string;
  presentacion_id: string | null;
  fuente: 'alias' | 'nombre';
}

export interface LineaRevision {
  clave: string;
  textoOriginal: string;
  material_id: string | null;
  presentacion_id: string | null;
  cantidad: number;
  precio_unit: number | null; // en la moneda de la factura
  importe: number; // en la moneda de la factura
  recordarAlias: boolean;
}

export interface AliasPorGuardar {
  texto: string;
  material_id: string;
  presentacion_id: string | null;
}

export interface CompraPreparada {
  moneda: MonedaFactura;
  tasa_bs: number | null;
  totalUsd: number;
  totalOriginal: number;
  lineas: {
    material_id: string | null;
    presentacion_id: string | null;
    descripcion: string;
    cantidad: number;
    precio_unit: number | null; // USD por presentación
    importe: number; // USD
  }[];
  aliases: AliasPorGuardar[];
}

const REG_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'sin', 'para', 'por', 'y', 'o', 'un', 'una']);

const redondear2 = (n: number) => Math.round(n * 100) / 100;

/** Deja un texto listo para comparar nombres de productos/alias: minúsculas, sin acentos ni signos. */
export function normalizarTextoFactura(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[.,](\d)/g, '$1.$2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensSignificativos(texto: string): string[] {
  return normalizarTextoFactura(texto)
    .split(' ')
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/** Prompt para Gemini: extrae datos de facturas/tickets venezolanos en JSON estricto. */
export function construirPromptFactura(): string {
  return `Eres un asistente que lee facturas y tickets de compra de una repostería en Venezuela.
Analiza la imagen y responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta (sin texto adicional):

{
  "proveedor": string | null,
  "fecha": "YYYY-MM-DD" | null,
  "moneda": "USD" | "VES",
  "tasa_detectada": number | null,
  "total": number | null,
  "lineas": [
    {
      "texto": string,
      "cantidad": number,
      "precio_unit": number | null,
      "importe": number | null,
      "unidad_sugerida": string | null
    }
  ],
  "notas": string | null
}

Reglas:
- Si la factura está en bolívares (Bs, Bs., Bs.S, Bs.D, VES) usa "moneda": "VES". Si está en dólares ($, USD, REF) usa "moneda": "USD". Si muestra ambas monedas, elige la moneda de los precios principales y anota la otra referencia en "notas".
- Si la factura imprime la tasa de cambio (ej. "Tasa BCV 45,50"), pon el número en "tasa_detectada".
- Convierte números con formato local (ej. "1.234,50" → 1234.50, "2,50" → 2.5) a números JSON estándar.
- No incluyas filas de SUBTOTAL, IVA, IGTF, DESCUENTO, CAMBIO, VUELTO ni TOTAL dentro de "lineas". Si hay IVA, IGTF o descuento general, resúmelo en "notas".
- En "texto" deja el nombre del producto tal como aparece en la factura (ej. "Harina de trigo 1kg").
- Si un producto dice "2x", "2 UND", etc., usa "cantidad": 2. Si no se ve la cantidad, usa 1.
- Si "precio_unit" o "importe" no se distingue bien, pon null (no inventes números).
- Si la fecha no es legible o falta el año, pon null.
- Si la imagen NO es una factura ni ticket legible, devuelve "lineas": [] y explica el motivo breve en "notas".`;
}

/** Acepta números o strings numéricos con coma decimal o miles con punto ("1.234,50"). */
export function parseNumeroFactura(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor >= 0 ? valor : null;
  if (typeof valor !== 'string') return null;
  let s = valor.trim().replace(/\s+/g, '').replace(/^(bs\.?[sd]?|ves|usd|\$|ref)\s*/i, '');
  if (!s) return null;
  const tieneComa = s.includes(',');
  const tienePunto = s.includes('.');
  if (tieneComa && tienePunto) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (tieneComa) {
    const partes = s.split(',');
    s = partes.length === 2 && partes[1].length <= 4 ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if (tienePunto) {
    const partes = s.split('.');
    if (partes.length > 2) s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function limpiarJson(texto: string): string {
  const sinBloques = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (sinBloques.startsWith('{') && sinBloques.endsWith('}')) return sinBloques;
  const inicio = sinBloques.indexOf('{');
  const fin = sinBloques.lastIndexOf('}');
  if (inicio !== -1 && fin > inicio) return sinBloques.slice(inicio, fin + 1);
  return sinBloques;
}

/** Convierte y valida el JSON devuelto por Gemini en una FacturaExtraida segura. */
export function extraerJsonFactura(texto: string): FacturaExtraida {
  let crudo: unknown;
  try {
    crudo = JSON.parse(limpiarJson(texto));
  } catch {
    throw new Error('No se pudo entender la lectura de la factura. Intenta con otra foto más clara.');
  }
  if (typeof crudo !== 'object' || crudo === null || Array.isArray(crudo)) {
    throw new Error('La lectura de la factura vino incompleta. Intenta con otra foto.');
  }
  const o = crudo as Record<string, unknown>;
  const monedaTxt = typeof o.moneda === 'string' ? o.moneda.trim().toUpperCase() : 'USD';
  const moneda: MonedaFactura =
    monedaTxt === 'VES' || monedaTxt === 'BS' || monedaTxt === 'BS.S' || monedaTxt === 'BS.D' || monedaTxt === 'VEF' || monedaTxt.includes('BOLIV')
      ? 'VES'
      : 'USD';

  const fechaCruda = typeof o.fecha === 'string' ? o.fecha.trim() : '';
  const fecha = REG_FECHA.test(fechaCruda) ? fechaCruda : null;
  const proveedor = typeof o.proveedor === 'string' && o.proveedor.trim() ? o.proveedor.trim() : null;
  const notas = typeof o.notas === 'string' && o.notas.trim() ? o.notas.trim() : null;
  const tasa = parseNumeroFactura(o.tasa_detectada);
  const tasa_detectada = tasa !== null && tasa > 0 ? tasa : null;
  const totalCrudo = parseNumeroFactura(o.total);
  const total = totalCrudo !== null && totalCrudo > 0 ? redondear2(totalCrudo) : null;

  const lineasRaw = Array.isArray(o.lineas) ? o.lineas : [];
  const lineas: LineaFacturaExtraida[] = [];
  for (const item of lineasRaw) {
    if (typeof item !== 'object' || item === null) continue;
    const l = item as Record<string, unknown>;
    const desc = typeof l.texto === 'string' ? l.texto.trim() : '';
    if (!desc) continue;
    const cantRaw = parseNumeroFactura(l.cantidad);
    const cantidad = cantRaw !== null && cantRaw > 0 ? cantRaw : 1;
    let precioUnit = parseNumeroFactura(l.precio_unit);
    let importe = parseNumeroFactura(l.importe);
    if (precioUnit !== null && precioUnit <= 0) precioUnit = null;
    if (importe !== null && importe <= 0) importe = null;
    if (precioUnit === null && importe !== null) precioUnit = importe / cantidad;
    if (importe === null && precioUnit !== null) importe = cantidad * precioUnit;
    lineas.push({
      texto: desc,
      cantidad,
      precio_unit: precioUnit !== null ? Math.round(precioUnit * 10000) / 10000 : null,
      importe: importe !== null ? redondear2(importe) : null,
      unidad_sugerida: typeof l.unidad_sugerida === 'string' && l.unidad_sugerida.trim() ? l.unidad_sugerida.trim() : null,
    });
  }

  return { proveedor, fecha, moneda, tasa_detectada, total, lineas, notas };
}

/** Extrae el texto JSON de la respuesta REST de Gemini y traduce errores comunes a español cotidiano. */
export function extraerRespuestaGemini(json: unknown): FacturaExtraida {
  if (typeof json !== 'object' || json === null) {
    throw new Error('Respuesta inesperada al leer la factura.');
  }
  const o = json as Record<string, unknown>;
  if (typeof o.error === 'object' && o.error !== null) {
    const err = o.error as { message?: string };
    throw new Error(err.message || 'El servicio no pudo leer la factura.');
  }
  const candidates = Array.isArray(o.candidates) ? o.candidates : [];
  if (candidates.length === 0) {
    throw new Error('No se pudo leer la foto. Asegúrate de que se vea bien la factura y vuelve a intentar.');
  }
  const primero = candidates[0] as { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string };
  const parts = primero.content?.parts ?? [];
  const texto = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text!)
    .join('\n')
    .trim();
  if (!texto) {
    throw new Error('La lectura llegó vacía. Intenta tomar la foto más cerca y con buena luz.');
  }
  return extraerJsonFactura(texto);
}

/** Convierte un texto de cantidad/peso (ej. "1 kg", "500g", "1 lt") a unidad base para sugerir la presentación. */
function extraerCantidadBase(texto: string, unidadBase: UnidadBase): number | null {
  const s = normalizarTextoFactura(texto);
  const regex = /(\d+(?:\.\d+)?)\s*(kg|kilos?|g|gr|grs|gramos?|l|lt|lts|litros?|ml|cc|un|und|u|unidades?|pza|piezas?)\b/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(s)) !== null) {
    const n = Number(m[1]);
    if (!Number.isFinite(n) || n <= 0) continue;
    const u = m[2];
    if (unidadBase === 'g') {
      if (u.startsWith('k')) return n * 1000;
      if (u.startsWith('g')) return n;
    } else if (unidadBase === 'ml') {
      if (u.startsWith('l')) return n * 1000;
      if (u === 'ml' || u === 'cc') return n;
    } else {
      if (u.startsWith('u') || u.startsWith('p')) return n;
    }
  }
  return null;
}

function elegirPresentacion(material: MaterialBasico, textoFactura: string, preferidaId?: string | null): string | null {
  if (preferidaId && material.presentaciones.some((p) => p.id === preferidaId)) return preferidaId;
  if (material.presentaciones.length === 0) return null;
  const cant = extraerCantidadBase(textoFactura, material.unidad_base);
  if (cant !== null) {
    const exacta = material.presentaciones.find((p) => Math.abs(p.cantidad_base - cant) < 0.01);
    if (exacta) return exacta.id;
  }
  const def = material.presentaciones.find((p) => p.es_default) ?? material.presentaciones[0];
  return def.id;
}

/**
 * Busca el mejor material para un texto de factura:
 * 1) Alias exacto guardado antes (`material_alias`).
 * 2) Nombre exacto del material (sin acentos/mayúsculas).
 * 3) Coincidencia fuerte de palabras (todas las palabras del material presentes en la línea).
 */
export function buscarCoincidencia(
  textoFactura: string,
  aliases: AliasMaterial[],
  materiales: MaterialBasico[]
): CoincidenciaMaterial | null {
  const norm = normalizarTextoFactura(textoFactura);
  if (!norm) return null;
  const porId = new Map(materiales.map((m) => [m.id, m]));

  // 1) Alias exacto
  for (const a of aliases) {
    if (normalizarTextoFactura(a.texto) !== norm) continue;
    const mat = porId.get(a.material_id);
    if (!mat) continue;
    return {
      material_id: mat.id,
      presentacion_id: elegirPresentacion(mat, textoFactura, a.presentacion_id),
      fuente: 'alias',
    };
  }

  // 2) Nombre exacto de material
  for (const mat of materiales) {
    if (normalizarTextoFactura(mat.nombre) !== norm) continue;
    return {
      material_id: mat.id,
      presentacion_id: elegirPresentacion(mat, textoFactura),
      fuente: 'nombre',
    };
  }

  // 3) Alias contenido o coincidencia fuerte de palabras del material (ej. "HARINA DE TRIGO 1KG" -> "Harina de trigo")
  const tokensLinea = new Set(tokensSignificativos(textoFactura));
  let mejor: { mat: MaterialBasico; presId: string | null; fuente: 'alias' | 'nombre'; score: number } | null = null;

  for (const a of aliases) {
    const tAlias = tokensSignificativos(a.texto);
    if (tAlias.length === 0) continue;
    if (tAlias.every((t) => tokensLinea.has(t))) {
      const mat = porId.get(a.material_id);
      if (!mat) continue;
      const score = tAlias.length * 10 + 5;
      if (!mejor || score > mejor.score) {
        mejor = { mat, presId: a.presentacion_id, fuente: 'alias', score };
      }
    }
  }

  for (const mat of materiales) {
    const tMat = tokensSignificativos(mat.nombre);
    if (tMat.length === 0) continue;
    if (tMat.every((t) => tokensLinea.has(t))) {
      const score = tMat.length * 10;
      if (!mejor || score > mejor.score) {
        mejor = { mat, presId: null, fuente: 'nombre', score };
      }
    }
  }

  if (!mejor) return null;
  return {
    material_id: mejor.mat.id,
    presentacion_id: elegirPresentacion(mejor.mat, textoFactura, mejor.presId),
    fuente: mejor.fuente,
  };
}

/** Convierte un monto de la moneda de la factura a dólares ($). */
export function convertirMontoAUsd(monto: number, moneda: MonedaFactura, tasaBs: number | null): number {
  if (moneda === 'USD') return redondear2(monto);
  if (tasaBs === null || !Number.isFinite(tasaBs) || tasaBs <= 0) {
    throw new Error('Escribe una tasa de cambio válida (Bs por $1) para convertir la factura.');
  }
  return redondear2(monto / tasaBs);
}

/** Prepara las líneas en USD y los alias nuevos a recordar al guardar la compra. */
export function prepararCompraDesdeFactura(
  lineas: LineaRevision[],
  moneda: MonedaFactura,
  tasaBs: number | null,
  materiales: MaterialBasico[],
  aliasesExistentes: AliasMaterial[]
): CompraPreparada {
  if (lineas.length === 0) {
    throw new Error('Agrega al menos un artículo para guardar la compra.');
  }
  if (moneda === 'VES' && (tasaBs === null || !Number.isFinite(tasaBs) || tasaBs <= 0)) {
    throw new Error('Escribe una tasa de cambio válida (Bs por $1) para convertir la factura.');
  }
  const factor = moneda === 'VES' ? 1 / tasaBs! : 1;
  const matPorId = new Map(materiales.map((m) => [m.id, m]));
  const aliasPorNorm = new Map(aliasesExistentes.map((a) => [normalizarTextoFactura(a.texto), a]));

  const salida: CompraPreparada['lineas'] = [];
  const aliases: AliasPorGuardar[] = [];
  let totalOriginal = 0;

  for (const l of lineas) {
    if (!Number.isFinite(l.cantidad) || l.cantidad <= 0) {
      throw new Error(`Cantidad inválida en "${l.textoOriginal}".`);
    }
    if (!Number.isFinite(l.importe) || l.importe <= 0) {
      throw new Error(`Falta el monto en "${l.textoOriginal}".`);
    }
    totalOriginal += l.importe;
    const mat = l.material_id ? matPorId.get(l.material_id) ?? null : null;
    const pres = mat && l.presentacion_id ? mat.presentaciones.find((p) => p.id === l.presentacion_id) ?? null : null;
    const importeUsd = redondear2(l.importe * factor);
    const precioUnitUsd = mat ? Math.round((importeUsd / l.cantidad) * 10000) / 10000 : null;
    const descripcion = mat ? `${mat.nombre}${pres ? ` (${pres.descripcion})` : ''}` : l.textoOriginal.trim();

    salida.push({
      material_id: mat?.id ?? null,
      presentacion_id: pres?.id ?? null,
      descripcion,
      cantidad: l.cantidad,
      precio_unit: precioUnitUsd,
      importe: importeUsd,
    });

    if (l.recordarAlias && mat) {
      const textoNorm = normalizarTextoFactura(l.textoOriginal);
      const nombreNorm = normalizarTextoFactura(mat.nombre);
      const existente = aliasPorNorm.get(textoNorm);
      const cambio = !existente || existente.material_id !== mat.id || existente.presentacion_id !== (pres?.id ?? null);
      if (textoNorm && textoNorm !== nombreNorm && cambio) {
        aliases.push({ texto: l.textoOriginal.trim(), material_id: mat.id, presentacion_id: pres?.id ?? null });
        aliasPorNorm.set(textoNorm, { id: 'nuevo', texto: l.textoOriginal.trim(), material_id: mat.id, presentacion_id: pres?.id ?? null });
      }
    }
  }

  const totalUsd = redondear2(salida.reduce((s, l) => s + l.importe, 0));
  return {
    moneda,
    tasa_bs: moneda === 'VES' ? tasaBs : null,
    totalUsd,
    totalOriginal: redondear2(totalOriginal),
    lineas: salida,
    aliases,
  };
}
