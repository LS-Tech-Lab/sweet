import { useSyncExternalStore } from 'react';

// Moneda principal ($). Opcionalmente se muestra el equivalente en bolívares según la tasa guardada en Ajustes.
export const MONEDA = '$';
export const dinero = (n: number) => `${MONEDA}${n.toFixed(2)}`;

let tasaBs: number | null = null;
export const getTasa = () => tasaBs;
const oyentes = new Set<() => void>();
export const setTasa = (t: number | null) => {
  const nueva = t !== null && t > 0 ? t : null;
  if (nueva === tasaBs) return;
  tasaBs = nueva;
  oyentes.forEach((f) => f());
};

/** Hook: re-renderiza el componente cuando cambia la tasa (por ejemplo, al actualizarse sola). */
export function useTasa(): number | null {
  return useSyncExternalStore(
    (cb) => {
      oyentes.add(cb);
      return () => {
        oyentes.delete(cb);
      };
    },
    () => tasaBs
  );
}

/** 1234.5 -> "1.234,50" */
export function formatoEs(n: number): string {
  const [ent, dec] = n.toFixed(2).split('.');
  return `${ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
}

/** Equivalente en Bs de un monto en $, o null si no hay tasa configurada. */
export function bolivares(n: number): string | null {
  return tasaBs ? `Bs ${formatoEs(n * tasaBs)}` : null;
}
