import { useState } from 'react';
import { Alert } from 'react-native';
import { DatosEgreso } from '../db/repos/compras';
import { hoyISO } from '../utils/fechas';
import { parseMonto, vacioANull } from '../utils/validacion';
import { Boton } from './Boton';
import { Campo } from './Campo';
import { Pantalla } from './Pantalla';
import { SelectorFecha } from './SelectorFecha';

interface Props {
  conProveedor?: boolean; // true = compra, false = gasto
  onGuardar: (d: DatosEgreso) => Promise<void>;
}

export function FormularioEgreso({ conProveedor = false, onGuardar }: Props) {
  const [fecha, setFecha] = useState(hoyISO());
  const [proveedor, setProveedor] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const e: Record<string, string> = {};
    const m = parseMonto(monto);
    if (descripcion.trim() === '') e.descripcion = 'Escribe una descripción';
    if (m === null || m <= 0) e.monto = 'Ingresa un monto mayor a 0';
    setErrores(e);
    if (Object.keys(e).length > 0) return;

    setGuardando(true);
    try {
      await onGuardar({
        fecha,
        proveedor: conProveedor ? vacioANull(proveedor) : null,
        descripcion: descripcion.trim(),
        monto: m as number,
      });
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla>
      <SelectorFecha fecha={fecha} onChange={setFecha} />
      {conProveedor && <Campo etiqueta="Proveedor (opcional)" value={proveedor} onChangeText={setProveedor} autoCapitalize="words" />}
      <Campo
        etiqueta="Descripción"
        value={descripcion}
        onChangeText={setDescripcion}
        error={errores.descripcion}
        placeholder={conProveedor ? 'Ej: Harina, huevos, mantequilla' : 'Ej: Gas, cajas, transporte'}
      />
      <Campo etiqueta="Monto" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" error={errores.monto} placeholder="0" />
      <Boton titulo="Guardar" onPress={guardar} cargando={guardando} />
    </Pantalla>
  );
}
