import { useState } from 'react';
import { Alert } from 'react-native';
import { Text } from './Texto';
import { colores } from '../theme';
import { DatosEncargo, EncargoDetalle, Estado } from '../types';
import { aFecha, aHora, fechaPorDefecto } from '../utils/fechas';
import { parseMonto, vacioANull } from '../utils/validacion';
import { Boton } from './Boton';
import { Campo } from './Campo';
import { Pantalla } from './Pantalla';
import { SelectorCliente } from './SelectorCliente';
import { SelectorEstado } from './SelectorEstado';
import { SelectorFechaHora } from './SelectorFechaHora';
import { SelectorProductos } from './SelectorProductos';

interface Props {
  inicial?: EncargoDetalle;
  plantilla?: EncargoDetalle; // al duplicar: copia cliente, descripción, precio y notas (fecha nueva, sin pagos)
  clienteIdInicial?: string;
  onGuardar: (d: DatosEncargo, abonoInicial: number) => Promise<void>;
}

export function FormularioEncargo({ inicial, plantilla, clienteIdInicial, onGuardar }: Props) {
  const base = inicial ?? plantilla;
  const porDefecto = fechaPorDefecto();
  const [clienteId, setClienteId] = useState<string | null>(base?.cliente_id ?? clienteIdInicial ?? null);
  const [descripcion, setDescripcion] = useState(base?.descripcion ?? '');
  const [fecha, setFecha] = useState(inicial?.fecha_entrega ?? aFecha(porDefecto));
  const [hora, setHora] = useState(inicial?.hora_entrega ?? aHora(porDefecto));
  const [estado, setEstado] = useState<Estado>(inicial?.estado ?? 'pendiente');
  const [precio, setPrecio] = useState(base ? String(base.precio_total) : '');
  const [abono, setAbono] = useState('');
  const [notas, setNotas] = useState(base?.notas ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const agregarDelCatalogo = (texto: string, total: number) => {
    setDescripcion((d) => (d.trim() ? `${d.trim()}\n${texto}` : texto));
    setPrecio((p) => String(Math.round(((parseMonto(p) ?? 0) + total) * 100) / 100));
  };

  const guardar = async (cancelacionConfirmada = false) => {
    const e: Record<string, string> = {};
    const total = parseMonto(precio);
    const ab = parseMonto(abono);
    if (clienteId === null) e.cliente = 'Selecciona un cliente';
    if (descripcion.trim() === '') e.descripcion = 'Describe el encargo';
    if (total === null) e.precio = 'Monto inválido';
    if (!inicial && ab === null) e.abono = 'Monto inválido';
    if (total !== null && ab !== null && !inicial && ab > total) e.abono = 'El abono no puede superar el precio';
    setErrores(e);
    if (Object.keys(e).length > 0) return;
    if (!cancelacionConfirmada && inicial && estado === 'cancelado' && inicial.estado !== 'cancelado') {
      Alert.alert('¿Cancelar este encargo?', 'Se apagan sus recordatorios.', [
        { text: 'No, volver', style: 'cancel' },
        { text: 'Sí, cancelarlo', style: 'destructive', onPress: () => guardar(true) },
      ]);
      return;
    }

    setGuardando(true);
    try {
      await onGuardar(
        {
          cliente_id: clienteId as string,
          descripcion: descripcion.trim(),
          fecha_entrega: fecha,
          hora_entrega: hora,
          estado,
          precio_total: total as number,
          notas: vacioANull(notas),
        },
        inicial ? 0 : (ab as number)
      );
    } catch (err) {
      Alert.alert('No se pudo guardar', err instanceof Error ? err.message : String(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla>
      <SelectorCliente valor={clienteId} onChange={setClienteId} error={errores.cliente} />
      <SelectorProductos onAgregar={agregarDelCatalogo} />
      <Campo etiqueta="Descripción" value={descripcion} onChangeText={setDescripcion} multiline error={errores.descripcion} placeholder="Ej: Torta de chocolate 20 personas" />
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Entrega</Text>
      <SelectorFechaHora fecha={fecha} hora={hora} onChange={(f, h) => { setFecha(f); setHora(h); }} />
      {inicial && (
        <>
          <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Estado</Text>
          <SelectorEstado valor={estado} onChange={setEstado} />
        </>
      )}
      <Campo etiqueta="Precio total" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad" error={errores.precio} placeholder="0" />
      {!inicial && (
        <Campo etiqueta="Abono inicial (opcional)" value={abono} onChangeText={setAbono} keyboardType="decimal-pad" error={errores.abono} placeholder="0" />
      )}
      <Campo etiqueta="Notas" value={notas} onChangeText={setNotas} multiline />
      <Boton titulo="Guardar" onPress={() => guardar()} cargando={guardando} />
    </Pantalla>
  );
}
