import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { FormularioEgreso } from '../../src/components/FormularioEgreso';
import { insertarGasto } from '../../src/db/repos/gastos';

export default function NuevoGasto() {
  const router = useRouter();
  return (
    <FormularioEgreso
      onGuardar={async (d) => {
        await insertarGasto({ fecha: d.fecha, descripcion: d.descripcion, monto: d.monto });
        router.back();
        Alert.alert('Gasto guardado');
      }}
    />
  );
}
