import { useEffect, useState } from 'react';
import { getPowerSync } from '../db/database';

export interface EstadoSync {
  conectado: boolean;
  conectando: boolean;
  sincronizadoAlgunaVez: boolean;
  ultimaSync: Date | null;
  subiendo: boolean;
  bajando: boolean;
  error: string | null;
}

const vacio: EstadoSync = { conectado: false, conectando: false, sincronizadoAlgunaVez: false, ultimaSync: null, subiendo: false, bajando: false, error: null };

function leer(): EstadoSync {
  const s = getPowerSync().currentStatus;
  if (!s) return vacio;
  const err = s.dataFlowStatus?.uploadError ?? s.dataFlowStatus?.downloadError;
  return {
    conectado: !!s.connected,
    conectando: !!s.connecting,
    sincronizadoAlgunaVez: !!s.hasSynced,
    ultimaSync: s.lastSyncedAt ?? null,
    subiendo: !!s.dataFlowStatus?.uploading,
    bajando: !!s.dataFlowStatus?.downloading,
    error: err ? String((err as Error).message ?? err) : null,
  };
}

/** Estado en vivo de la sincronización con la nube. */
export function useEstadoSync(): EstadoSync {
  const [estado, setEstado] = useState<EstadoSync>(vacio);
  useEffect(() => {
    setEstado(leer());
    const quitar = getPowerSync().registerListener({ statusChanged: () => setEstado(leer()) });
    return () => quitar();
  }, []);
  return estado;
}
