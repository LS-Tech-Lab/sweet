import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { suscribirCambios } from '../db/database';

/** Carga datos y los refresca cada vez que la pantalla recibe foco. */
export function useCargar<T>(fn: () => Promise<T>, inicial: T, deps: unknown[] = []) {
  const [datos, setDatos] = useState<T>(inicial);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  // Si los datos cambian (por ejemplo, llegan desde otro dispositivo), se vuelve a cargar la pantalla.
  useEffect(() => {
    let cancelado = false;
    let desuscribir: (() => void) | null = null;
    try {
      desuscribir = suscribirCambios(() => !cancelado && setTick((t) => t + 1));
    } catch {
      // la base aún no está lista: se recarga al volver a enfocar la pantalla
    }
    return () => {
      cancelado = true;
      desuscribir?.();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      fnRef
        .current()
        .then((d) => {
          if (vivo) {
            setDatos(d);
            setError(null);
          }
        })
        .catch((e) => vivo && setError(e instanceof Error ? e.message : String(e)))
        .finally(() => vivo && setCargando(false));
      return () => {
        vivo = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick, ...deps])
  );

  const recargar = useCallback(() => setTick((t) => t + 1), []);
  return { datos, cargando, error, recargar };
}
