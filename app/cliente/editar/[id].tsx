import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormularioCliente } from '../../../src/components/FormularioCliente';
import { Vacio } from '../../../src/components/Vacio';
import { actualizarCliente, obtenerCliente } from '../../../src/db/repos/clientes';
import { useCargar } from '../../../src/hooks/useCargar';
import { Cliente } from '../../../src/types';

export default function EditarCliente() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando } = useCargar<Cliente | null>(() => obtenerCliente(id), null, [id]);

  if (cargando) return null;
  if (!datos) return <Vacio texto="Cliente no encontrado" />;
  return (
    <FormularioCliente
      inicial={datos}
      onGuardar={async (d) => {
        await actualizarCliente(id, d);
        router.back();
      }}
    />
  );
}
