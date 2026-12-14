// Cliente de DolarApi (Venezuela): https://ve.dolarapi.com  ·  código: github.com/enzonotario/dolarapi.com
// "oficial" = dólar BCV · "paralelo" = dólar paralelo (Yadio). Solo se envía una petición GET; no se manda ningún dato de la app.
export type FuenteTasa = 'oficial' | 'paralelo';

export const URL_BASE = 'https://ve.dolarapi.com/v1/dolares';

export interface CotizacionVE {
  valor: number; // bolívares por 1 $
  fechaFuente: string | null; // fecha que publica la fuente (ISO), ej. 2026-12-08T00:00:00-04:00
}

/** Extrae el valor de la respuesta. La API usa `promedio` (BCV/paralelo); se aceptan `venta` o `compra` como respaldo. */
export function extraerValor(json: unknown): CotizacionVE {
  if (typeof json !== 'object' || json === null) throw new Error('Respuesta inesperada de DolarApi.');
  const o = json as Record<string, unknown>;
  const valor = [o.promedio, o.venta, o.compra].find((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0);
  if (valor === undefined || valor > 10_000_000) throw new Error('DolarApi no devolvió una tasa válida.');
  return { valor, fechaFuente: typeof o.fechaActualizacion === 'string' ? o.fechaActualizacion : null };
}

export async function consultarTasa(fuente: FuenteTasa, f: typeof fetch = fetch, tiempoMs = 8000): Promise<CotizacionVE> {
  const ctrl = new AbortController();
  const temporizador = setTimeout(() => ctrl.abort(), tiempoMs);
  try {
    const r = await f(`${URL_BASE}/${fuente}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`DolarApi respondió ${r.status}.`);
    return extraerValor(await r.json());
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw new Error('DolarApi tardó demasiado en responder.');
    if (e instanceof TypeError) throw new Error('Sin conexión a internet.');
    throw e;
  } finally {
    clearTimeout(temporizador);
  }
}
