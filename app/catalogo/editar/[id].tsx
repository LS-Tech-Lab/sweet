import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormularioProducto } from '../../../src/components/FormularioProducto';
import { Vacio } from '../../../src/components/Vacio';
import { actualizarProducto, eliminarProducto, obtenerProducto } from '../../../src/db/repos/productos';
import { useCargar } from '../../../src/hooks/useCargar';
import { Producto } from '../../../src/types';

export default function EditarProducto() {
  const router = useRouter();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando } = useCargar<Producto | null>(() => obtenerProducto(id), null, [id]);

  if (cargando) return null;
  if (!datos) return <Vacio texto="Producto no encontrado" />;
  return (
    <FormularioProducto
      inicial={datos}
      onGuardar={async (d) => {
        await actualizarProducto(id, d);
        router.back();
      }}
      onEliminar={async () => {
        await eliminarProducto(id);
        router.back();
      }}
    />
  );
}
