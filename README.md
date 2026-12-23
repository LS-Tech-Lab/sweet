# Sweet Mila's — control de encargos (local-first)

App móvil personal para el emprendimiento de repostería: encargos con recordatorios automáticos, clientes, pagos, compras y gastos, catálogo, recetas con costeo, calendario, resumen mensual y respaldo.
Expo (managed) + React Native + TypeScript · Expo Router · expo-sqlite · expo-notifications · date-fns.
Sin backend, sin login, sin nube. Todo vive en el teléfono.

## Sincronización entre dispositivos
La app funciona sin internet y sin cuenta. Opcionalmente puedes sincronizar 2 o más teléfonos con **una sola cuenta compartida** (Supabase + PowerSync). Guía completa: **[docs/NUBE.md](docs/NUBE.md)**. Resumen: ejecutas `supabase/schema.sql` en Supabase, creas la instancia de PowerSync con `supabase/sync-streams.yaml`, y en Ajustes → Sincronización pegas las 3 direcciones e inicias sesión.

**Primer arranque de la versión con sincronización:** los datos de la base anterior se pasan solos al formato nuevo (IDs UUID); la base anterior queda intacta como copia de seguridad. Exporta un respaldo antes de actualizar.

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
- **Catálogo** de productos con precios: en un encargo, "+ Agregar del catálogo" suma líneas y total. Cada producto puede vincularse a una **receta** y muestra su costo y margen.
- **Materiales y recetas** (Ajustes → Materiales y recetas):
  - **Materiales** con categoría, unidad base (g/ml/un), **presentaciones** (ej. "Paquete 1 kg" = 1000 g) y política de costo (último precio, promedio o máximo de las últimas 3 compras). El costo sale de la última compra registrada o, si no hay, del precio de referencia.
  - **Recetas** con componentes (Receta, Relleno, Cobertura…), líneas base u opcionales, líneas que pueden quedar fuera del costo, **sub-recetas** reutilizables, % de mano de obra / gas / mantenimiento, factor de precio, rendimiento, alérgenos y tu precio de venta. Cálculo idéntico a tu Excel (ver pruebas).
  - **Compra por materiales** (Caja → + Compra → "Por materiales"): registra proveedor, artículos, presentación, cantidad y precio. Actualiza el costo de las recetas automáticamente y cuenta en Caja como cualquier compra.
  - Los ingredientes y recetas del costeo anterior se migraron solos al modelo nuevo.
- **Moneda**: la tasa en Bs se actualiza sola desde [DolarApi](https://ve.dolarapi.com) (BCV o paralelo, a elección) al abrir la app y al volver a ella si la última consulta tiene más de 6 h. Sin internet o si la API falla, se usa la última tasa guardada. También hay modo manual (Ajustes → Moneda). Se muestra "≈ Bs …" junto a totales, saldos, comprobante y mensajes.
- **Sincronización**: varios teléfonos con la misma cuenta; cada uno programa sus recordatorios; las fotos viajan por la nube; ícono de estado en el encabezado.
- **Respaldo**: exportar/importar JSON (esquema 5, ids UUID: incluye materiales, presentaciones, recetas, compras con líneas, categorías y proveedores; los respaldos de versiones anteriores —con ids numéricos— se pueden importar y se convierten) + aviso semanal opcional (domingos 6 p. m.).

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

## Pruebas automáticas
```bash
npm test      # requiere Node 22.13 o superior (usa node:sqlite)
```
- `tests/costeo.golden.test.ts`: el motor de costos debe dar los mismos resultados que las columnas calculadas de tu Excel *Recetas_y_Costos_v2* (55 recetas: materiales, mano de obra, indirectos, total, precio sugerido, costo por unidad, líneas sin precio y estado). El archivo `tests/fixture-recetas.json` contiene datos de tu negocio: mantén el repositorio privado.
- `tests/costeo.unit.test.ts`: sub-recetas, ciclos, líneas excluidas y políticas de costo.
- `tests/respaldo.test.ts`: migración de la base anterior a UUID, respaldo (ida y vuelta, conversión de respaldos v1/v3/v4, archivos inválidos y reversión si falla a mitad de camino) contra una base que imita PowerSync.
- `tests/supabase/`: pruebas SQL del esquema de la nube en un Postgres (aislamiento por usuario, restricciones, cascadas, fotos). Ver docs/NUBE.md.

## Modelo de datos
IDs de texto (UUID) en todas las tablas. `categorias` · `proveedores` · `materiales` → `material_presentaciones`, `material_alias`, `material_equivalencias` · `compras` → `compra_lineas` · `recetas` → `receta_lineas` (material **o** sub-receta) · `productos` (→ receta) · `clientes`, `encargos`, `pagos`, `gastos`, `recordatorios`, `fotos`, `ajustes`.
Las tablas `ingredientes` y `receta_items` del costeo anterior quedan como legado sin uso. `material_alias` y `material_equivalencias` ya existen para las próximas fases (lectura de facturas y recetas por foto).

## Hoja de ruta
1. ✅ Modelo unificado de materiales, compras y recetas (sin nube).
2. ✅ Sincronización entre dispositivos (Supabase + PowerSync, **una sola cuenta** compartida, IDs UUID). Pendiente: probarla con tus dos teléfonos reales.
3. Foto de factura → compra con materiales (con revisión antes de guardar).
4. Foto de receta → receta costeada.
5. Asistente para vincular tus artículos con ingredientes e importar tus Excel; margen por producto.
6. Endurecimiento (límites, backups automáticos, pruebas de extremo a extremo).

## Marca y diseño
- Nombre visible: **Sweet Mila's** (`name` en `app.json`). `slug` y `android.package` NO se cambian para conservar el proyecto de EAS y poder actualizar la app instalada sin perder datos.
- **Estilo "agenda de cocina"**: listas en filas con hora grande, barra de color por estado (rojo atrasado, rosa en preparación, verde listo, ámbar pendiente), resumen arriba en Hoy, líneas finas en vez de sombras y botón de acción principal en rosa. El rosa se reserva para acciones y selección.
- Colores y medidas en `src/theme.ts` (rosa `#C9227A`, marrón `#5C3A21`). Letra **Figtree** (`@expo-google-fonts/figtree`), aplicada con `src/components/Texto.tsx`, que reemplaza al `Text` de React Native y elige el grosor según `fontWeight`.
- Piezas reutilizables: `TarjetaEncargo` (fila de agenda), `GrupoTitulo`, `Pestanas`, `BotonFlotante`, `Boton`, `Campo`, `Chip`.
- Íconos de la app generados desde el cupcake del logo (sin letras) en `assets/`.

## Estructura
```
app/                 Pantallas (Expo Router): (tabs)/ hoy, encargos, clientes, caja, ajustes · encargo/ cliente/ catalogo/ costeo/ registro/ · resumen.tsx
src/db/              database.ts, migrations.ts (v1–v3), repos/ (uno por tabla)
src/services/        notificaciones, recordatoriosEncargo, respaldo (+ respaldoNucleo), comprobante, costeo (motor puro), balance, resumen, fotos, tasa, dolarApi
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
