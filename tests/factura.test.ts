// Pruebas del núcleo de lectura de facturas (normalización, JSON de Gemini, alias, conversión Bs->USD).
import {
  buscarCoincidencia,
  convertirMontoAUsd,
  extraerJsonFactura,
  extraerRespuestaGemini,
  normalizarTextoFactura,
  parseNumeroFactura,
  prepararCompraDesdeFactura,
} from '../src/services/facturaNucleo';
import type { AliasMaterial, MaterialBasico } from '../src/services/facturaNucleo';

let fallos = 0;
const ok = (c: boolean, msg: string) => {
  console.log(`${c ? '✔' : '✘'} ${msg}`);
  if (!c) fallos++;
};
const lanza = (fn: () => unknown, msg: string) => {
  try {
    fn();
    ok(false, `${msg} (debió fallar)`);
  } catch {
    ok(true, msg);
  }
};

// 1) Normalización y números locales
ok(normalizarTextoFactura('Harina P.A.N. 1 KG') === 'harina p.a.n. 1 kg', 'normaliza mayúsculas y espacios');
ok(normalizarTextoFactura('Azúcar  Refinada, 1kg') === 'azucar refinada 1kg', 'quita acentos y signos');
ok(parseNumeroFactura('1.234,50') === 1234.5, 'parsea formato venezolano 1.234,50');
ok(parseNumeroFactura('Bs. 45,5') === 45.5, 'parsea Bs. 45,5');
ok(parseNumeroFactura('2,500.75') === 2500.75, 'parsea formato anglosajón 2,500.75');
ok(parseNumeroFactura('$ 12.40') === 12.4, 'parsea $ 12.40');
ok(parseNumeroFactura('1.234.567') === 1234567, 'parsea miles con punto sin decimales');
ok(parseNumeroFactura('abc') === null, 'rechaza texto no numérico');

// 2) Extracción de JSON (incluyendo bloque markdown y cálculos faltantes)
const f1 = extraerJsonFactura(`\`\`\`json
{
  "proveedor": "Automercado La Esquina",
  "fecha": "2026-12-27",
  "moneda": "Bs.S",
  "tasa_detectada": "50,00",
  "total": "250,00",
  "lineas": [
    { "texto": "HAR. TRIGO TODO USO 1KG", "cantidad": 2, "precio_unit": null, "importe": "150,00", "unidad_sugerida": "1 kg" },
    { "texto": "AZUCAR 1KG", "cantidad": 1, "precio_unit": "100,00", "importe": null, "unidad_sugerida": "1 kg" },
    { "texto": "   ", "cantidad": 1, "precio_unit": 10, "importe": 10, "unidad_sugerida": null }
  ],
  "notas": "Incluye IVA"
}
\`\`\``);
ok(f1.proveedor === 'Automercado La Esquina', 'lee proveedor');
ok(f1.fecha === '2026-12-27', 'lee fecha válida');
ok(f1.moneda === 'VES', 'normaliza Bs.S a VES');
ok(f1.tasa_detectada === 50, 'lee tasa detectada');
ok(f1.lineas.length === 2, 'descarta filas sin descripción');
ok(f1.lineas[0].precio_unit === 75, 'calcula precio_unit desde importe / cantidad');
ok(f1.lineas[1].importe === 100, 'calcula importe desde cantidad × precio_unit');

// Fecha inválida -> null
const f2 = extraerJsonFactura('{"moneda":"USD","fecha":"27/12/26","lineas":[]}');
ok(f2.fecha === null && f2.moneda === 'USD', 'descarta fecha con formato inválido');
lanza(() => extraerJsonFactura('no es json'), 'falla con mensaje claro si no es JSON');

// 3) Respuesta Gemini
const g1 = extraerRespuestaGemini({
  candidates: [
    {
      content: {
        parts: [
          { thought: true, text: 'pensando...' },
          { text: '{"proveedor":"Tienda","fecha":null,"moneda":"USD","tasa_detectada":null,"total":10,"lineas":[{"texto":"Huevo x12","cantidad":1,"precio_unit":3.5,"importe":3.5,"unidad_sugerida":null}],"notas":null}' },
        ],
      },
    },
  ],
});
ok(g1.proveedor === 'Tienda' && g1.lineas.length === 1, 'extrae JSON ignorando partes thought de Gemini');
lanza(() => extraerRespuestaGemini({ candidates: [] }), 'falla si Gemini no devuelve candidatos');
lanza(() => extraerRespuestaGemini({ error: { message: 'clave inválida' } }), 'propaga error de Gemini');

