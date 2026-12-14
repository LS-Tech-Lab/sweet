# Sweet Mila's — control de encargos (local-first)

App móvil personal para el emprendimiento de repostería: encargos con recordatorios automáticos, clientes, pagos, compras y gastos, catálogo, recetas con costeo, calendario, resumen mensual y respaldo.
Expo (managed) + React Native + TypeScript · Expo Router · expo-sqlite · expo-notifications · date-fns.
Sin backend, sin login, sin nube. Todo vive en el teléfono.

## Instalar y compilar el APK

```bash
npm install
npx expo start -c            # probar con Expo Go (algunas funciones nativas requieren el APK)
npm run typecheck            # verificar tipos
```

APK instalable (EAS Build, en la nube de Expo):

```bash
npm install -g eas-cli
read -s EXPO_TOKEN && export EXPO_TOKEN    # pega tu token (no se ve) y Enter; o usa `eas login`
eas build -p android --profile preview
```

Instala el APK nuevo **encima** del actual: conserva los datos. Antes de actualizar, exporta un respaldo (Ajustes → Exportar).
Nunca pegues tu token en chats ni lo guardes en el repo; revócalo en expo.dev → Settings → Access tokens cuando no lo uses.

**`app.json` y EAS:** tu `app.json` guarda el `projectId`/`owner` de tu cuenta. Este proyecto no lo sobrescribe: `app.config.js` añade el plugin de fotos (`expo-image-picker`) por encima de tu `app.json`.
Si `npm install` falla con `ERESOLVE`, el repo ya incluye `.npmrc` con `legacy-peer-deps=true` y `react-dom` fijado.

## Qué hace
- **Hoy**: atrasados, entregas de hoy y próximos 7 días, recordatorios activos, saldos pendientes y aviso si hace tiempo no exportas respaldo.
- **Encargos**: lista con filtros y **calendario** mensual de entregas. Detalle con pagos, fotos de referencia, recordatorios, WhatsApp, comprobante PDF y duplicar.
- **Clientes**: CRUD, historial de encargos y chat de WhatsApp.
- **Caja**: pagos, compras, gastos, balance del día y del mes, y **resumen mensual** (cualquier mes: balance, pedidos, ticket promedio, mejores clientes, lo más vendido).
- **Catálogo** de productos con precios: en un encargo, "+ Agregar del catálogo" suma líneas y total.
- **Recetas y costeo** (Ajustes → Recetas y costeo): ingredientes con precio de compra, recetas con porciones, costo total y por porción, precio sugerido según tu % de ganancia y margen real si indicas tu precio de venta. Convierte g↔kg y ml↔l.
- **Moneda**: la tasa en Bs se actualiza sola desde [DolarApi](https://ve.dolarapi.com) (BCV o paralelo, a elección) al abrir la app y al volver a ella si la última consulta tiene más de 6 h. Sin internet o si la API falla, se usa la última tasa guardada. También hay modo manual (Ajustes → Moneda). Se muestra "≈ Bs …" junto a totales, saldos, comprobante y mensajes.
- **Respaldo**: exportar/importar JSON (esquema 3) + aviso semanal opcional (domingos 6 p. m.).

## Recordatorios automáticos
| Tipo | Cuándo |
|---|---|
| Comprar insumos | 3 días antes, 09:00 |
| Iniciar preparación | 1 día antes, 09:00 |
| Entregar / empacar | 2 horas antes |
| Cobrar saldo | 2 horas antes, solo si hay saldo |

Se reprograman al editar fecha/hora o estado, se cancelan al marcar entregado o cancelado, y no se programan fechas pasadas (se avisa en la app). Tocar una notificación abre el encargo.

## Probar notificaciones (dispositivo físico)
1. Ajustes → "Enviar notificación de prueba" (llega en ~5 s, también con la app cerrada).
2. Crea un encargo con entrega en 2 h y 2 min y saldo > 0: en ~2 min llegan "Entregar / empacar" y "Cobrar saldo".
3. Marca el encargo como entregado: no quedan recordatorios activos.

## Respaldo
- El JSON incluye clientes, encargos, pagos, recordatorios, compras, gastos, catálogo, ingredientes, recetas y la tasa de cambio. Importar **reemplaza todo** en una transacción (si falla, no cambia nada). Respaldos de versiones anteriores se pueden importar (conservan lo que no traen).
- **Las fotos de referencia NO van en el JSON** (pesan demasiado). Quedan en la carpeta privada de la app: se pierden si desinstalas o cambias de teléfono, y se borran al importar un respaldo.
- Tras importar se cancelan y reprograman los recordatorios.

## Estructura
```
app/                 Pantallas (Expo Router): (tabs)/ hoy, encargos, clientes, caja, ajustes · encargo/ cliente/ catalogo/ costeo/ registro/ · resumen.tsx
src/db/              database.ts, migrations.ts (v1–v3), repos/ (uno por tabla)
src/services/        notificaciones, recordatoriosEncargo, respaldo, comprobante, costeo, balance, resumen, fotos, tasa
src/components/      Tarjeta, Boton, Campo, Chip, selectores, formularios, calendario…
src/config/negocio.ts  Datos del negocio (comprobante) y código de país de WhatsApp
src/theme.ts         Paleta del logo (rosa #E24294, marrón #5C3A21)
assets/              Íconos generados desde el cupcake del logo
```

## Decisiones
- Saldo = `precio_total − SUM(pagos)`; el abono inicial crea un pago tipo `abono`.
- Fechas locales (`YYYY-MM-DD`, `HH:mm`); `fecha_hora` de recordatorios en ISO con zona local.
- Esquema versionado con `PRAGMA user_version`: nunca edites una migración vieja, agrega una nueva.
- El catálogo es una plantilla: cambiar un precio no altera encargos ya creados. "Lo más vendido" solo cuenta líneas agregadas desde el catálogo.
- Única conexión a internet de la app: una petición GET a `https://ve.dolarapi.com/v1/dolares/{oficial|paralelo}` para leer la tasa (no se envía ningún dato tuyo). Todo lo demás funciona sin conexión. Cliente en `src/services/dolarApi.ts`.

## Limitaciones
- iOS permite máx. 64 notificaciones locales pendientes (~16 encargos activos).
- Android puede retrasar notificaciones con ahorro de batería agresivo.
- Las fotos no se respaldan (ver arriba). Un solo teléfono: no hay sincronización; exporta respaldos con frecuencia.
- La app no ha sido probada en todos los dispositivos: sigue la checklist de prueba antes de depender de ella.
