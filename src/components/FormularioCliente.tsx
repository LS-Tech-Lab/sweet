import { useState } from 'react';
import { Alert } from 'react-native';
import { Cliente, DatosCliente } from '../types';
import { vacioANull } from '../utils/validacion';
import { Boton } from './Boton';
import { Campo } from './Campo';
import { Pantalla } from './Pantalla';

interface Props {
  inicial?: Cliente;
  onGuardar: (d: DatosCliente) => Promise<void>;
}

export function FormularioCliente({ inicial, onGuardar }: Props) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [telefono, setTelefono] = useState(inicial?.telefono ?? '');
  const [notas, setNotas] = useState(inicial?.notas ?? '');
  const [errorNombre, setErrorNombre] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (nombre.trim() === '') return setErrorNombre('El nombre es obligatorio');
    setErrorNombre('');
    setGuardando(true);
    try {
      await onGuardar({ nombre: nombre.trim(), telefono: vacioANull(telefono), notas: vacioANull(notas) });
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errorNombre} autoCapitalize="words" />
      <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
      <Campo etiqueta="Notas" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar" onPress={guardar} cargando={guardando} />
    </Pantalla>
  );
}