// 4) Coincidencia por alias y nombre + sugerencia de presentación por tamaño
const materiales: MaterialBasico[] = [
  {
    id: 'm-harina',
    nombre: 'Harina de trigo',
    unidad_base: 'g',
    presentaciones: [
      { id: 'p-h-1', material_id: 'm-harina', descripcion: 'Paquete 1 kg', cantidad_base: 1000, precio_ref: 1.5, es_default: 1 },
      { id: 'p-h-5', material_id: 'm-harina', descripcion: 'Bolsa 500 g', cantidad_base: 500, precio_ref: 0.9, es_default: 0 },
    ],
  },
  {
    id: 'm-mant',
    nombre: 'Mantequilla sin sal',
    unidad_base: 'g',
    presentaciones: [
      { id: 'p-m-200', material_id: 'm-mant', descripcion: 'Barra 200 g', cantidad_base: 200, precio_ref: 2.0, es_default: 1 },
    ],
  },
];
const aliases: AliasMaterial[] = [
  { id: 'a1', texto: 'HAR. TRIGO T/USO', material_id: 'm-harina', presentacion_id: 'p-h-1' },
  { id: 'a2', texto: 'MANTEQ. VIEJA', material_id: 'm-mant', presentacion_id: 'id-borrado' },
];

const c1 = buscarCoincidencia('HAR. TRIGO T/USO', aliases, materiales);
ok(c1?.material_id === 'm-harina' && c1.presentacion_id === 'p-h-1' && c1.fuente === 'alias', 'coincide por alias exacto');

const c2 = buscarCoincidencia('Harina de trigo 500g', aliases, materiales);
ok(c2?.material_id === 'm-harina' && c2.presentacion_id === 'p-h-5' && c2.fuente === 'nombre', 'coincide por nombre y detecta presentación 500 g');

const c3 = buscarCoincidencia('MANTEQ. VIEJA', aliases, materiales);
ok(c3?.material_id === 'm-mant' && c3.presentacion_id === 'p-m-200', 'cae a presentación principal si la del alias ya no existe');

const c4 = buscarCoincidencia('Bolsas plásticas medianas', aliases, materiales);
ok(c4 === null, 'no inventa coincidencia con artículos no relacionados');

// 5) Conversión Bs -> USD
ok(convertirMontoAUsd(12.345, 'USD', null) === 12.35, 'redondea USD a 2 decimales');
ok(convertirMontoAUsd(250, 'VES', 50) === 5, 'convierte VES a USD usando la tasa');
lanza(() => convertirMontoAUsd(250, 'VES', null), 'exige tasa cuando la factura es en VES');

// 6) Preparación de compra + alias nuevos
const compra = prepararCompraDesdeFactura(
  [
    {
      clave: '1',
      textoOriginal: 'HARINA BLANCA 1KG',
      material_id: 'm-harina',
      presentacion_id: 'p-h-1',
      cantidad: 2,
      precio_unit: 75,
      importe: 150,
      recordarAlias: true,
    },
    {
      clave: '2',
      textoOriginal: 'Bolsas para regalo',
      material_id: null,
      presentacion_id: null,
      cantidad: 1,
      precio_unit: 50,
      importe: 50,
      recordarAlias: false,
    },
  ],
  'VES',
  50,
  materiales,
  aliases
);
ok(compra.moneda === 'VES' && compra.tasa_bs === 50, 'conserva moneda y tasa de la factura');
ok(compra.totalOriginal === 200 && compra.totalUsd === 4, 'calcula total original en Bs y total convertido en $');
ok(compra.lineas[0].precio_unit === 1.5 && compra.lineas[0].importe === 3, 'convierte cada línea a USD');
ok(compra.lineas[1].material_id === null && compra.lineas[1].precio_unit === null && compra.lineas[1].importe === 1, 'línea libre queda sin material y en USD');
ok(compra.aliases.length === 1 && compra.aliases[0].texto === 'HARINA BLANCA 1KG', 'prepara alias nuevo para recordar');

if (fallos > 0) {
  console.error(`\n${fallos} fallo(s)`);
  process.exit(1);
}
console.log('\nTodas las pruebas de factura pasaron ✔');
