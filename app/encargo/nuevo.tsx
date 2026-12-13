import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { FormularioEncargo } from '../../src/components/FormularioEncargo';
import { crearEncargo, obtenerEncargo } from '../../src/db/repos/encargos';
import { useCargar } from '../../src/hooks/useCargar';
import { sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { EncargoDetalle } from '../../src/types';

export default function NuevoEncargo() {
  const router = useRouter();
  const { clienteId, duplicarDe } = useLocalSearchParams<{ clienteId?: string; duplicarDe?: string }>();
  const origen = duplicarDe ? Number(duplicarDe) : null;
  const { datos: plantilla, cargando } = useCargar<EncargoDetalle | null>(
    async () => (origen ? obtenerEncargo(origen) : null),
    null,
    [origen]
  );

  if (origen && cargando) return null;

  return (
    <FormularioEncargo
      plantilla={plantilla ?? undefined}
      clienteIdInicial={clienteId ? Number(clienteId) : undefined}
      onGuardar={async (d, abono) => {
        const id = await crearEncargo(d, abono);
        const { avisos } = await sincronizarRecordatorios(id);
        if (avisos.length) Alert.alert('Aviso', avisos.join('\n'));
        router.replace(`/encargo/${id}`);
      }}
    />
  );
}
