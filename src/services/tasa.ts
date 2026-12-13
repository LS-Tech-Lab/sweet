import { borrarAjuste, guardarAjuste, obtenerAjuste } from '../db/repos/ajustes';
import { setTasa } from '../utils/moneda';

export async function cargarTasa(): Promise<{ tasa: number | null; fecha: string | null }> {
  const t = Number(await obtenerAjuste('tasa_bs'));
  const fecha = await obtenerAjuste('tasa_fecha');
  setTasa(Number.isFinite(t) && t > 0 ? t : null);
  return { tasa: Number.isFinite(t) && t > 0 ? t : null, fecha };
}

export async function guardarTasa(valor: number | null): Promise<void> {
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
