import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { FormularioEncargo } from '../../../src/components/FormularioEncargo';
import { Vacio } from '../../../src/components/Vacio';
import { actualizarEncargo, obtenerEncargo } from '../../../src/db/repos/encargos';
import { useCargar } from '../../../src/hooks/useCargar';
import { cancelarRecordatorios, sincronizarRecordatorios } from '../../../src/services/recordatoriosEncargo';
import { ESTADOS_FINALES, EncargoDetalle } from '../../../src/types';

export default function EditarEncargo() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando } = useCargar<EncargoDetalle | null>(() => obtenerEncargo(id), null, [id]);

  if (cargando) return null;
  if (!datos) return <Vacio texto="Encargo no encontrado" />;

  return (
    <FormularioEncargo
      inicial={datos}
      onGuardar={async (d) => {
        await actualizarEncargo(id, d);
        if (ESTADOS_FINALES.includes(d.estado)) {
          await cancelarRecordatorios(id);
        } else {
          const { avisos } = await sincronizarRecordatorios(id);
          if (avisos.length) Alert.alert('Aviso', avisos.join('\n'));
        }
        router.back();
      }}
    />
  );
}
