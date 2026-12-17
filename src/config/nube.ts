// Valores por defecto de la conexión a la nube (se pueden dejar vacíos y escribirlos dentro de la app en Ajustes → Sincronización).
// La "anon key" de Supabase es pública por diseño: la protección real son las políticas de seguridad de la base (RLS).
export interface ConfigNube {
  supabaseUrl: string; // https://xxxx.supabase.co
  supabaseAnonKey: string;
  powersyncUrl: string; // https://xxxx.powersync.journeyapps.com
}

export const CONFIG_POR_DEFECTO: ConfigNube = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  powersyncUrl: '',
};
