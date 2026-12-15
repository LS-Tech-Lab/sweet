/**
 * Migraciones versionadas. Se aplican en orden usando PRAGMA user_version.
 * Para cambiar el esquema en el futuro: AGREGAR una migración nueva (nunca editar las anteriores).
 */
export interface Migracion {
  version: number;
  sql: string;
}

export const MIGRACIONES: Migracion[] = [
  {
    version: 1,
    sql: `
CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  notas TEXT,
  creado_en TEXT NOT NULL
);
CREATE TABLE encargos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  descripcion TEXT NOT NULL,
  fecha_entrega TEXT NOT NULL,
  hora_entrega TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente','en_preparacion','listo','entregado','cancelado')),
  precio_total REAL NOT NULL DEFAULT 0,
  abono REAL NOT NULL DEFAULT 0,
  notas TEXT,
  creado_en TEXT NOT NULL
);
CREATE TABLE recordatorios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  encargo_id INTEGER NOT NULL REFERENCES encargos(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('comprar','preparar','entregar','cobrar')),
  fecha_hora TEXT NOT NULL,
  notificacion_id TEXT,
  activo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE pagos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  encargo_id INTEGER NOT NULL REFERENCES encargos(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL,
  monto REAL NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('abono','saldo'))
);
CREATE TABLE compras (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL,
  proveedor TEXT,
  descripcion TEXT NOT NULL,
  monto REAL NOT NULL
);
CREATE TABLE gastos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  monto REAL NOT NULL
);
CREATE INDEX idx_encargos_fecha ON encargos(fecha_entrega, hora_entrega);
CREATE INDEX idx_encargos_cliente ON encargos(cliente_id);
CREATE INDEX idx_recordatorios_encargo ON recordatorios(encargo_id);
CREATE INDEX idx_pagos_encargo ON pagos(encargo_id);
`,
  },
  {
    version: 2,
    sql: `
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  precio REAL NOT NULL DEFAULT 0,
  notas TEXT,
  creado_en TEXT NOT NULL
);
`,
  },
  {
    version: 3,
    sql: `
CREATE TABLE ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
CREATE TABLE fotos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  encargo_id INTEGER NOT NULL REFERENCES encargos(id) ON DELETE CASCADE,
  archivo TEXT NOT NULL,
  creado_en TEXT NOT NULL
);
CREATE INDEX idx_fotos_encargo ON fotos(encargo_id);
CREATE TABLE ingredientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  unidad TEXT NOT NULL CHECK (unidad IN ('g','kg','ml','l','unidad')),
  cantidad_compra REAL NOT NULL,
  precio_compra REAL NOT NULL,
  creado_en TEXT NOT NULL
);
CREATE TABLE recetas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  porciones REAL NOT NULL DEFAULT 1,
  margen REAL NOT NULL DEFAULT 100,
  precio_venta REAL,
  notas TEXT,
  creado_en TEXT NOT NULL
);
CREATE TABLE receta_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receta_id INTEGER NOT NULL REFERENCES recetas(id) ON DELETE CASCADE,
  ingrediente_id INTEGER NOT NULL REFERENCES ingredientes(id),
  cantidad REAL NOT NULL,
  unidad TEXT NOT NULL CHECK (unidad IN ('g','kg','ml','l','unidad'))
);
CREATE INDEX idx_items_receta ON receta_items(receta_id);
`,
  },
  {
    version: 4,
    // Modelo unificado: materiales + presentaciones + compras con líneas + recetas v2 (componentes, sub-recetas, % y factor).
    // Solo agrega tablas y columnas y migra el costeo anterior (ingredientes -> materiales, mismo id). No borra nada.
    // Las tablas antiguas `ingredientes` y `receta_items` quedan como legado sin uso.
    sql: `
CREATE TABLE categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK (tipo IN ('material','producto','receta')),
  nombre TEXT NOT NULL,
  entra_costeo INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX idx_categorias_tipo_nombre ON categorias(tipo, nombre COLLATE NOCASE);

CREATE TABLE proveedores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  notas TEXT,
  creado_en TEXT NOT NULL
);

CREATE TABLE materiales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria_id INTEGER REFERENCES categorias(id),
  unidad_base TEXT NOT NULL CHECK (unidad_base IN ('g','ml','un')),
  politica_costo TEXT NOT NULL DEFAULT 'ultimo' CHECK (politica_costo IN ('ultimo','promedio3','maximo')),
  notas TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  codigo_legado TEXT,
  creado_en TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
);
CREATE INDEX idx_materiales_nombre ON materiales(nombre COLLATE NOCASE);

CREATE TABLE material_presentaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL REFERENCES materiales(id) ON DELETE CASCADE,
  descripcion TEXT NOT NULL,
  cantidad_base REAL NOT NULL CHECK (cantidad_base > 0),
  precio_ref REAL,
  es_default INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_presentaciones_material ON material_presentaciones(material_id);

CREATE TABLE material_alias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  texto TEXT NOT NULL,
  material_id INTEGER NOT NULL REFERENCES materiales(id) ON DELETE CASCADE,
  presentacion_id INTEGER REFERENCES material_presentaciones(id) ON DELETE SET NULL
);
CREATE INDEX idx_alias_texto ON material_alias(texto COLLATE NOCASE);

CREATE TABLE material_equivalencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL REFERENCES materiales(id) ON DELETE CASCADE,
  unidad TEXT NOT NULL,
  factor_base REAL NOT NULL CHECK (factor_base > 0)
);

ALTER TABLE compras ADD COLUMN proveedor_id INTEGER REFERENCES proveedores(id);
ALTER TABLE compras ADD COLUMN moneda TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE compras ADD COLUMN tasa_bs REAL;
ALTER TABLE compras ADD COLUMN origen TEXT NOT NULL DEFAULT 'manual';

CREATE TABLE compra_lineas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
  material_id INTEGER REFERENCES materiales(id),
  presentacion_id INTEGER REFERENCES material_presentaciones(id),
  descripcion TEXT NOT NULL,
  cantidad REAL NOT NULL,
  precio_unit REAL,
  importe REAL NOT NULL
);
CREATE INDEX idx_clineas_compra ON compra_lineas(compra_id);
CREATE INDEX idx_clineas_material ON compra_lineas(material_id);

ALTER TABLE recetas ADD COLUMN categoria_id INTEGER REFERENCES categorias(id);
ALTER TABLE recetas ADD COLUMN presentacion TEXT;
ALTER TABLE recetas ADD COLUMN rendimiento_und REAL;
ALTER TABLE recetas ADD COLUMN pct_mano_obra REAL NOT NULL DEFAULT 0;
ALTER TABLE recetas ADD COLUMN pct_gas REAL NOT NULL DEFAULT 0;
ALTER TABLE recetas ADD COLUMN pct_mantenimiento REAL NOT NULL DEFAULT 0;
ALTER TABLE recetas ADD COLUMN factor_precio REAL NOT NULL DEFAULT 1;
ALTER TABLE recetas ADD COLUMN alergenos TEXT;
ALTER TABLE recetas ADD COLUMN activa INTEGER NOT NULL DEFAULT 1;
ALTER TABLE recetas ADD COLUMN codigo_legado TEXT;
ALTER TABLE recetas ADD COLUMN actualizado_en TEXT;

CREATE TABLE receta_lineas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receta_id INTEGER NOT NULL REFERENCES recetas(id) ON DELETE CASCADE,
  componente TEXT NOT NULL DEFAULT 'Receta',
  tipo TEXT NOT NULL DEFAULT 'base' CHECK (tipo IN ('base','opcional')),
  material_id INTEGER REFERENCES materiales(id),
  subreceta_id INTEGER REFERENCES recetas(id),
  cantidad REAL NOT NULL,
  incluido_en_costo INTEGER NOT NULL DEFAULT 1,
  nota TEXT,
  CHECK ((material_id IS NOT NULL) <> (subreceta_id IS NOT NULL))
);
CREATE INDEX idx_rlineas_receta ON receta_lineas(receta_id);
CREATE INDEX idx_rlineas_material ON receta_lineas(material_id);

ALTER TABLE productos ADD COLUMN receta_id INTEGER REFERENCES recetas(id) ON DELETE SET NULL;
ALTER TABLE productos ADD COLUMN categoria_id INTEGER REFERENCES categorias(id);

INSERT INTO categorias (tipo, nombre, entra_costeo) VALUES
 ('material','Azúcares y endulzantes',1),('material','Carnes y embutidos',1),('material','Chocolate y cacao',1),
 ('material','Decoración',1),('material','Empaques y descartables',1),('material','Frutas, verduras y conservas',1),
 ('material','Frutos secos',1),('material','Galletas y panes',1),('material','Grasas y aceites',1),
 ('material','Harinas y secos',1),('material','Lácteos y huevos',1),('material','Rellenos y coberturas',1),
 ('material','Saborizantes y especias',1),
 ('material','Utensilios y moldes',0),('material','Limpieza',0),('material','Gastos operativos',0),('material','Otros',0),
 ('receta','Tortas',1),('receta','Mini tortas',1),('receta','Pies y tartas',1),('receta','Postres',1),
 ('receta','Galletas',1),('receta','Panadería',1),('receta','Masas y bases',1),('receta','Otros',1),
 ('producto','Tortas',1),('producto','Mini tortas',1),('producto','Ponqués',1),('producto','Pies',1),
 ('producto','Postres y porciones',1),('producto','Dulces y galletas',1),('producto','Combos',1),
 ('producto','Extras y servicios',1);

INSERT INTO materiales (id, nombre, unidad_base, creado_en, actualizado_en)
  SELECT id, nombre,
         CASE unidad WHEN 'g' THEN 'g' WHEN 'kg' THEN 'g' WHEN 'ml' THEN 'ml' WHEN 'l' THEN 'ml' ELSE 'un' END,
         creado_en, creado_en
  FROM ingredientes;
INSERT INTO material_presentaciones (material_id, descripcion, cantidad_base, precio_ref, es_default)
  SELECT id, cantidad_compra || ' ' || unidad,
         cantidad_compra * CASE unidad WHEN 'kg' THEN 1000 WHEN 'l' THEN 1000 ELSE 1 END,
         precio_compra, 1
  FROM ingredientes WHERE cantidad_compra > 0;
UPDATE recetas SET rendimiento_und = porciones, factor_precio = 1 + margen / 100.0, actualizado_en = creado_en;
INSERT INTO receta_lineas (receta_id, componente, tipo, material_id, cantidad, incluido_en_costo)
  SELECT receta_id, 'Receta', 'base', ingrediente_id,
         cantidad * CASE unidad WHEN 'kg' THEN 1000 WHEN 'l' THEN 1000 ELSE 1 END, 1
  FROM receta_items;
`,
  },
];

export const VERSION_ESQUEMA = MIGRACIONES[MIGRACIONES.length - 1].version;
