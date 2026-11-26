-- LocaFacil | Projeto Integrador Full Stack
-- PostgreSQL. Executar uma vez em um banco vazio, ja criado.
-- Exemplo: psql -d locafacil -v ON_ERROR_STOP=1 -f locafacil_banco.sql
-- O script nao apaga nem substitui tabelas existentes.
-- A extensao btree_gist precisa estar disponivel para o usuario do banco.

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE usuarios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(120) NOT NULL CHECK (length(btrim(nome)) >= 2),
    email VARCHAR(254) NOT NULL CHECK (length(btrim(email)) > 0),
    senha_hash VARCHAR(255) NOT NULL CHECK (length(senha_hash) >= 60),
    telefone VARCHAR(20),
    perfil VARCHAR(20) NOT NULL DEFAULT 'cliente'
        CHECK (perfil IN ('cliente', 'admin')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX usuarios_email_unico
    ON usuarios (lower(btrim(email)));

CREATE TABLE categorias (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(80) NOT NULL CHECK (length(btrim(nome)) >= 2),
    descricao VARCHAR(300)
);

CREATE UNIQUE INDEX categorias_nome_unico
    ON categorias (lower(btrim(nome)));

CREATE TABLE veiculos (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT,
    placa VARCHAR(7) NOT NULL UNIQUE
        CHECK (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
    marca VARCHAR(60) NOT NULL CHECK (length(btrim(marca)) > 0),
    modelo VARCHAR(80) NOT NULL CHECK (length(btrim(modelo)) > 0),
    ano SMALLINT NOT NULL CHECK (ano BETWEEN 1900 AND 2100),
    cor VARCHAR(40) NOT NULL CHECK (length(btrim(cor)) > 0),
    valor_diaria NUMERIC(10,2) NOT NULL
        CHECK (valor_diaria > 0 AND valor_diaria <> 'NaN'::numeric),
    status_operacional VARCHAR(20) NOT NULL DEFAULT 'ativo'
        CHECK (status_operacional IN ('ativo', 'manutencao', 'inativo')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX veiculos_categoria_idx ON veiculos(categoria_id);

CREATE TABLE locacoes (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    veiculo_id INTEGER NOT NULL REFERENCES veiculos(id) ON DELETE RESTRICT,
    data_inicio DATE NOT NULL CHECK (isfinite(data_inicio)),
    data_fim DATE NOT NULL CHECK (isfinite(data_fim)),
    valor_diaria_contratada NUMERIC(10,2) NOT NULL
        CHECK (valor_diaria_contratada > 0
            AND valor_diaria_contratada <> 'NaN'::numeric),
    status VARCHAR(20) NOT NULL DEFAULT 'reservada'
        CHECK (status IN ('reservada', 'em_andamento', 'concluida', 'cancelada')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT locacoes_periodo_valido CHECK (data_fim > data_inicio),
    -- Intervalo [inicio, fim): 12/11 a 15/11 corresponde a 3 diarias.
    -- A proxima reserva pode comecar em 15/11.
    -- Cancelamento libera o periodo; conclusao preserva o historico.
    -- A restricao tambem protege contra insercoes concorrentes.
    CONSTRAINT locacoes_sem_sobreposicao
        EXCLUDE USING gist (
            veiculo_id WITH =,
            daterange(data_inicio, data_fim, '[)') WITH &&
        ) WHERE (status <> 'cancelada')
);

CREATE INDEX locacoes_usuario_idx ON locacoes(usuario_id);
CREATE INDEX locacoes_veiculo_idx ON locacoes(veiculo_id);

-- Evita duas retiradas abertas para o mesmo veiculo, mesmo em datas diferentes.
CREATE UNIQUE INDEX locacoes_uma_em_andamento_por_veiculo
    ON locacoes(veiculo_id) WHERE status = 'em_andamento';

-- Dias e total sao derivados; nao precisam ser duplicados na tabela.
CREATE VIEW resumo_locacoes AS
SELECT
    id,
    usuario_id,
    veiculo_id,
    data_inicio,
    data_fim,
    valor_diaria_contratada,
    status,
    criado_em,
    data_fim - data_inicio AS quantidade_diarias,
    (data_fim - data_inicio) * valor_diaria_contratada AS valor_total
FROM locacoes;

COMMIT;

-- Responsabilidades da API (nao implementadas por este DDL):
-- 1. Gerar o hash da senha, autenticar e autorizar cada operacao.
-- 2. Validar email e senha; o CHECK de tamanho nao comprova um hash valido.
-- 3. Criar cadastro publico sempre como cliente e obter usuario_id do token.
-- 4. Validar inicio >= data atual no fuso America/Sao_Paulo para novas reservas.
-- 5. Ler preco e status do veiculo dentro da transacao (SELECT ... FOR UPDATE).
-- 6. Aceitar reservas somente de veiculos ativos; nao confiar no preco do cliente.
-- 7. Validar transicoes de status e permitir DELETE apenas de locacao cancelada.
-- 8. Manter valor_diaria_contratada nas alteracoes de datas da mesma reserva.
-- 9. Bloquear manutencao/inativacao com reservas ou locacoes em andamento.
-- 10. Tratar conflitos de unicidade, exclusao e chaves estrangeiras como HTTP 409.
-- 11. Impedir retirada enquanto houver outra locacao em andamento do veiculo.
