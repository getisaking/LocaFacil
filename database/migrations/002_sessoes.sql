ALTER TABLE usuarios ADD COLUMN versao_token INTEGER NOT NULL DEFAULT 0;
COMMENT ON COLUMN usuarios.versao_token IS 'Incrementada na troca de senha para invalidar tokens anteriores.';
