import { useState } from 'react';
import { Alert, View } from 'react-native';
import { DatosProducto, Producto } from '../types';
import { parseMonto, vacioANull } from '../utils/validacion';
import { Boton } from './Boton';
import { SelectorReceta } from './SelectorReceta';
import { Campo } from './Campo';
import { Pantalla } from './Pantalla';

interface Props {
  inicial?: Producto;
  onGuardar: (d: DatosProducto) => Promise<void>;
  onEliminar?: () => Promise<void>;
}

export function FormularioProducto({ inicial, onGuardar, onEliminar }: Props) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [precio, setPrecio] = useState(inicial ? String(inicial.precio) : '');
  const [notas, setNotas] = useState(inicial?.notas ?? '');
  const [recetaId, setRecetaId] = useState<string | null>(inicial?.receta_id ?? null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const e: Record<string, string> = {};
    const p = parseMonto(precio);
    if (nombre.trim() === '') e.nombre = 'Escribe el nombre del producto';
    if (p === null || p <= 0) e.precio = 'Ingresa un precio mayor a 0';
    setErrores(e);
    if (Object.keys(e).length > 0 || p === null) return;
    setGuardando(true);
    try {
      await onGuardar({ nombre: nombre.trim(), precio: p, notas: vacioANull(notas), receta_id: recetaId });
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = () =>
    Alert.alert('Eliminar producto', `¿Eliminar "${inicial?.nombre}" del catálogo? Los encargos ya creados no cambian.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await onEliminar?.();
          } catch (err) {
            Alert.alert('No se pudo eliminar', err instanceof Error ? err.message : String(err));
          }
        },
      },
    ]);

  return (
    <Pantalla>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} placeholder="Ej: Torta de chocolate (20 personas)" />
      <Campo etiqueta="Precio" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad" error={errores.precio} placeholder="0" />
      <SelectorReceta valor={recetaId} onChange={setRecetaId} />
      <Campo etiqueta="Notas (opcional)" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar" onPress={guardar} cargando={guardando} />
      {onEliminar && (
        <View style={{ marginTop: 4 }}>
          <Boton titulo="Eliminar producto" variante="peligro" onPress={eliminar} />
        </View>
      )}
    </Pantalla>
  );
}
