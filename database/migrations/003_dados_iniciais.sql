CREATE TABLE seed_history (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE seed_history IS 'Controle técnico para não recriar exemplos excluídos pelo usuário.';
