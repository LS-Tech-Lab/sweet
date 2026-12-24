import { Image, Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './Texto';
import { useEffect, useState } from 'react';
import { agregarFoto, eliminarFoto, uriFoto } from '../services/fotos';
import { descargarFotosFaltantes } from '../services/fotosNube';
import { colores, radio } from '../theme';
import { Foto } from '../types';
import { Boton } from './Boton';
import { Tarjeta } from './Tarjeta';

interface Props {
  encargoId: string;
  fotos: Foto[];
  onCambio: () => void;
}

export function SeccionFotos({ encargoId, fotos, onCambio }: Props) {
  const [ver, setVer] = useState<Foto | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [version, setVersion] = useState(0);

  // Fotos tomadas en otro dispositivo: se descargan de la nube la primera vez que se abre el encargo.
  useEffect(() => {
    descargarFotosFaltantes(fotos).then((n) => n > 0 && setVersion((v) => v + 1)).catch(() => {});
  }, [fotos]);

  const agregar = async (origen: 'camara' | 'galeria') => {
    setOcupado(true);
    try {
      if (await agregarFoto(encargoId, origen)) onCambio();
    } catch (e) {
      Alert.alert('No se pudo agregar la foto', e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  const elegirOrigen = () =>
    Alert.alert('Agregar foto de referencia', undefined, [
      { text: 'Tomar foto', onPress: () => agregar('camara') },
      { text: 'Elegir de la galería', onPress: () => agregar('galeria') },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  const borrar = (f: Foto) =>
    Alert.alert('Eliminar foto', '¿Quitar esta foto del encargo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarFoto(f);
            setVer(null);
            onCambio();
          } catch (e) {
            Alert.alert('No se pudo eliminar', e instanceof Error ? e.message : String(e));
          }
        },
      },
    ]);

  return (
    <Tarjeta>
      <Text style={{ fontWeight: '700', color: colores.texto }}>Fotos de referencia</Text>
      {fotos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
          {fotos.map((f) => (
            <Pressable key={f.id} onPress={() => setVer(f)}>
              <Image key={`${f.id}-${version}`} source={{ uri: uriFoto(f.archivo) }} style={{ width: 92, height: 92, borderRadius: radio.m, backgroundColor: colores.primarioSuave }} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {fotos.length === 0 && <Text style={{ color: colores.suave }}>Adjunta el diseño que pidió el cliente.</Text>}
      <Boton titulo="+ Agregar foto" variante="secundario" compacto onPress={elegirOrigen} cargando={ocupado} />

      <Modal visible={ver !== null} animationType="fade" onRequestClose={() => setVer(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000', padding: 16, gap: 12 }}>
          {ver && <Image source={{ uri: uriFoto(ver.archivo) }} resizeMode="contain" style={{ flex: 1 }} />}
          <View style={{ gap: 10 }}>
            {ver && <Boton titulo="Eliminar foto" variante="peligro" onPress={() => borrar(ver)} />}
            <Boton titulo="Cerrar" variante="secundario" onPress={() => setVer(null)} />
          </View>
        </SafeAreaView>
      </Modal>
    </Tarjeta>
  );
}
