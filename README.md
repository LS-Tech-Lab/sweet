# Sweet Mila's — control de encargos (local-first)

App móvil personal para agendar encargos de tortas y mini dulces, con recordatorios automáticos,
clientes, pagos/abonos, compras, gastos y un balance simple.
Expo (managed) + React Native + TypeScript · Expo Router · expo-sqlite · expo-notifications · date-fns.
Sin backend, sin login, sin nube, sin multiusuario. Todo vive en el teléfono.

## Instalación

Este repositorio ya es un proyecto Expo completo (Expo SDK 58). Requiere Node 20+.

```bash
npm install
npx expo start -c
```

Escanea el QR con Expo Go, o genera el APK (sección siguiente) para usarla como app normal.

## Comandos

```bash
npx expo start -c        # arrancar (escanea el QR con Expo Go)
npx expo start --android # o --ios
npm run typecheck        # verificar tipos (tsc --noEmit)
npx expo run:android     # development build local (recomendado para probar notificaciones a fondo)
```

## Generar el APK (instalar en Android)

Usa EAS Build (nube de Expo; cuenta gratuita en expo.dev). El perfil `preview` de `eas.json` genera un APK instalable.

Desde una terminal (tu PC o GitHub Codespaces):

```bash
npm install -g eas-cli
eas login
eas init                                   # vincula el proyecto a tu cuenta Expo (agrega el projectId a app.json)
eas build -p android --profile preview     # compila en la nube y te da un enlace/QR al APK
```

La primera vez acepta que EAS genere y guarde la keystore (clave de firma). Descarga el APK en el teléfono, permite "instalar apps desconocidas" e instala.
**Desinstalar la app borra los datos**: exporta un respaldo antes (Ajustes → Exportar).

### Builds desde GitHub
Tras `eas init` y **al menos un build exitoso** hecho con el comando anterior:
1. expo.dev → Settings → Connections → conecta tu cuenta de GitHub e instala la app Expo GitHub.
2. Proyecto → Project settings → GitHub → conecta este repositorio.
3. Proyecto → Builds → lanza un build de Android con el perfil `preview` (o crea un trigger por push o por etiqueta de PR).

## Estructura

```
app/                      Pantallas (Expo Router)
  _layout.tsx             Abre la DB, configura notificaciones, rutas
  (tabs)/                 Hoy · Encargos · Clientes · Caja · Ajustes
  encargo/  cliente/      Nuevo, detalle y edición
  registro/               Pago, compra y gasto
src/
  db/                     database.ts, migrations.ts (versionado), repos/ (un archivo por tabla)
  services/               notificaciones, recordatoriosEncargo, balance, respaldo
  components/             Tarjeta, Campo, Boton, selectores, formularios
  hooks/ types/ utils/ theme.ts
```

## Decisiones tomadas (supuestos documentados)
- **Saldo** = `precio_total − SUM(pagos)`. El abono inicial del formulario crea un pago tipo `abono`; `encargos.abono` queda como dato informativo.
- **Fechas**: `fecha_entrega` `YYYY-MM-DD` y `hora_entrega` `HH:mm`, en hora local. `fecha_hora` de recordatorios en ISO con la zona local. `creado_en` en ISO UTC.
- **Esquema versionado** con `PRAGMA user_version` (`src/db/migrations.ts`). Nunca edites una migración vieja: agrega una nueva.
- **Moneda**: símbolo `$` en `src/utils/moneda.ts`.
- Un cliente con encargos no se puede eliminar. Eliminar un encargo borra sus pagos y recordatorios.
- El tipo de pago (`abono`/`saldo`) se asigna solo según cubra o no el saldo pendiente.
- Los pagos de encargos cancelados siguen contando como ingreso en la caja (el dinero ya se recibió).
- Importar un respaldo **reemplaza todo** (una sola transacción; si falla, no cambia nada).

## Recordatorios
Al crear o editar un encargo se programan (hora local):

