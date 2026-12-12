import { useRouter } from 'expo-router';
import { FormularioCliente } from '../../src/components/FormularioCliente';
import { crearCliente } from '../../src/db/repos/clientes';

export default function NuevoCliente() {
  const router = useRouter();
  return (
    <FormularioCliente
      onGuardar={async (d) => {
        await crearCliente(d);
        router.back();
      }}
    />
  );
}
