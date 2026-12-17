\set ON_ERROR_STOP off
\pset tuples_only on
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001'), ('bbbbbbbb-0000-4000-8000-000000000002');

create or replace function pg_temp.intenta(titulo text, sentencia text) returns void language plpgsql as $$
declare cod text; msg text;
begin
  begin
    execute sentencia;
    raise notice '✔ % → permitido', titulo;
  exception when others then
    get stacked diagnostics cod = returned_sqlstate, msg = message_text;
    raise notice '✘ % → bloqueado [%]', titulo, cod;
  end;
end $$;
grant execute on function pg_temp.intenta(text,text) to public;

-- Usuario A crea datos (sin enviar negocio_id: lo pone la base)
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into clientes (id, nombre, creado_en) values ('c1000000-0000-4000-8000-000000000001','Nairy','2026-12-01');
insert into encargos (id, cliente_id, descripcion, fecha_entrega, hora_entrega, estado, precio_total, creado_en)
  values ('e1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','Torta','2026-12-13','12:00','pendiente',18,'2026-12-01');
insert into pagos (id, encargo_id, fecha, monto, tipo) values ('a1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','2026-12-12',5,'abono');
insert into fotos (id, encargo_id, archivo, creado_en) values ('f1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','e1.jpg','x');
select 'A ve sus filas: ' || count(*) || ' cliente(s), negocio_id = A: ' || bool_and(negocio_id = 'aaaaaaaa-0000-4000-8000-000000000001') from clientes;

-- Reglas de integridad (los códigos 22xxx/23xxx/42501 son los que el conector descarta como "fatales")
select pg_temp.intenta('estado inválido', $q$ insert into encargos (id, cliente_id, descripcion, fecha_entrega, hora_entrega, estado, precio_total, creado_en) values (gen_random_uuid(),'c1000000-0000-4000-8000-000000000001','x','2026-12-13','12:00','volando',1,'x') $q$);
select pg_temp.intenta('fecha con formato inválido', $q$ insert into gastos (id, fecha, descripcion, monto) values (gen_random_uuid(),'13/12/2026','x',1) $q$);
select pg_temp.intenta('encargo de un cliente inexistente', $q$ insert into encargos (id, cliente_id, descripcion, fecha_entrega, hora_entrega, estado, precio_total, creado_en) values (gen_random_uuid(),gen_random_uuid(),'x','2026-12-13','12:00','pendiente',1,'x') $q$);
select pg_temp.intenta('borrar un cliente que tiene encargos', $q$ delete from clientes where id = 'c1000000-0000-4000-8000-000000000001' $q$);
select pg_temp.intenta('línea de receta con material Y sub-receta', $q$ insert into receta_lineas (id, receta_id, material_id, subreceta_id, cantidad) values (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),1) $q$);
select pg_temp.intenta('presentación con cantidad 0', $q$ insert into material_presentaciones (id, material_id, descripcion, cantidad_base) values (gen_random_uuid(),gen_random_uuid(),'x',0) $q$);
-- Upsert como lo hace el conector (PUT) y actualización parcial (PATCH)
select pg_temp.intenta('upsert (PUT) de una fila propia', $q$ insert into clientes (id, nombre, creado_en) values ('c1000000-0000-4000-8000-000000000001','Nairy B','2026-12-01') on conflict (id) do update set nombre = excluded.nombre, creado_en = excluded.creado_en $q$);
select 'nombre tras el upsert: ' || nombre from clientes;
reset role;

-- Usuario B no ve ni toca lo de A
set role authenticated; set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select 'B ve ' || count(*) || ' cliente(s) de A' from clientes;
select pg_temp.intenta('B inserta una fila a nombre de A', $q$ insert into clientes (id, nombre, creado_en, negocio_id) values (gen_random_uuid(),'intruso','x','aaaaaaaa-0000-4000-8000-000000000001') $q$);
select pg_temp.intenta('B sobrescribe una fila de A (upsert)', $q$ insert into clientes (id, nombre, creado_en) values ('c1000000-0000-4000-8000-000000000001','hackeado','x') on conflict (id) do update set nombre = excluded.nombre $q$);
update clientes set nombre = 'hackeado' where id = 'c1000000-0000-4000-8000-000000000001';
delete from pagos where id = 'a1000000-0000-4000-8000-000000000001';
reset role;
select 'A sigue intacto: ' || (select nombre from clientes where id='c1000000-0000-4000-8000-000000000001') || ', pagos = ' || (select count(*) from pagos);

-- Cascadas al borrar un encargo (como hace la app: pagos y fotos primero, luego el encargo)
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
delete from encargos where id = 'e1000000-0000-4000-8000-000000000001';
select 'tras borrar el encargo: pagos = ' || (select count(*) from pagos) || ', fotos = ' || (select count(*) from fotos);

-- Almacenamiento de fotos: cada usuario solo su carpeta
select pg_temp.intenta('A sube a su carpeta', $q$ insert into storage.objects (bucket_id, name) values ('fotos','aaaaaaaa-0000-4000-8000-000000000001/e1.jpg') $q$);
select pg_temp.intenta('A sube a la carpeta de B', $q$ insert into storage.objects (bucket_id, name) values ('fotos','bbbbbbbb-0000-4000-8000-000000000002/e1.jpg') $q$);
reset role;
