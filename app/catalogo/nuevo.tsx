import { useRouter } from 'expo-router';
import { FormularioProducto } from '../../src/components/FormularioProducto';
import { crearProducto } from '../../src/db/repos/productos';

export default function NuevoProducto() {
  const router = useRouter();
  return (
    <FormularioProducto
      onGuardar={async (d) => {
        await crearProducto(d);
        router.back();
      }}
    />
  );
}
