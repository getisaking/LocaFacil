ALTER TABLE veiculos ADD COLUMN foto_id VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE veiculos ADD CONSTRAINT veiculos_foto_id_formato
  CHECK (foto_id = '' OR foto_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