| Tipo | Cuándo |
|---|---|
| Comprar insumos | 3 días antes, 09:00 |
| Iniciar preparación | 1 día antes, 09:00 |
| Entregar / empacar | 2 horas antes |
| Cobrar saldo | 2 horas antes, solo si saldo > 0 |

- Cada `notificacion_id` se guarda en la tabla `recordatorios`.
- Editar fecha/hora o estado cancela los viejos y reprograma.
- `entregado` o `cancelado` cancelan todo; no queda ninguno activo.
- Lo que ya pasó no se programa: aparece como "Ya pasó" y se muestra un aviso.
- Saldar un encargo quita su recordatorio de cobro; eliminar un pago lo restaura.
- Tocar una notificación abre el encargo.

## Cómo probar las notificaciones (dispositivo físico)
1. Usa un teléfono real; en emuladores las notificaciones programadas no son fiables.
2. Abre la app y acepta el permiso. En **Ajustes → Enviar notificación de prueba** debe llegar en ~5 s (puedes cerrar la app).
3. Crea un encargo con entrega en **2 horas y 2 minutos** desde ahora y deja saldo > 0: en ~2 min llegan "Entregar / empacar" y "Cobrar saldo".
4. Cierra la app por completo y repite: deben llegar igual.
5. Cambia el estado a Entregado: en el detalle ya no hay recordatorios activos.
6. Cambia la fecha del encargo: los recordatorios muestran la nueva hora.

## Prueba de respaldo (ida y vuelta)
1. Crea clientes, encargos, un pago, una compra y un gasto.
2. Ajustes → Exportar respaldo y guarda el archivo fuera de la app (Drive, correo…).
3. Borra datos (o usa otro teléfono) → Ajustes → Importar respaldo → elige el archivo → Reemplazar.
4. Verifica que Hoy, Encargos, Clientes y Caja muestran lo mismo y que los recordatorios aparecen "Programado".

## Checklist de aceptación
- [ ] Creo un encargo y quedan programados sus recordatorios.
- [ ] Si edito la fecha, se cancelan y reprograman.
- [ ] Si marco entregado, no quedan recordatorios activos.
- [ ] Los datos persisten al cerrar y abrir la app.
- [ ] El respaldo exporta e importa todos los datos.
- [ ] La app se usa en pocos toques.

## Limitaciones
- iOS permite máximo 64 notificaciones locales pendientes (≈16 encargos activos con 4 recordatorios cada uno).
- Android puede retrasar notificaciones con ahorro de batería agresivo: desactiva la optimización de batería para la app. Si el teléfono se apaga, algunas pueden perderse hasta abrir la app.
- Expo Go puede tener restricciones con notificaciones según plataforma y versión; ante dudas usa un development build.
- El balance cubre solo hoy y el mes en curso; no hay selector de otros meses.
- Un solo teléfono: no hay sincronización. El respaldo manual es tu protección: expórtalo con frecuencia.
- La app no ha sido probada en dispositivo por quien la escribió: sigue el checklist de arriba antes de confiar en ella.

## TODO — Fase 2 del producto (post-MVP, no implementado)
- **Recetas y costeo por ingrediente**: tablas de ingredientes, recetas y costos (migración v2 en `src/db/migrations.ts`), costo y margen por encargo, y lista de compras derivada de los encargos.
- Otros candidatos: selector de mes en Caja, recordatorios configurables, buscador de encargos, mensaje de WhatsApp prellenado al cliente.

## Marca y diseño
- Nombre visible: **Sweet Mila's** (`name` en `app.json`). `slug` y `android.package` NO se cambian para conservar el proyecto de EAS y poder actualizar la app instalada sin perder datos.
- Paleta del logo en `src/theme.ts`: rosa `#E24294`, marrón `#5C3A21`, fondo `#FFF9FC`.
- Íconos en `assets/` generados desde el cupcake del logo (sin letras): `icon.png`, `android-icon-*.png`, `splash-icon.png`, `favicon.png`, `cupcake.png` (cabecera) y `notification-icon.png` (ícono blanco de notificaciones).
