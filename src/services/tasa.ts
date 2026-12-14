import { borrarAjuste, guardarAjuste, obtenerAjuste } from '../db/repos/ajustes';
import { setTasa } from '../utils/moneda';
import { FuenteTasa, consultarTasa } from './dolarApi';

export type ModoTasa = 'auto' | 'manual';

export interface EstadoTasa {
  tasa: number | null; // Bs por $1
  fecha: string | null; // cuándo se guardó/consultó por última vez
  modo: ModoTasa;
  fuente: FuenteTasa;
  fechaFuente: string | null; // fecha que publica la fuente (solo modo automático)
}

const HORAS_VIGENCIA = 6;

/** Lee la tasa guardada y la deja disponible para toda la app. Por defecto el modo es automático. */
export async function cargarTasa(): Promise<EstadoTasa> {
  const [t, fecha, modo, fuente, fechaFuente] = await Promise.all([
    obtenerAjuste('tasa_bs'),
    obtenerAjuste('tasa_fecha'),
    obtenerAjuste('tasa_modo'),
    obtenerAjuste('tasa_fuente'),
    obtenerAjuste('tasa_fecha_fuente'),
  ]);
  const n = Number(t);
  const tasa = t !== null && Number.isFinite(n) && n > 0 ? n : null;
  setTasa(tasa);
  return {
    tasa,
    fecha,
    modo: modo === 'manual' ? 'manual' : 'auto',
    fuente: fuente === 'paralelo' ? 'paralelo' : 'oficial',
    fechaFuente,
  };
}

export async function establecerModo(modo: ModoTasa, fuente?: FuenteTasa): Promise<void> {
  await guardarAjuste('tasa_modo', modo);
  if (fuente) await guardarAjuste('tasa_fuente', fuente);
}

/** Guarda una tasa escrita a mano (pasa a modo manual). Con null la elimina y deja de mostrar bolívares. */
export async function guardarTasaManual(valor: number | null): Promise<void> {
  await guardarAjuste('tasa_modo', 'manual');
  await borrarAjuste('tasa_fecha_fuente');
  if (valor === null) {
    await borrarAjuste('tasa_bs');
    await borrarAjuste('tasa_fecha');
    setTasa(null);
    return;
  }
  await guardarAjuste('tasa_bs', String(valor));
  await guardarAjuste('tasa_fecha', new Date().toISOString());
  setTasa(valor);
}

export interface ResultadoActualizacion {
  estado: EstadoTasa;
  consultado: boolean; // false si no hizo falta consultar
  error: string | null; // si falla, se conserva la última tasa guardada
}

/**
 * Modo automático: consulta DolarApi si la tasa tiene más de 6 horas (o si `forzar`).
 * Sin internet o con error, no pasa nada: se sigue usando la última tasa guardada.
 */
export async function actualizarTasaAuto(forzar = false): Promise<ResultadoActualizacion> {
  const estado = await cargarTasa();
  if (estado.modo !== 'auto') return { estado, consultado: false, error: null };
  const reciente = estado.tasa !== null && estado.fecha !== null && Date.now() - new Date(estado.fecha).getTime() < HORAS_VIGENCIA * 3600_000;
  if (!forzar && reciente) return { estado, consultado: false, error: null };

  try {
    const c = await consultarTasa(estado.fuente);
    await guardarAjuste('tasa_bs', String(c.valor));
    await guardarAjuste('tasa_fecha', new Date().toISOString());
    if (c.fechaFuente) await guardarAjuste('tasa_fecha_fuente', c.fechaFuente);
    else await borrarAjuste('tasa_fecha_fuente');
    return { estado: await cargarTasa(), consultado: true, error: null };
  } catch (e) {
    return { estado, consultado: true, error: e instanceof Error ? e.message : String(e) };
  }
}
