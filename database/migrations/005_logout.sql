CREATE TABLE sessoes_revogadas (
  token_hash CHAR(64) PRIMARY KEY,
  expira_em TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessoes_revogadas_expiracao ON sessoes_revogadas (expira_em);
