import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { Text } from '../../src/components/Texto';
import { Boton } from '../../src/components/Boton';
import { Campo } from '../../src/components/Campo';
import { Pantalla } from '../../src/components/Pantalla';
import { SelectorEncargo } from '../../src/components/SelectorEncargo';
import { SelectorFecha } from '../../src/components/SelectorFecha';
import { listarSaldosPendientes } from '../../src/db/repos/encargos';
import { insertarPago } from '../../src/db/repos/pagos';
import { useCargar } from '../../src/hooks/useCargar';
import { sincronizarRecordatorios } from '../../src/services/recordatoriosEncargo';
import { colores } from '../../src/theme';
import { hoyISO } from '../../src/utils/fechas';
import { dinero } from '../../src/utils/moneda';
import { parseMonto } from '../../src/utils/validacion';

export default function RegistrarPago() {
  const router = useRouter();
  const { encargoId } = useLocalSearchParams<{ encargoId?: string }>();
  const { datos: encargos, cargando } = useCargar(listarSaldosPendientes, []);
  const [sel, setSel] = useState<string | null>(null);
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);

  const encargo = encargos.find((e) => e.id === sel);

  const elegir = (id: string) => {
    setSel(id);
    const e = encargos.find((x) => x.id === id);
    if (e) setMonto(e.saldo.toFixed(2));
  };

  // Preselección cuando se llega desde el detalle de un encargo.
  useEffect(() => {
    if (sel !== null || !encargoId) return;
    const id = encargoId;
    const e = encargos.find((x) => x.id === id);
    if (e) {
      setSel(id);
      setMonto(e.saldo.toFixed(2));
    }
  }, [encargos, encargoId, sel]);

  const guardar = async () => {
    const er: Record<string, string> = {};
    const m = parseMonto(monto);
    if (!encargo) er.encargo = 'Selecciona un encargo';
    if (m === null || m <= 0) er.monto = 'Ingresa un monto mayor a 0';
    else if (encargo && m > encargo.saldo + 0.004) er.monto = `El monto supera el saldo (${dinero(encargo.saldo)})`;
    setErrores(er);
    if (Object.keys(er).length > 0 || !encargo || m === null) return;

    setGuardando(true);
    try {
      const restante = encargo.saldo - m;
      await insertarPago({
        encargo_id: encargo.id,
        fecha,
        monto: m,
        tipo: restante <= 0.004 ? 'saldo' : 'abono',
      });
      // Si ya no queda saldo, se quita el recordatorio de cobro.
      if (restante <= 0.004) await sincronizarRecordatorios(encargo.id).catch(() => {});
      router.back();
      Alert.alert('Pago guardado', restante <= 0.004 ? 'El encargo quedó pagado.' : `Saldo pendiente: ${dinero(restante)}.`);
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return null;

  return (
    <Pantalla>
      {!!encargoId && !encargo && !encargos.some((x) => x.id === encargoId) && (
        <Text style={{ color: colores.suave }}>Este encargo no tiene saldo pendiente.</Text>
      )}
      <SelectorEncargo encargos={encargos} valor={sel} onChange={elegir} error={errores.encargo} />
      {encargo && (
        <Text style={{ color: colores.suave }}>Saldo pendiente: {dinero(encargo.saldo)}</Text>
      )}
      <SelectorFecha fecha={fecha} onChange={setFecha} />
      <Campo etiqueta="Monto" value={monto} onChangeText={setMonto} keyboardType="decimal-pad" error={errores.monto} placeholder="0" />
      <Boton titulo="Guardar pago" onPress={guardar} cargando={guardando} />
    </Pantalla>
  );
}
