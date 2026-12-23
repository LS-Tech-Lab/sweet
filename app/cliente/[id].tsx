import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Pantalla } from '../../src/components/Pantalla';
import { Tarjeta } from '../../src/components/Tarjeta';
import { TarjetaEncargo } from '../../src/components/TarjetaEncargo';
import { Vacio } from '../../src/components/Vacio';
import { eliminarCliente, obtenerCliente } from '../../src/db/repos/clientes';
import { listarEncargosDeCliente } from '../../src/db/repos/encargos';
import { useCargar } from '../../src/hooks/useCargar';
import { colores } from '../../src/theme';
import { abrirWhatsApp } from '../../src/utils/whatsapp';
import { Cliente, EncargoDetalle } from '../../src/types';

export default function DetalleCliente() {
  const router = useRouter();
  const id = useLocalSearchParams<{ id: string }>().id;
  const { datos, cargando } = useCargar<{ cliente: Cliente | null; encargos: EncargoDetalle[] }>(
    async () => ({ cliente: await obtenerCliente(id), encargos: await listarEncargosDeCliente(id) }),
    { cliente: null, encargos: [] },
    [id]
  );
  const { cliente, encargos } = datos;

  if (cargando) return null;
  if (!cliente) return <Vacio texto="Cliente no encontrado" />;

  const eliminar = () =>
    Alert.alert('Eliminar cliente', `¿Eliminar a ${cliente.nombre}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarCliente(id);
            router.back();
          } catch (e) {
            Alert.alert('No se puede eliminar', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  return (
    <Pantalla>
      <Tarjeta>
        <Text style={{ fontSize: 20, fontWeight: '700', color: colores.texto }}>{cliente.nombre}</Text>
        {!!cliente.telefono && <Text style={{ color: colores.texto }}>{cliente.telefono}</Text>}
        {!!cliente.notas && <Text style={{ color: colores.suave }}>{cliente.notas}</Text>}
      </Tarjeta>
      <Boton titulo="Nuevo encargo" onPress={() => router.push({ pathname: '/encargo/nuevo', params: { clienteId: String(id) } })} />
      <Boton titulo="Abrir chat de WhatsApp" variante="secundario" onPress={() => abrirWhatsApp(cliente.telefono)} />
      <Text style={{ fontSize: 15, fontWeight: '700', color: colores.texto, marginTop: 8 }}>Encargos</Text>
      {encargos.length === 0 && <Vacio texto="Este cliente aún no tiene encargos." />}
      {encargos.map((e) => (
        <TarjetaEncargo key={e.id} encargo={e} mostrarCliente={false} onPress={() => router.push(`/encargo/${e.id}`)} />
      ))}
      <Boton titulo="Editar cliente" variante="secundario" onPress={() => router.push(`/cliente/editar/${id}`)} />
      <Boton titulo="Eliminar cliente" variante="peligro" onPress={eliminar} />
    </Pantalla>
  );
}
