import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './Texto';
import { colores } from '../theme';
import { EncargoDetalle } from '../types';
import { etiquetaFecha } from '../utils/fechas';
import { dinero } from '../utils/moneda';
import { Boton } from './Boton';
import { Vacio } from './Vacio';

interface Props {
  encargos: EncargoDetalle[]; // los que tienen saldo pendiente
  valor: string | null;
  onChange: (id: string) => void;
  error?: string;
}

export function SelectorEncargo({ encargos, valor, onChange, error }: Props) {
  const [abierto, setAbierto] = useState(false);
  const sel = encargos.find((e) => e.id === valor);

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 13, color: colores.suave, fontWeight: '600' }}>Encargo</Text>
      <Pressable
        onPress={() => setAbierto(true)}
        style={{
          backgroundColor: colores.tarjeta,
          borderWidth: 1,
          borderColor: error ? colores.peligro : colores.borde,
          borderRadius: 14,
          paddingHorizontal: 12,
          paddingVertical: 12,
        }}
      >
        <Text numberOfLines={1} style={{ fontSize: 16, color: sel ? colores.texto : colores.suave }}>
          {sel ? `${sel.cliente_nombre} · ${sel.descripcion}` : 'Seleccionar encargo con saldo'}
        </Text>
      </Pressable>
      {!!error && <Text style={{ color: colores.peligro, fontSize: 12 }}>{error}</Text>}

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo, padding: 16, gap: 12 }}>
          <FlatList
            data={encargos}
            keyExtractor={(e) => String(e.id)}
            ListEmptyComponent={<Vacio texto="No hay encargos con saldo pendiente." />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.id);
                  setAbierto(false);
                }}
                style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colores.borde, gap: 2 }}
              >
                <Text style={{ fontSize: 16, color: colores.texto, fontWeight: '600' }}>{item.cliente_nombre}</Text>
                <Text numberOfLines={1} style={{ color: colores.suave }}>
                  {item.descripcion}
                </Text>
                <Text style={{ color: colores.peligro, fontSize: 13 }}>
                  Saldo {dinero(item.saldo)} · entrega {etiquetaFecha(item.fecha_entrega)}
                </Text>
              </Pressable>
            )}
          />
          <Boton titulo="Cerrar" variante="secundario" onPress={() => setAbierto(false)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
