import { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colores, radio } from '../theme';
import { FUENTE, Text } from './Texto';

interface Props extends TextInputProps {
  etiqueta: string;
  error?: string;
}

export function Campo({ etiqueta, error, style, onFocus, onBlur, ...resto }: Props) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        placeholderTextColor={colores.ejemplo}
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
          foco && { borderColor: colores.primario, borderWidth: 1.5 },
          !!error && { borderColor: colores.peligro, borderWidth: 1.5 },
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
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.bordeFuerte,
    borderRadius: radio.m,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    fontFamily: FUENTE.media,
    color: colores.texto,
  },
  error: { color: colores.peligro, fontSize: 12 },
});
