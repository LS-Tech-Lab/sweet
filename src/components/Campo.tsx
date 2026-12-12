import { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colores, radio } from '../theme';

interface Props extends TextInputProps {
  etiqueta: string;
  error?: string;
}

export function Campo({ etiqueta, error, style, onFocus, onBlur, ...resto }: Props) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        placeholderTextColor="#B8A89E"
        onFocus={(e) => {
          setFoco(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFoco(false);
          onBlur?.(e);
        }}
        style={[
          estilos.input,
          foco && { borderColor: colores.primario },
          !!error && { borderColor: colores.peligro },
          resto.multiline && { minHeight: 90, textAlignVertical: 'top' },
          style,
        ]}
        {...resto}
      />
      {!!error && <Text style={estilos.error}>{error}</Text>}
    </View>
  );
}

export function EtiquetaError({ texto }: { texto?: string }) {
  return texto ? <Text style={estilos.error}>{texto}</Text> : null;
}

const estilos = StyleSheet.create({
  etiqueta: { fontSize: 13, color: colores.suave, fontWeight: '600' },
  input: {
    backgroundColor: colores.tarjeta,
    borderWidth: 1.5,
    borderColor: colores.borde,
    borderRadius: radio.m,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colores.texto,
  },
  error: { color: colores.peligro, fontSize: 12 },
});
