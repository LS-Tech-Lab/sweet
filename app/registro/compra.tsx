import { useRouter } from 'expo-router';
import { FormularioEgreso } from '../../src/components/FormularioEgreso';
import { insertarCompra } from '../../src/db/repos/compras';

export default function NuevaCompra() {
  const router = useRouter();
  return (
    <FormularioEgreso
      conProveedor
      onGuardar={async (d) => {
        await insertarCompra(d);
        router.back();
      }}
    />
  );
}
