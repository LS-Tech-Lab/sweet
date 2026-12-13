import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const CANAL_ID = 'recordatorios';

/** Handler en primer plano + canal Android. Llamar una vez al iniciar la app. */
export async function configurarNotificaciones(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL_ID, {
      name: 'Recordatorios de encargos',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function permisosConcedidos(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

/** Pide permiso si aún se puede. Devuelve true si quedó concedido. */
export async function pedirPermisos(): Promise<boolean> {
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  if (!actual.canAskAgain) return false;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

export async function programarNotificacion(
  fecha: Date,
  titulo: string,
  cuerpo: string,
  data: Record<string, unknown>
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: { title: titulo, body: cuerpo, data, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fecha, channelId: CANAL_ID },
  });
}

export async function cancelarNotificacion(id: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // ya no existía; no es un error
  }
}

/** Notificación que se repite cada domingo a las 18:00. */
export async function programarSemanal(titulo: string, cuerpo: string, data: Record<string, unknown>): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: { title: titulo, body: cuerpo, data, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 18, minute: 0, channelId: CANAL_ID },
  });
}
