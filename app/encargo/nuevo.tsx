import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { FormularioEncargo } from '../../src/components/FormularioEncargo';
import { crearEncargo } from '../../src/db/repos/encargos';
import { sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';

export default function NuevoEncargo() {
  const router = useRouter();
  const { clienteId } = useLocalSearchParams<{ clienteId?: string }>();

  return (
    <FormularioEncargo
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
