import { borrarAjuste, guardarAjuste, obtenerAjuste } from '../db/repos/ajustes';
import { construirPromptFactura, extraerRespuestaGemini } from './facturaNucleo';
import type { FacturaExtraida } from './facturaNucleo';

const CLAVE_API_KEY = 'gemini_api_key';
const CLAVE_MODELO = 'gemini_modelo';
export const MODELO_GEMINI_DEFECTO = 'gemini-flash-latest';

export interface ConfigFactura {
  apiKey: string;
  modelo: string;
}

export async function cargarConfigFactura(): Promise<ConfigFactura> {
  const [key, modelo] = await Promise.all([
    obtenerAjuste(CLAVE_API_KEY).catch(() => null),
    obtenerAjuste(CLAVE_MODELO).catch(() => null),
  ]);
  return {
    apiKey: key?.trim() ?? '',
    modelo: modelo?.trim() || MODELO_GEMINI_DEFECTO,
  };
}

export async function guardarApiKeyGemini(apiKey: string): Promise<void> {
  const limpia = apiKey.trim();
  if (!limpia) await borrarAjuste(CLAVE_API_KEY);
  else await guardarAjuste(CLAVE_API_KEY, limpia);
}

export async function guardarModeloGemini(modelo: string): Promise<void> {
  const limpio = modelo.trim();
  if (!limpio || limpio === MODELO_GEMINI_DEFECTO) await borrarAjuste(CLAVE_MODELO);
  else await guardarAjuste(CLAVE_MODELO, limpio);
}

function mensajeErrorHttp(status: number, detalle?: string): string {
  const d = (detalle ?? '').toLowerCase();
  if (status === 401 || status === 403 || d.includes('api key not valid') || d.includes('api_key_invalid')) {
    return 'La clave de Gemini no es válida o no tiene permiso. Revísala en Ajustes → Lectura de facturas.';
  }
  if (status === 404 || d.includes('not found')) {
    return 'No se encontró el modelo de lectura configurado. Revisa Ajustes → Lectura de facturas → Avanzado.';
  }
  if (status === 429 || d.includes('quota') || d.includes('rate')) {
    return 'Se alcanzó el límite temporal de lecturas gratuitas. Espera un minuto y vuelve a intentar.';
  }
  if (status >= 500) {
    return 'El servicio de lectura está ocupado en este momento. Intenta de nuevo en unos segundos.';
  }
  return detalle ? `No se pudo leer la factura: ${detalle}` : `No se pudo leer la factura (error ${status}).`;
}

/** Envía la foto en base64 a Gemini y devuelve los datos detectados de la factura. */
export async function analizarFacturaConGemini(
  imagenBase64: string,
  mimeType = 'image/jpeg',
  f: typeof fetch = fetch,
  tiempoMs = 45_000
): Promise<FacturaExtraida> {
  const cfg = await cargarConfigFactura();
  if (!cfg.apiKey) {
    throw new Error('Primero agrega tu clave gratuita de Gemini para leer facturas.');
  }
  if (!imagenBase64) {
    throw new Error('No se pudo cargar la imagen. Vuelve a tomar o elegir la foto.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.modelo)}:generateContent`;
  const ctrl = new AbortController();
  const temporizador = setTimeout(() => ctrl.abort(), tiempoMs);

  try {
    const r = await f(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cfg.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: construirPromptFactura() },
              {
                inline_data: {
                  mime_type: mimeType || 'image/jpeg',
                  data: imagenBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0,
        },
      }),
    });

    const cuerpo = await r.json().catch(() => null);
    if (!r.ok) {
      const msg = (cuerpo as { error?: { message?: string } } | null)?.error?.message;
      throw new Error(mensajeErrorHttp(r.status, msg));
    }
    return extraerRespuestaGemini(cuerpo);
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('La lectura tardó demasiado. Revisa tu señal e intenta de nuevo.');
    }
    if (e instanceof TypeError) {
      throw new Error('Sin conexión a internet. Necesitas señal solo para leer la foto.');
    }
    throw e;
  } finally {
    clearTimeout(temporizador);
  }
}
