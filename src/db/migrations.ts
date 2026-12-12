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
  // TODO fase 2 (recetas/costeo): agregar migración v2 con tablas de ingredientes y recetas.
];

export const VERSION_ESQUEMA = MIGRACIONES[MIGRACIONES.length - 1].version;
