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
];

export const VERSION_ESQUEMA = MIGRACIONES[MIGRACIONES.length - 1].version;
