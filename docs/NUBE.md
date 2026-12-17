# Sincronización entre dispositivos — guía de puesta en marcha

La app sigue funcionando **sin internet y sin cuenta** (todo vive en el teléfono). La nube solo sirve para que dos o más teléfonos compartan los mismos datos. Se usa **una sola cuenta** compartida: el mismo correo y contraseña en todos los dispositivos.

Piezas: **Supabase** (base Postgres, cuenta y almacén de fotos) + **PowerSync** (motor que sincroniza la base del teléfono con Supabase).

## Paso 0 · Antes de instalar el APK nuevo
1. En la versión actual: Ajustes → **Exportar respaldo** y guarda el archivo fuera del teléfono.
2. Instala el APK nuevo encima. En el primer arranque la app pasa tus datos al formato nuevo (identificadores UUID). **La base anterior no se borra**: queda como copia de seguridad en el teléfono.
3. Revisa que están tus clientes, encargos, caja, materiales y recetas. Los recordatorios se reprograman solos. Las notificaciones viejas se cancelan.
4. Si algo no cuadra: Ajustes → Importar respaldo con el archivo del paso 1.

## Paso 1 · Supabase (cuenta y base de datos)
1. Crea una cuenta y un proyecto en supabase.com (elige una región cercana, por ejemplo *East US* o *South America*). Guarda la contraseña de la base.
2. Menú **SQL Editor → New query**, pega TODO el contenido de `supabase/schema.sql` y pulsa **Run**. Es seguro repetirlo.
3. **Project Settings → API**: copia la **Project URL** y la clave **anon / publishable** (la pública, nunca la `service_role`).
4. **Authentication → Providers → Email**: para uso personal conviene desactivar *Confirm email* (así la cuenta funciona al instante). Si lo dejas activo, tendrás que abrir el enlace que llega al correo.

## Paso 2 · PowerSync
Sigue la guía oficial de integración con Supabase (docs.powersync.com → Integrations → Supabase). Resumen:
1. Crea una cuenta en powersync.com y una instancia nueva (Cloud).
2. Conecta la instancia a tu base de Supabase. Lo más simple es el asistente **"Set up with Supabase"** del panel: crea el rol de replicación y la autenticación con Supabase por ti. (Si lo haces a mano, el bloque comentado al final de `schema.sql` crea el rol `powersync_role`; la publicación `powersync` ya la crea el script.)
3. En **Client Auth**, elige usar los tokens de Supabase Auth.
4. En **Sync Streams**, pega el contenido de `supabase/sync-streams.yaml` y **despliega**.
5. Copia la **URL de la instancia** de PowerSync.

## Paso 3 · En la app
1. Ajustes → **Sincronización entre dispositivos** (o toca el ícono de nube de arriba).
2. Pega las 3 direcciones/claves (Supabase URL, anon key y PowerSync URL) → **Guardar conexión**.
3. **Primer dispositivo:** correo y contraseña → **Crear cuenta**. Al terminar, tus datos suben a la nube.
4. **Segundo dispositivo:** instala el mismo APK, repite el paso 2 y usa **Iniciar sesión** con el mismo correo y contraseña. En unos segundos aparecen los datos.

Ícono de nube: verde = al día · azul girando = sincronizando · rojo = error · gris tachado = sin configurar o sin conexión.

## Qué se sincroniza y qué no
- **Sí:** clientes, encargos, pagos, compras y sus líneas, gastos, materiales, presentaciones, recetas, sub-recetas, productos, categorías, proveedores y las fotos de referencia.
- **No (propio de cada teléfono):** recordatorios y notificaciones (cada teléfono programa los suyos a partir de los encargos), permisos, estado de las notificaciones, avisos de respaldo y la conexión a la nube. La tasa de cambio automática se consulta en cada teléfono; la manual y la fuente sí viajan en el respaldo JSON.
- Las fotos se suben desde el teléfono donde se tomaron y los demás las descargan al abrir el encargo. Sin internet, quedan en cola.

## Qué pasa si…
- **Dos teléfonos editan lo mismo a la vez:** gana el último cambio, campo por campo (si uno cambia el precio y el otro las notas, se conservan ambos).
- **Sin internet:** todo funciona y los cambios se envían al volver la conexión.
- **Cierras sesión:** se detiene la sincronización; los datos del teléfono **no se borran**.
- **La nube rechaza un cambio** (por ejemplo, un cliente que otro teléfono borró): se descarta para no bloquear a los demás y queda listado en Sincronización → "Cambios que la nube rechazó".

## Seguridad y respaldo
- Cada fila pertenece a tu usuario y la base la protege por fila (RLS): nadie más puede leerla, aunque conozca las claves públicas. **Nunca pongas la clave `service_role` en la app.**
- Las fotos están en un almacén privado con acceso solo a tu carpeta.
- Mantén el respaldo JSON (Ajustes → Exportar): es tu copia independiente de la nube.
- Planes gratuitos: Supabase pausa los proyectos tras una semana sin actividad y no incluye copias diarias; PowerSync tiene límites mensuales. Revisa sus páginas de precios y, si el negocio depende de esto, considera un plan de pago.

## Problemas frecuentes
- **"Falta iniciar sesión" o el ícono sigue gris:** revisa que guardaste las 3 direcciones sin espacios y que la sesión está iniciada.
- **Conecta pero no baja nada:** confirma que desplegaste los Sync Streams y que el rol/publicación existen (paso 2).
- **Error al subir (ícono rojo):** abre Sincronización: el mensaje indica la causa. Suele ser permisos o la URL.
- **Quieres empezar de cero en la nube:** en Supabase → Table Editor borra las filas; la app local no se toca.

## Para desarrolladores
- `npm run generar:supabase` regenera `supabase/schema.sql` y `supabase/sync-streams.yaml` desde `src/services/respaldoNucleo.ts` (una sola descripción de tablas para la app, el respaldo y la nube).
- `tests/supabase/` contiene pruebas SQL de seguridad (aislamiento por usuario, restricciones, cascadas, fotos). Se ejecutan en un Postgres con `stubs.sql` (simula el esquema `auth`/`storage` de Supabase) y luego `schema.sql` y `seguridad.sql`.
