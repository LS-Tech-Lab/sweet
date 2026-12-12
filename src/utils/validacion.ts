/** Convierte texto a monto >= 0. Vacío = 0. Devuelve null si es inválido. */
export function parseMonto(texto: string): number | null {
  const t = texto.trim().replace(',', '.');
  if (t === '') return 0;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const vacioANull = (s: string) => (s.trim() === '' ? null : s.trim());
