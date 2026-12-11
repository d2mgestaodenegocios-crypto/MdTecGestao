-- Referência. O servidor cria e atualiza estas tabelas sozinho na primeira vez que roda.
-- Tabelas antigas (config, versao, contadores) ficam guardadas: a migração copia os dados da Yasmin e não apaga nada.
CREATE TABLE IF NOT EXISTS app (k TEXT PRIMARY KEY, v TEXT NOT NULL);                      -- configurações da plataforma
CREATE TABLE IF NOT EXISTS clientes (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, nome TEXT NOT NULL,
  modelo TEXT NOT NULL DEFAULT 'lanchonete', status TEXT NOT NULL DEFAULT 'teste', plano TEXT NOT NULL DEFAULT 'mensal',
  vence_em TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', telefone TEXT NOT NULL DEFAULT '', doc TEXT NOT NULL DEFAULT '',
  obs TEXT NOT NULL DEFAULT '', origem TEXT NOT NULL DEFAULT 'painel', criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cardapios (cliente TEXT PRIMARY KEY, dados TEXT NOT NULL DEFAULT '{}', atualizado TEXT NOT NULL DEFAULT '',
  ver INTEGER NOT NULL DEFAULT 0, ped_ver INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hash TEXT NOT NULL, sal TEXT NOT NULL, iter INTEGER NOT NULL, criado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pagamentos (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, plano TEXT NOT NULL, valor REAL NOT NULL,
  status TEXT NOT NULL, criado TEXT NOT NULL, confirmado TEXT, ate TEXT, obs TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS contadores_c (cliente TEXT NOT NULL, dia TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (cliente, dia));
CREATE TABLE IF NOT EXISTS fotos (chave TEXT PRIMARY KEY, tipo TEXT NOT NULL, dados BLOB NOT NULL, criado TEXT NOT NULL);
-- pedidos: ganha a coluna "cliente" (os pedidos que já existiam ficam com a Yasmin)
-- v10: sistema de caixa (PDV) de cada loja
-- integracoes ganha a coluna "caixa" (link, chave de segurança, ligado, enviar status), fora do cardápio público
-- ALTER TABLE integracoes ADD COLUMN caixa TEXT NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS caixa_log (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente TEXT NOT NULL, quando TEXT NOT NULL,
  ok INTEGER NOT NULL, evento TEXT NOT NULL DEFAULT '', teste INTEGER NOT NULL DEFAULT 0, senha INTEGER, pedido TEXT, http INTEGER, msg TEXT NOT NULL DEFAULT '');
-- v11: pagamento online pelo Mercado Pago
-- integracoes ganha a coluna "mp" (token e opções da loja, nunca vai para o cardápio público)
-- ALTER TABLE integracoes ADD COLUMN mp TEXT NOT NULL DEFAULT '{}';
-- pagamentos ganha a coluna "mp" (dados da cobrança da assinatura pelo Mercado Pago). Novas situações: aguardando, pago_mp, expirado.
-- ALTER TABLE pagamentos ADD COLUMN mp TEXT NOT NULL DEFAULT '{}';
-- pedidos: novas situações "aguardando" (esperando o pagamento online, fora da cozinha) e "expirado" (não foi pago)
-- v12: pagamento online pelo PagBank
-- integracoes ganha a coluna "pb" (token e opções da loja, nunca vai para o cardápio público)
-- ALTER TABLE integracoes ADD COLUMN pb TEXT NOT NULL DEFAULT '{}';
-- v13: regras de pagamento da loja (valem para qualquer provedor), por exemplo {"exigir": true} = só aceitar pedido pago online
-- ALTER TABLE integracoes ADD COLUMN pagcfg TEXT NOT NULL DEFAULT '{}';
-- v14: bancos antigos da Yasmin tinham travas (CHECK) em pedidos.tipo e pedidos.status. O Worker recria a tabela sem elas
-- sozinho, copiando todos os pedidos numa operação só (veja garantirBanco em src/worker.js).
-- v15: planos. clientes.nivel = essencial | profissional | alta | NULL (loja antiga, tudo liberado até escolher). pagamentos.nivel = plano pago.
-- ALTER TABLE clientes ADD COLUMN nivel TEXT;
-- ALTER TABLE pagamentos ADD COLUMN nivel TEXT;
-- v16: comanda do garçom
-- CREATE TABLE equipe (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, nome TEXT NOT NULL, pin TEXT NOT NULL, sal TEXT NOT NULL, iter INTEGER NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, criado TEXT NOT NULL);
-- CREATE TABLE contas (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, mesa TEXT NOT NULL, aberta TEXT NOT NULL, fechada TEXT, garcom TEXT NOT NULL DEFAULT '', subtotal REAL NOT NULL DEFAULT 0,
--   servico REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0, pessoas INTEGER NOT NULL DEFAULT 1, pagamentos TEXT NOT NULL DEFAULT '[]', fechou TEXT NOT NULL DEFAULT '');
-- Pedidos do garçom guardam extra.garcom (nome) e extra.conta (id da conta da mesa).
-- v17: erros seguidos de PIN por loja (pausa de 15 minutos após 10 erros)
-- CREATE TABLE tentativas (chave TEXT PRIMARY KEY, erros INTEGER NOT NULL DEFAULT 0, ate TEXT);
-- Tokens de pagamento (integracoes.mp/pb e app mercadopago): campo token cifrado como "enc1:<iv>:<dados>" quando o segredo CHAVE_SEGURANCA existe.
