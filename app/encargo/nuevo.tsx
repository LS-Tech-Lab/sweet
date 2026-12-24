import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { FormularioEncargo } from '../../src/components/FormularioEncargo';
import { crearEncargo, obtenerEncargo } from '../../src/db/repos/encargos';
import { useCargar } from '../../src/hooks/useCargar';
import { sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { EncargoDetalle } from '../../src/types';
import { mensajeConfirmacion } from '../../src/utils/mensajes';
import { abrirWhatsApp } from '../../src/utils/whatsapp';

export default function NuevoEncargo() {
  const router = useRouter();
  const { clienteId, duplicarDe } = useLocalSearchParams<{ clienteId?: string; duplicarDe?: string }>();
  const origen = duplicarDe ? duplicarDe : null;
  const { datos: plantilla, cargando } = useCargar<EncargoDetalle | null>(
    async () => (origen ? obtenerEncargo(origen) : null),
    null,
    [origen]
  );

  if (origen && cargando) return null;

  return (
    <FormularioEncargo
      plantilla={plantilla ?? undefined}
      clienteIdInicial={clienteId ? clienteId : undefined}
      onGuardar={async (d, abono) => {
        const id = await crearEncargo(d, abono);
        const { avisos } = await sincronizarRecordatorios(id);
        router.replace(`/encargo/${id}`);
        const nuevo = await obtenerEncargo(id);
        Alert.alert('Encargo guardado', avisos.join('\n') || undefined, [
          { text: 'Cerrar', style: 'cancel' },
          ...(nuevo?.cliente_telefono
            ? [{ text: 'Confirmar por WhatsApp', onPress: () => abrirWhatsApp(nuevo.cliente_telefono, mensajeConfirmacion(nuevo)) }]
            : []),
        ]);
      }}
    />
  );
}
