// Plataforma de cardápios digitais · Cloudflare Workers + D1
// Segredos do Worker: ADMIN_EMAIL e ADMIN_SENHA (painel geral). DONO_EMAIL/DONO_SENHA: login antigo da Yasmin (migrado sozinho).
// Opcionais: TURNSTILE_SITEKEY, TURNSTILE_SECRET (anti-robô).
// CHAVE_SEGURANCA (recomendado): assina os logins e cifra os tokens de pagamento (src/seguranca.js).
// Mercado Pago e PagBank: não usam segredo do Worker. Cada loja cola o token na aba "Pagamento online"; o da plataforma (Mercado Pago) fica no painel.

import { temChaveSeguranca, chaveSessaoSegredo, cifrar, decifrar, cifrado } from "./seguranca.js";
import { MODELOS, modeloPorId, cardapioInicial, cssModelo, listaModelos } from "./modelos.js";
import { FONTES, cssVisual } from "./fontes.js";
import { cfgPedidos, validarEntrega, aplicarOpcoes, linhasCliente, PAGAMENTOS, nomePag, TIPOS_FORA } from "./pedidos.js";
import { contaMP, criarPix, criarCheckout, pagamentoMP, buscarPorRef, estornarMP, cancelarMP, tokenOk } from "./mercadopago.js";
import { contaPB, criarCheckoutPB, pedidoPB, buscarCheckoutPB, estornarPB, inativarPB, tokenPBOk } from "./pagbank.js";
import { NIVEIS, ORDEM_NIVEIS, nivelOk, PRECOS_PADRAO, recursosDe, temRecurso, msgPlano, precoPlano, tabelaPrecos } from "./planos.js";
import { paginaLegal, VERSAO_TERMOS, VERSAO_PRIVACIDADE, ROTAS_LEGAIS, RETENCAO, empresaCompleta } from "./legal.js";
import { rotaFontes } from "./gfontes.js";
import { VERSAO_APP } from "./versao.js";

const FUSO = "America/Sao_Paulo";
const DIA_MS = 86400000;
const ITER = 25000; // PBKDF2 (dá para subir no plano pago; cada senha guarda o próprio número)
const RESERVADOS = new Set(["api", "fotos", "painel", "s", "demo", "admin", "entrar", "cadastro", "planos", "sw.js", "manifest.webmanifest",
  "favicon.ico", "robots.txt", "app", "www", "suporte", "ajuda", "login", "conta", "assinatura", "termos", "privacidade",
  "reembolso", "cookies", "suboperadores", "licencas", "dados", "contato", "descadastrar", "gf", "seguranca", "lgpd", "dpa", "sobre"]);
// preco_mensal / preco_anual: preço antigo, só para as lojas que ainda não têm plano escolhido. niveis: preços de cada plano.
const PADRAO_PLATAFORMA = { nome: "Mar7ins WorkFlow", preco_mensal: 29.9, preco_anual: 300, niveis: PRECOS_PADRAO, pix_chave: "", pix_nome: "", whatsapp: "", teste_dias: 7, carencia: 3,
  // Dados da empresa responsável (aparecem nas páginas legais e no rodapé). Nunca inventar: ficam vazios até o administrador preencher.
  empresa: { razao: "", doc: "", endereco: "", email: "", encarregado: "", encarregado_email: "" } };
// Política de segurança: só scripts da própria plataforma e do anti-robô da Cloudflare. Nenhum rastreador de terceiros carrega.
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; " +
  "font-src 'self' data:; connect-src 'self' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; worker-src 'self' blob:; media-src 'self' data: blob:; " +
  "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'";
const CAB_HTML = { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-frame-options": "SAMEORIGIN", "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin", "content-security-policy": CSP, "x-robots-tag": "noai, noimageai", "permissions-policy": "camera=(self), microphone=(), geolocation=(), interest-cohort=()" };

const json = (dados, status = 200, extra = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const erro = (msg, status = 400) => json({ erro: msg }, status);
const agoraISO = () => new Date().toISOString();

function diaHoje(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
const somaDias = (dia, n) => { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const somaMeses = (dia, n) => {
  const d = new Date(dia + "T12:00:00Z"); const alvo = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(alvo, fim));
  return d.toISOString().slice(0, 10);
};
const difDias = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / DIA_MS); // b - a
const SEMANA = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const diaSemanaHoje = () => SEMANA[new Intl.DateTimeFormat("en-US", { timeZone: FUSO, weekday: "short" }).format(new Date())];
const mesHoje = () => +new Intl.DateTimeFormat("en-US", { timeZone: FUSO, month: "numeric" }).format(new Date());

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uTexto = (t) => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (t) => decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/"))));
function iguais(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = enc.encode(a), y = enc.encode(b); let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] || 0) ^ (y[i] || 0);
  return dif === 0;
}
const aleatorio = (n = 16) => b64u(crypto.getRandomValues(new Uint8Array(n)));
const senhaTemporaria = () => { const L = "abcdefghjkmnpqrstuvwxyz23456789"; const r = crypto.getRandomValues(new Uint8Array(10)); return [...r].map((x) => L[x % L.length]).join(""); };
async function corpoJson(req) { try { return await req.json(); } catch { return null; } }
const ipDe = (req) => req.headers.get("cf-connecting-ip") || "sem-ip";
async function excedeu(limitador, chave) {
  if (!limitador) return false;
  // Se o serviço de limite falhar, libera (não derruba a loja), mas fica registrado no log
  try { const { success } = await limitador.limit({ key: chave }); return !success; } catch (e) { console.error("limite indisponível", chave.split(":")[0], String(e)); return false; }
}

// ---------- registros legais ----------
const uaDe = (req) => String((req && req.headers.get("user-agent")) || "").slice(0, 200);
// Prova de aceite dos termos e de consentimentos (quem, quando, qual versão, de onde)
async function registrar(env, req, { cliente = null, usuario = null, email = "", tipo, versao = "", valor = "" }) {
  await env.DB.prepare("INSERT INTO registros (quando, cliente, usuario, email, tipo, versao, valor, ip, ua) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(agoraISO(), cliente, usuario, email, tipo, versao, String(valor), req ? ipDe(req) : "", uaDe(req)).run();
}
// Registro de acesso à aplicação (Marco Civil da Internet, art. 15): guardado por 6 meses e depois apagado sozinho
async function acesso(env, req, ator, evento, cliente = null, usuario = null) {
  try {
    await env.DB.prepare("INSERT INTO acessos (quando, ator, cliente, usuario, evento, ip, ua) VALUES (?,?,?,?,?,?,?)")
      .bind(agoraISO(), ator, cliente, usuario, evento, req ? ipDe(req) : "", uaDe(req)).run();
  } catch (e) { console.error("acesso", e); }
}
// Último aceite de cada documento de um cliente
async function aceitesDe(env, cliente) {
  const { results } = await env.DB.prepare("SELECT tipo, versao, max(quando) AS quando FROM registros WHERE cliente = ? AND tipo IN ('termos','privacidade') GROUP BY tipo, versao").bind(cliente).all();
  const ok = (t, v) => results.some((r) => r.tipo === t && r.versao === v);
  const ult = (t) => results.filter((r) => r.tipo === t).sort((a, b) => b.quando.localeCompare(a.quando))[0] || null;
  return { em_dia: ok("termos", VERSAO_TERMOS) && ok("privacidade", VERSAO_PRIVACIDADE), termos: ult("termos"), privacidade: ult("privacidade"),
    versoes: { termos: VERSAO_TERMOS, privacidade: VERSAO_PRIVACIDADE } };
}
const prazoDias = (n) => new Date(Date.now() + n * DIA_MS).toISOString();
async function novaSolicitacao(env, d) {
  const id = "s_" + aleatorio(8);
  await env.DB.prepare("INSERT INTO solicitacoes (id, criado, tipo, origem, cliente, nome, contato, loja, detalhe, valor, status, prazo, atualizado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, agoraISO(), d.tipo, d.origem, d.cliente || null, d.nome || "", d.contato || "", d.loja || "", d.detalhe || "", d.valor ?? null, d.status || "aberta",
      prazoDias(d.prazo ?? 15), agoraISO()).run();
  return id;
}

// Apaga uma conta e tudo o que é dela. Ficam só o que a lei manda guardar: pagamentos (5 anos, fiscal),
// registros de aceite e consentimento (prova, 5 anos) e registros de acesso (6 meses). Tudo isso some sozinho depois.
async function excluirConta(env, k) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM pedidos WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM integracoes WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM wa_log WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM caixa_log WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM contadores_c WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM cardapios WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM usuarios WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM fotos WHERE chave LIKE ?").bind(k.id === "yasmin" ? "produtos/%" : `c/${k.id}/%`),
    env.DB.prepare("UPDATE pagamentos SET obs = '' WHERE cliente = ?").bind(k.id),
    env.DB.prepare("DELETE FROM clientes WHERE id = ?").bind(k.id),
    // marca a data do encerramento: a partir dela contam os 5 anos de guarda dos registros de aceite
    env.DB.prepare("INSERT INTO registros (quando, cliente, tipo, valor) VALUES (?, ?, 'encerramento', ?)").bind(agoraISO(), k.id, k.slug),
  ]);
  if (env.FOTOS && k.id === "yasmin") {
    try { let cur; do { const l = await env.FOTOS.list({ prefix: "produtos/", cursor: cur }); for (const x of l.keys) await env.FOTOS.delete(x.name); cur = l.list_complete ? null : l.cursor; } while (cur); } catch (e) { console.error(e); }
  }
}

// Limites de retenção (rodam todo dia pelo agendamento do Worker, e sob demanda no painel)
async function aplicarRetencao(env) {
  await garantirBanco(env);
  const agora = Date.now(), iso = (dias) => new Date(agora - dias * DIA_MS).toISOString(), dia = (dias) => somaDias(diaHoje(), -dias);
  const R = RETENCAO;
  const res = await env.DB.batch([
    // Pedidos: tira nome, telefone, endereço, troco e observação; ficam itens, valores e forma de pedido
    env.DB.prepare(`UPDATE pedidos SET nome = 'Cliente', obs = '', anon = 1, extra = json_remove(CASE WHEN json_valid(extra) THEN extra ELSE '{}' END, '$.tel', '$.end', '$.troco')
      WHERE anon = 0 AND criado < ?`).bind(iso(R.pedidos_dados_pessoais)),
    env.DB.prepare("DELETE FROM pedidos WHERE criado < ?").bind(iso(R.pedidos_total)),
    env.DB.prepare("DELETE FROM wa_log WHERE quando < ?").bind(iso(R.wa_log)),
    env.DB.prepare("DELETE FROM caixa_log WHERE quando < ?").bind(iso(R.wa_log)),
    env.DB.prepare("DELETE FROM acessos WHERE quando < ?").bind(iso(R.acessos)),
    env.DB.prepare("DELETE FROM solicitacoes WHERE status != 'aberta' AND atualizado < ?").bind(iso(R.solicitacoes)),
    env.DB.prepare(`DELETE FROM registros WHERE (cliente IS NULL AND quando < ?) OR (cliente NOT IN (SELECT id FROM clientes)
      AND cliente IN (SELECT cliente FROM registros WHERE cliente IS NOT NULL GROUP BY cliente HAVING max(quando) < ?))`).bind(iso(R.registros_apos_fim), iso(R.registros_apos_fim)),
    env.DB.prepare("DELETE FROM pagamentos WHERE criado < ? AND cliente NOT IN (SELECT id FROM clientes)").bind(iso(R.pagamentos)),
    // Pagamento online que ninguém pagou: o pedido some da espera e a cobrança da assinatura fica como expirada
    env.DB.prepare("UPDATE pedidos SET status = 'expirado' WHERE status = 'aguardando' AND criado < ?").bind(iso(1)),
    env.DB.prepare("UPDATE pagamentos SET status = 'expirado' WHERE status = 'aguardando' AND criado < ?").bind(iso(2)),
  ]);
  // Contas paradas: teste que nunca pagou e contas canceladas pelo dono, depois do prazo
  const { results: velhas } = await env.DB.prepare(`SELECT id, slug FROM clientes k WHERE id != 'yasmin' AND (
      (status = 'teste' AND vence_em < ? AND NOT EXISTS (SELECT 1 FROM pagamentos g WHERE g.cliente = k.id AND g.status IN ('confirmado','registrado','informado')))
      OR (cancelado_em IS NOT NULL AND vence_em < ?))`).bind(dia(R.contas_paradas), dia(R.contas_paradas)).all();
  for (const k of velhas) { await excluirConta(env, k); await acesso(env, null, "sistema", "conta_apagada_retencao", k.id); }
  return { anonimizados: res[0].meta.changes, pedidos_apagados: res[1].meta.changes, wa_log: res[2].meta.changes, caixa_log: res[3].meta.changes, acessos: res[4].meta.changes, contas_apagadas: velhas.length };
}

// Tokens gravados antes do segredo CHAVE_SEGURANCA: cifra todos de uma vez (idempotente; o que já está cifrado fica como está)
let tokensCifrados = false;
async function cifrarTokensAntigos(env) {
  if (tokensCifrados || !temChaveSeguranca(env)) return;
  tokensCifrados = true;
  const abertos = (v) => { try { const c = JSON.parse(v || "{}"); return c.token && !cifrado(c.token); } catch { return false; } };
  const { results } = await env.DB.prepare("SELECT cliente, mp, pb FROM integracoes WHERE mp LIKE '%\"token\":\"%' OR pb LIKE '%\"token\":\"%'").all();
  const ops = [];
  for (const r of results) {
    for (const col of ["mp", "pb"]) {
      if (!abertos(r[col])) continue;
      ops.push(env.DB.prepare(`UPDATE integracoes SET ${col} = ? WHERE cliente = ? AND ${col} = ?`).bind(await gravarJsonComToken(env, JSON.parse(r[col])), r.cliente, r[col]));
    }
  }
  const pl = await env.DB.prepare("SELECT v FROM app WHERE k = 'mercadopago'").first();
  if (pl && abertos(pl.v)) ops.push(env.DB.prepare("UPDATE app SET v = ? WHERE k = 'mercadopago' AND v = ?").bind(await gravarJsonComToken(env, JSON.parse(pl.v)), pl.v));
  if (ops.length) { await env.DB.batch(ops); console.log("seguranca: tokens cifrados", ops.length); }
}

// ---------- banco: criação e migração automática da Yasmin ----------
let bancoOk = false;
async function garantirBanco(env) {
  if (bancoOk) return;
  const v = await env.DB.prepare("SELECT v FROM app WHERE k = 'versao_banco'").first().catch(() => null);
  if (v && +v.v >= 17) { bancoOk = true; return; }
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS app (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS clientes (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, nome TEXT NOT NULL,
      modelo TEXT NOT NULL DEFAULT 'lanchonete', status TEXT NOT NULL DEFAULT 'teste', plano TEXT NOT NULL DEFAULT 'mensal',
      vence_em TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', telefone TEXT NOT NULL DEFAULT '', doc TEXT NOT NULL DEFAULT '',
      obs TEXT NOT NULL DEFAULT '', origem TEXT NOT NULL DEFAULT 'painel', criado TEXT NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS cardapios (cliente TEXT PRIMARY KEY, dados TEXT NOT NULL DEFAULT '{}',
      atualizado TEXT NOT NULL DEFAULT '', ver INTEGER NOT NULL DEFAULT 0, ped_ver INTEGER NOT NULL DEFAULT 0)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      hash TEXT NOT NULL, sal TEXT NOT NULL, iter INTEGER NOT NULL, criado TEXT NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pagamentos (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, plano TEXT NOT NULL, valor REAL NOT NULL,
      status TEXT NOT NULL, criado TEXT NOT NULL, confirmado TEXT, ate TEXT, obs TEXT NOT NULL DEFAULT '')`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS pagamentos_cliente_idx ON pagamentos (cliente, criado)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS contadores_c (cliente TEXT NOT NULL, dia TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (cliente, dia))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS fotos (chave TEXT PRIMARY KEY, tipo TEXT NOT NULL, dados BLOB NOT NULL, criado TEXT NOT NULL)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pedidos (id TEXT PRIMARY KEY, dia TEXT NOT NULL, senha INTEGER NOT NULL, nome TEXT NOT NULL,
      obs TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL, itens TEXT NOT NULL, total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'novo',
      criado TEXT NOT NULL, atualizado TEXT NOT NULL)`),
  ]);
  const cols = await env.DB.prepare("PRAGMA table_info(pedidos)").all();
  if (!cols.results.some((c) => c.name === "cliente"))
    await env.DB.prepare("ALTER TABLE pedidos ADD COLUMN cliente TEXT NOT NULL DEFAULT 'yasmin'").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS pedidos_cliente_dia_idx ON pedidos (cliente, dia, status)").run();

  // Yasmin: primeira cliente. Copia cardápio, numeração do dia e o login que já existia.
  const y = await env.DB.prepare("SELECT id FROM clientes WHERE id = 'yasmin'").first();
  if (!y) {
    const cfg = await env.DB.prepare("SELECT c.dados, c.atualizado, v.cfg, v.ped FROM config c, versao v WHERE c.id = 1 AND v.id = 1").first().catch(() => null);
    const hoje = diaHoje();
    const ops = [
      env.DB.prepare("INSERT OR IGNORE INTO clientes (id, slug, nome, modelo, status, plano, vence_em, email, origem, criado) VALUES ('yasmin','yasmin','Yasmim Lanches','lanchonete','ativo','anual',?,?,'migracao',?)")
        .bind(somaMeses(hoje, 12), (env.DONO_EMAIL || "").trim().toLowerCase(), agoraISO()),
      env.DB.prepare("INSERT OR IGNORE INTO cardapios (cliente, dados, atualizado, ver, ped_ver) VALUES ('yasmin', ?, ?, ?, ?)")
        .bind(cfg ? cfg.dados : "{}", cfg ? cfg.atualizado : agoraISO(), cfg ? cfg.cfg : 0, cfg ? cfg.ped : 0),
    ];
    const temContadores = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='contadores'").first();
    if (temContadores) ops.push(env.DB.prepare("INSERT OR IGNORE INTO contadores_c (cliente, dia, n) SELECT 'yasmin', dia, n FROM contadores"));
    await env.DB.batch(ops);
    if (env.DONO_EMAIL && env.DONO_SENHA) await criarUsuario(env, "yasmin", env.DONO_EMAIL, env.DONO_SENHA).catch(() => {});
  }
  // v3: valor da assinatura por cliente (vazio = valor padrão da plataforma)
  const colsK = await env.DB.prepare("PRAGMA table_info(clientes)").all();
  if (!colsK.results.some((c) => c.name === "preco_mensal")) await env.DB.prepare("ALTER TABLE clientes ADD COLUMN preco_mensal REAL").run().catch(() => {});
  if (!colsK.results.some((c) => c.name === "preco_anual")) await env.DB.prepare("ALTER TABLE clientes ADD COLUMN preco_anual REAL").run().catch(() => {});
  // v4: administradores do painel guardados no banco (além de ADMIN_EMAIL/ADMIN_SENHA)
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL, sal TEXT NOT NULL, iter INTEGER NOT NULL, criado TEXT NOT NULL)").run();
  // v5: integrações de cada cliente (WhatsApp). Fica fora do cardápio para as chaves nunca irem ao público.
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS integracoes (cliente TEXT PRIMARY KEY, whatsapp TEXT NOT NULL DEFAULT '{}', ultimo TEXT NOT NULL DEFAULT '{}')").run();
  // v6: histórico dos avisos de WhatsApp (para o painel ver uso e erros)
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS wa_log (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente TEXT NOT NULL, quando TEXT NOT NULL,
    ok INTEGER NOT NULL, provedor TEXT NOT NULL DEFAULT '', teste INTEGER NOT NULL DEFAULT 0, senha INTEGER, msg TEXT NOT NULL DEFAULT '')`).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS wa_log_quando_idx ON wa_log (quando)").run();
  // v7: tipo do erro, pedido (para reenviar) e "resolvido"
  const colsL = (await env.DB.prepare("PRAGMA table_info(wa_log)").all()).results.map((c) => c.name);
  for (const [col, def] of [["codigo", "TEXT NOT NULL DEFAULT ''"], ["pedido", "TEXT"], ["resolvido", "INTEGER NOT NULL DEFAULT 0"]])
    if (!colsL.includes(col)) await env.DB.prepare(`ALTER TABLE wa_log ADD COLUMN ${col} ${def}`).run().catch(() => {});
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS wa_log_cliente_idx ON wa_log (cliente, id)").run();
  // v8: dados do cliente no pedido (telefone, mesa, endereço, pagamento, taxa)
  const colsP = (await env.DB.prepare("PRAGMA table_info(pedidos)").all()).results.map((c) => c.name);
  if (!colsP.includes("extra")) await env.DB.prepare("ALTER TABLE pedidos ADD COLUMN extra TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  // v9: LGPD e contratos. Aceite dos termos, consentimentos, registros de acesso (Marco Civil), solicitações de titulares,
  // cancelamento pelo próprio cliente e anonimização dos pedidos antigos.
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS registros (id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, cliente TEXT, usuario TEXT, email TEXT NOT NULL DEFAULT '',
      tipo TEXT NOT NULL, versao TEXT NOT NULL DEFAULT '', valor TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '', ua TEXT NOT NULL DEFAULT '')`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS registros_cliente_idx ON registros (cliente, tipo, id)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS acessos (id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, ator TEXT NOT NULL, cliente TEXT, usuario TEXT,
      evento TEXT NOT NULL, ip TEXT NOT NULL DEFAULT '', ua TEXT NOT NULL DEFAULT '')`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS acessos_quando_idx ON acessos (quando)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS acessos_cliente_idx ON acessos (cliente, id)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS solicitacoes (id TEXT PRIMARY KEY, criado TEXT NOT NULL, tipo TEXT NOT NULL, origem TEXT NOT NULL, cliente TEXT,
      nome TEXT NOT NULL DEFAULT '', contato TEXT NOT NULL DEFAULT '', loja TEXT NOT NULL DEFAULT '', detalhe TEXT NOT NULL DEFAULT '', valor REAL,
      status TEXT NOT NULL DEFAULT 'aberta', prazo TEXT NOT NULL, resposta TEXT NOT NULL DEFAULT '', atualizado TEXT NOT NULL)`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS solicitacoes_status_idx ON solicitacoes (status, criado)"),
  ]);
  const colsK9 = (await env.DB.prepare("PRAGMA table_info(clientes)").all()).results.map((c) => c.name);
  if (!colsK9.includes("cancelado_em")) await env.DB.prepare("ALTER TABLE clientes ADD COLUMN cancelado_em TEXT").run().catch(() => {});
  const colsU9 = (await env.DB.prepare("PRAGMA table_info(usuarios)").all()).results.map((c) => c.name);
  if (!colsU9.includes("marketing")) await env.DB.prepare("ALTER TABLE usuarios ADD COLUMN marketing INTEGER NOT NULL DEFAULT 0").run().catch(() => {});
  const colsP9 = (await env.DB.prepare("PRAGMA table_info(pedidos)").all()).results.map((c) => c.name);
  if (!colsP9.includes("anon")) await env.DB.prepare("ALTER TABLE pedidos ADD COLUMN anon INTEGER NOT NULL DEFAULT 0").run().catch(() => {});
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS pedidos_anon_idx ON pedidos (anon, criado)").run();
  // v10: sistema de caixa (PDV) de cada loja, recebe os pedidos por um link (webhook), e o histórico dos envios
  const colsI = (await env.DB.prepare("PRAGMA table_info(integracoes)").all()).results.map((c) => c.name);
  if (!colsI.includes("caixa")) await env.DB.prepare("ALTER TABLE integracoes ADD COLUMN caixa TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS caixa_log (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente TEXT NOT NULL, quando TEXT NOT NULL,
    ok INTEGER NOT NULL, evento TEXT NOT NULL DEFAULT '', teste INTEGER NOT NULL DEFAULT 0, senha INTEGER, pedido TEXT, http INTEGER, msg TEXT NOT NULL DEFAULT '')`).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS caixa_log_cliente_idx ON caixa_log (cliente, id)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS caixa_log_quando_idx ON caixa_log (quando)").run();
  // v11: pagamento online pelo Mercado Pago (configuração da loja e dados da cobrança da assinatura)
  if (!colsI.includes("mp")) await env.DB.prepare("ALTER TABLE integracoes ADD COLUMN mp TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  const colsG = (await env.DB.prepare("PRAGMA table_info(pagamentos)").all()).results.map((c) => c.name);
  if (!colsG.includes("mp")) await env.DB.prepare("ALTER TABLE pagamentos ADD COLUMN mp TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  // v12: pagamento online pelo PagBank (configuração da loja)
  if (!colsI.includes("pb")) await env.DB.prepare("ALTER TABLE integracoes ADD COLUMN pb TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  // v13: regras de pagamento da loja que valem para qualquer provedor (ex.: só aceitar pedido pago online)
  if (!colsI.includes("pagcfg")) await env.DB.prepare("ALTER TABLE integracoes ADD COLUMN pagcfg TEXT NOT NULL DEFAULT '{}'").run().catch(() => {});
  // v14: a tabela de pedidos da primeira versão da Yasmin tinha travas (CHECK) que só aceitavam os tipos "Comer aqui" e
  // "Para viagem" e as situações antigas. Isso barrava entrega, retirada e o pedido aguardando pagamento online.
  // Recria a tabela sem essas travas, copiando todos os pedidos, numa operação só (se algo falhar, nada muda).
  const tp = await env.DB.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pedidos'").first();
  if (tp && /CHECK\s*\(\s*(tipo|status)/i.test(tp.sql)) {
    const conhecidas = ["id", "dia", "senha", "nome", "obs", "tipo", "itens", "total", "status", "criado", "atualizado", "cliente", "extra", "anon"];
    const cs = (await env.DB.prepare("PRAGMA table_info(pedidos)").all()).results.map((c) => c.name);
    if (cs.some((c) => !conhecidas.includes(c))) console.error("pedidos: coluna desconhecida, tabela não recriada", cs);
    else {
      const lista = cs.join(", ");
      await env.DB.batch([
        env.DB.prepare("DROP TABLE IF EXISTS pedidos_v14"),
        env.DB.prepare(`CREATE TABLE pedidos_v14 (id TEXT PRIMARY KEY, dia TEXT NOT NULL, senha INTEGER NOT NULL, nome TEXT NOT NULL,
          obs TEXT NOT NULL DEFAULT '', tipo TEXT NOT NULL, itens TEXT NOT NULL, total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'novo',
          criado TEXT NOT NULL, atualizado TEXT NOT NULL, cliente TEXT NOT NULL DEFAULT 'yasmin', extra TEXT NOT NULL DEFAULT '{}', anon INTEGER NOT NULL DEFAULT 0)`),
        env.DB.prepare(`INSERT INTO pedidos_v14 (${lista}) SELECT ${lista} FROM pedidos`),
        env.DB.prepare("DROP TABLE pedidos"),
        env.DB.prepare("ALTER TABLE pedidos_v14 RENAME TO pedidos"),
        env.DB.prepare("CREATE INDEX IF NOT EXISTS pedidos_cliente_dia_idx ON pedidos (cliente, dia, status)"),
        env.DB.prepare("CREATE INDEX IF NOT EXISTS pedidos_anon_idx ON pedidos (anon, criado)"),
      ]);
    }
  }
  // v15: planos (Essencial, Profissional, Alta Performance). Lojas que já existiam ficam sem plano (NULL) até o painel escolher.
  const colsK15 = (await env.DB.prepare("PRAGMA table_info(clientes)").all()).results.map((c) => c.name);
  if (!colsK15.includes("nivel")) await env.DB.prepare("ALTER TABLE clientes ADD COLUMN nivel TEXT").run().catch(() => {});
  const colsG15 = (await env.DB.prepare("PRAGMA table_info(pagamentos)").all()).results.map((c) => c.name);
  if (!colsG15.includes("nivel")) await env.DB.prepare("ALTER TABLE pagamentos ADD COLUMN nivel TEXT").run().catch(() => {});
  // v16: comanda do garçom. equipe = garçons da loja (entram com PIN); contas = conta aberta de cada mesa até o fechamento.
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS equipe (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, nome TEXT NOT NULL, pin TEXT NOT NULL, sal TEXT NOT NULL,
      iter INTEGER NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, criado TEXT NOT NULL)`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS equipe_cliente_idx ON equipe (cliente)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS contas (id TEXT PRIMARY KEY, cliente TEXT NOT NULL, mesa TEXT NOT NULL, aberta TEXT NOT NULL, fechada TEXT,
      garcom TEXT NOT NULL DEFAULT '', subtotal REAL NOT NULL DEFAULT 0, servico REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0,
      pessoas INTEGER NOT NULL DEFAULT 1, pagamentos TEXT NOT NULL DEFAULT '[]', fechou TEXT NOT NULL DEFAULT '')`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS contas_cliente_idx ON contas (cliente, fechada, mesa)"),
  ]);
  // v17: erros seguidos de PIN do garçom por loja (bloqueio temporário contra adivinhação vinda de muitas redes)
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS tentativas (chave TEXT PRIMARY KEY, erros INTEGER NOT NULL DEFAULT 0, ate TEXT)").run();
  await env.DB.prepare("INSERT OR REPLACE INTO app (k, v) VALUES ('versao_banco', '17')").run();
  bancoOk = true;
}

// ---------- configurações da plataforma ----------
async function plataforma(env) {
  const r = await env.DB.prepare("SELECT v FROM app WHERE k = 'plataforma'").first();
  const salvo = r ? JSON.parse(r.v) : {};
  const niveis = {};
  for (const n of ORDEM_NIVEIS) niveis[n] = { ...PRECOS_PADRAO[n], ...((salvo.niveis && salvo.niveis[n]) || {}) };
  return { ...PADRAO_PLATAFORMA, ...salvo, niveis, empresa: { ...PADRAO_PLATAFORMA.empresa, ...(salvo.empresa || {}) } };
}

// ---------- senhas e sessões ----------
async function hashSenha(senha, sal, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]);
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sal), iterations: iter }, k, 256));
}
async function criarUsuario(env, cliente, email, senha) {
  const sal = aleatorio(12);
  const id = "u_" + aleatorio(9);
  await env.DB.prepare("INSERT INTO usuarios (id, cliente, email, hash, sal, iter, criado) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, cliente, email.trim().toLowerCase(), await hashSenha(senha, sal, ITER), sal, ITER, agoraISO()).run();
  return id;
}
async function trocarSenha(env, usuarioId, senha) {
  const sal = aleatorio(12);
  await env.DB.prepare("UPDATE usuarios SET hash = ?, sal = ?, iter = ? WHERE id = ?").bind(await hashSenha(senha, sal, ITER), sal, ITER, usuarioId).run();
}

let chaveCache = null;
async function chaveSessao(env) {
  // Com o segredo CHAVE_SEGURANCA, a chave que assina os logins não fica no banco (quem ler o banco não consegue forjar login)
  if (temChaveSeguranca(env)) return chaveSessaoSegredo(env);
  if (chaveCache) return chaveCache;
  let r = await env.DB.prepare("SELECT v FROM app WHERE k = 'chave_sessao'").first();
  if (!r) { await env.DB.prepare("INSERT OR IGNORE INTO app (k, v) VALUES ('chave_sessao', ?)").bind(aleatorio(32)).run(); r = await env.DB.prepare("SELECT v FROM app WHERE k = 'chave_sessao'").first(); }
  chaveCache = await crypto.subtle.importKey("raw", enc.encode(r.v), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return chaveCache;
}
async function assinar(env, texto) { return b64u(await crypto.subtle.sign("HMAC", await chaveSessao(env), enc.encode(texto))); }
// Todo token leva o tipo (t) e só vale onde esse tipo é esperado.
// Sessão, painel e descadastro antigos (sem tipo) continuam valendo até vencer; garçom e link de acesso sempre tiveram tipo.
const TIPO_LEGADO = new Set(["sessao", "painel", "mk"]);
async function criarToken(env, tipo, dados, dias = 30) {
  const corpo = b64uTexto(JSON.stringify({ ...dados, t: tipo, e: Date.now() + dias * DIA_MS }));
  return corpo + "." + (await assinar(env, corpo));
}
async function lerToken(env, valor, tipo) {
  if (!valor || !tipo) return null;
  const [corpo, sig] = valor.split(".");
  if (!corpo || !sig || !iguais(sig, await assinar(env, corpo))) return null;
  try {
    const d = JSON.parse(deB64u(corpo));
    if (!(d.e > Date.now())) return null;
    return d.t === tipo || (d.t === undefined && TIPO_LEGADO.has(tipo)) ? d : null;
  } catch { return null; }
}
const lerCookie = (req, nome) => { const m = new RegExp("(?:^|;\\s*)" + nome + "=([^;]+)").exec(req.headers.get("cookie") || ""); return m ? m[1] : null; };
const cookie = (nome, valor, maxAge) => `${nome}=${valor}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

// Sessão antiga da Yasmin (antes da plataforma): aceita para os aparelhos dela não pedirem login de novo
async function sessaoLegadaYasmin(req, env) {
  const v = lerCookie(req, "sessao");
  if (!v || !env.DONO_EMAIL || !env.DONO_SENHA || !/^\d+\.[\w-]+$/.test(v)) return false;
  const [corpo, sig] = v.split(".");
  if (!(+corpo > Date.now())) return false;
  const k = await crypto.subtle.importKey("raw", enc.encode("yasmin|" + env.DONO_EMAIL + "|" + env.DONO_SENHA), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return iguais(sig, b64u(await crypto.subtle.sign("HMAC", k, enc.encode(corpo))));
}
async function donoLogado(req, env, cliente) {
  const t = await lerToken(env, lerCookie(req, "sessao"), "sessao");
  if (t && t.c === cliente.id) {
    if (t.imp) return { imp: true };
    const u = await env.DB.prepare("SELECT hash FROM usuarios WHERE id = ? AND cliente = ?").bind(t.u, cliente.id).first();
    if (u && u.hash.slice(0, 10) === t.h) return { imp: false, usuario: t.u };
    return null;
  }
  if (cliente.id === "yasmin" && (await sessaoLegadaYasmin(req, env))) return { imp: false, legado: true };
  return null;
}
async function adminLogado(req, env) {
  const t = await lerToken(env, lerCookie(req, "painel"), "painel");
  if (!t) return false;
  if (t.a === 1) return !!(env.ADMIN_EMAIL && env.ADMIN_SENHA && t.h === (await assinar(env, "admin|" + env.ADMIN_EMAIL + "|" + env.ADMIN_SENHA)).slice(0, 10));
  if (t.a === 2) { const a = await env.DB.prepare("SELECT hash FROM admins WHERE id = ?").bind(t.u).first(); return !!(a && a.hash.slice(0, 10) === t.h) && { id: t.u }; }
  return false;
}

// Login de administrador (segredos da Cloudflare ou banco). Devolve o cookie do painel, ou null.
async function loginAdmin(env, email, senha) {
  if (env.ADMIN_EMAIL && env.ADMIN_SENHA && iguais(email, env.ADMIN_EMAIL.trim().toLowerCase()) && iguais(senha, env.ADMIN_SENHA)) {
    const h = (await assinar(env, "admin|" + env.ADMIN_EMAIL + "|" + env.ADMIN_SENHA)).slice(0, 10);
    return cookie("painel", await criarToken(env, "painel", { a: 1, h }, 7), 7 * 86400);
  }
  const a = await env.DB.prepare("SELECT id, hash, sal, iter FROM admins WHERE email = ?").bind(email).first().catch(() => null);
  if (a && iguais(await hashSenha(senha, a.sal, a.iter), a.hash)) return cookie("painel", await criarToken(env, "painel", { a: 2, u: a.id, h: a.hash.slice(0, 10) }, 7), 7 * 86400);
  return null;
}

// ---------- anti-robô (Turnstile) ----------
const turnstileLigado = (env) => !!(env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET);
function hostsPermitidos(env, host) {
  const lista = String(env.TURNSTILE_HOSTNAMES || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return lista.length ? lista : [host.toLowerCase()];
}
async function turnstileOk(env, token, ip, host, acao) {
  if (!turnstileLigado(env)) return true;
  if (!token || typeof token !== "string" || token.length > 2048) return false;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET); form.append("response", token); form.append("remoteip", ip); form.append("idempotency_key", crypto.randomUUID());
  try {
    const d = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form })).json();
    if (d.success !== true) { console.log("turnstile recusado", d["error-codes"]); return false; }
    if (d.action !== acao) { console.log("turnstile ação errada", d.action); return false; }
    if (!hostsPermitidos(env, host).includes(String(d.hostname || "").toLowerCase())) { console.log("turnstile endereço errado", d.hostname); return false; }
    return true;
  } catch (e) { console.log("turnstile falhou", String(e)); return false; }
}

// ---------- assinatura ----------
function situacao(k, plat) {
  if (k.status === "suspenso") return { codigo: "suspenso", bloqueado: true, dias: null };
  if (k.status === "cancelado") return { codigo: "cancelado", bloqueado: true, dias: null };
  const dias = difDias(diaHoje(), k.vence_em);
  // Cancelado pelo próprio dono: continua no ar até o fim do período pago, depois pausa
  if (k.cancelado_em) return dias >= 0 ? { codigo: k.status === "teste" ? "teste" : "ativo", bloqueado: false, dias, cancelamento: true } : { codigo: "cancelado", bloqueado: true, dias };
  if (dias >= 0) return { codigo: k.status === "teste" ? "teste" : "ativo", bloqueado: false, dias };
  if (dias >= -plat.carencia) return { codigo: "atrasado", bloqueado: false, dias };
  return { codigo: "vencido", bloqueado: true, dias };
}
async function usuarioDe(env, k, sess) {
  return sess && sess.usuario
    ? env.DB.prepare("SELECT id, email, hash, sal, iter, marketing FROM usuarios WHERE id = ?").bind(sess.usuario).first()
    : env.DB.prepare("SELECT id, email, hash, sal, iter, marketing FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1").bind(k.id).first();
}
// Política de reembolso: 7 dias de arrependimento (CDC art. 49) devolvem tudo; no anual, depois disso, devolve os meses inteiros que faltam
function calcReembolso(k, pagamentos) {
  const pg = (pagamentos || []).filter((x) => x.status === "confirmado" && x.confirmado).sort((a, b) => b.confirmado.localeCompare(a.confirmado))[0];
  if (!pg) return { pode: false, motivo: "Não há pagamento confirmado para reembolsar." };
  const hoje = diaHoje(), desde = difDias(pg.confirmado.slice(0, 10), hoje);
  const base = { pagamento: `${pg.plano} de ${brlTxt(pg.valor)} confirmado em ${pg.confirmado.slice(0, 10)}` };
  if (desde <= 7) return { ...base, pode: true, valor: Math.round(pg.valor * 100) / 100, regra: "Arrependimento em até 7 dias: devolução integral" };
  if (pg.plano !== "anual") return { ...base, pode: false, motivo: "No plano mensal, depois de 7 dias do pagamento, não há reembolso: a página continua no ar até o fim do mês pago. Não há cobrança automática no mês seguinte." };
  let meses = 0; while (meses < 12 && somaMeses(hoje, meses + 1) <= k.vence_em) meses++;
  if (!meses) return { ...base, pode: false, motivo: "Falta menos de um mês inteiro para o fim do plano anual, então não há meses a devolver." };
  return { ...base, pode: true, valor: Math.round((pg.valor / 12) * meses * 100) / 100, meses, regra: `Plano anual após 7 dias: devolução de ${meses} ${meses === 1 ? "mês inteiro" : "meses inteiros"} que faltam` };
}
// Preço do plano atual da loja (ou do plano "nivel" pedido)
const precosDe = (plat, k, nivel) => ({ mensal: precoPlano(plat, k, nivel, "mensal"), anual: precoPlano(plat, k, nivel, "anual") });
const valorPlano = (plat, plano, k, nivel) => precoPlano(plat, k, nivel, plano);
async function confirmarPagamento(env, pagId) {
  const pg = await env.DB.prepare("SELECT * FROM pagamentos WHERE id = ?").bind(pagId).first();
  if (!pg || pg.status === "confirmado") return null;
  const k = await env.DB.prepare("SELECT vence_em FROM clientes WHERE id = ?").bind(pg.cliente).first();
  if (!k) return null;
  const hoje = diaHoje();
  const base = k.vence_em > hoje ? k.vence_em : hoje;
  const ate = somaMeses(base, pg.plano === "anual" ? 12 : 1);
  await env.DB.batch([
    env.DB.prepare("UPDATE pagamentos SET status = 'confirmado', confirmado = ?, ate = ? WHERE id = ?").bind(agoraISO(), ate, pagId),
    env.DB.prepare("UPDATE clientes SET status = 'ativo', plano = ?, vence_em = ?, cancelado_em = NULL WHERE id = ?").bind(pg.plano, ate, pg.cliente),
    // Pagamento de um plano: a loja passa para ele (o valor especial antigo deixa de valer se o plano mudou)
    ...(nivelOk(pg.nivel) ? [env.DB.prepare("UPDATE clientes SET nivel = ?, preco_mensal = CASE WHEN nivel IS ? THEN preco_mensal ELSE NULL END, preco_anual = CASE WHEN nivel IS ? THEN preco_anual ELSE NULL END WHERE id = ?")
      .bind(pg.nivel, pg.nivel, pg.nivel, pg.cliente)] : []),
  ]);
  return ate;
}

// ---------- cardápio do dia (preços oficiais) ----------
// O catálogo pode ser sempre o mesmo, mudar por dia da semana ou por mês (dados.periodo).
// Sem escolha salva: comida muda por dia da semana; loja e serviços ficam sempre iguais (igual à tela).
function periodoDe(D) {
  return ["fixo", "semana", "mes"].includes(D.periodo) ? D.periodo : cfgPedidos(D).termo === "cardapio" ? "semana" : "fixo";
}
function cardapioDeHoje(D) {
  if (!D || !Array.isArray(D.produtos) || !D.dias) return null;
  const per = periodoDe(D), padrao = { aberto: true, itens: {} };
  const dia = per === "fixo" ? (D.fixo && typeof D.fixo === "object" ? D.fixo : padrao)
    : per === "mes" ? ((D.meses && D.meses[mesHoje()]) || padrao)
    : D.dias[diaSemanaHoje()] || { aberto: false, itens: {} };
  const mapa = new Map();
  if (per === "semana" ? !dia.aberto : dia.aberto === false) return mapa;
  const itens = (dia.itens && typeof dia.itens === "object") ? dia.itens : {};
  for (const p of D.produtos) {
    if (!p.disp || !(per === "fixo" || (p.id in itens) || (per === "mes" ? p.sempreMes : p.sempre))) continue;
    const pr = itens[p.id];
    mapa.set(p.id, { nome: String(p.nome).slice(0, 80), valor: Math.round(Number(pr != null && pr < p.preco ? pr : p.preco) * 100) / 100, op: p.opcoes });
  }
  return mapa;
}
const lerPedido = (p) => { let extra = {}; try { extra = JSON.parse(p.extra || "{}"); } catch {} return { ...p, itens: JSON.parse(p.itens || "[]"), extra }; };

// ---------- validações ----------
const slugOk = (s) => /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(s) && !s.includes("--") && !RESERVADOS.has(s);
const emailOk = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e);
const limpa = (t, max) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const slugDe = (t) => limpa(t, 60).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

async function clientePorSlug(env, slug) {
  return env.DB.prepare("SELECT id, slug, nome, modelo, status, plano, nivel, vence_em, preco_mensal, preco_anual, cancelado_em FROM clientes WHERE slug = ?").bind(slug).first();
}

// ---------- páginas HTML ----------
const escJSON = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const escHTML = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function pagina(env, req, caminho) {
  const r = await env.ASSETS.fetch(new Request(new URL(caminho, req.url)));
  return new Response(r.body, { status: r.status, headers: CAB_HTML });
}
async function paginaApp(env, req, { dados, cliente, modelo }) {
  const base = await pagina(env, req, "/s/app");
  const css = modelo.id === "lanchonete" ? "" : cssModelo(modelo);
  const fontes = `<link rel="stylesheet" href="/gf/css2?family=${modelo.fontes.gf}&display=swap">`;
  const vis = cssVisual(dados && dados.visual); // fontes e tamanhos escolhidos pelo dono
  const listaF = escJSON(FONTES.map((x) => [x.nome, x.cat, x.w]));
  return new HTMLRewriter()
    .on("html", { element(e) { if (modelo.id !== "lanchonete") e.setAttribute("data-theme", "light"); e.setAttribute("data-layout", modelo.layout); e.setAttribute("data-estilo", modelo.estilo || "padrao"); } })
    .on("title", { element(e) { e.setInnerContent(`${cliente.nome} · Cardápio`); } })
    .on('meta[name="apple-mobile-web-app-title"]', { element(e) { e.setAttribute("content", cliente.nome.slice(0, 20)); } })
    .on('link[rel="manifest"]', { element(e) { e.setAttribute("href", cliente.demo ? "/manifest.webmanifest" : `/${cliente.slug}/manifest.webmanifest`); } })
    .on("script#dados", { element(e) { if (dados && Object.keys(dados).length) e.setInnerContent(escJSON(dados), { html: true }); } })
    .on("head", { element(e) {
      e.append(`<script>window.CLIENTE=${escJSON(cliente)};window.FONTES=${listaF}</script>${css ? fontes + `<style id="modelo">${css}</style>` : ""}${vis.link}<style id="visual">${vis.css}</style>`, { html: true });
    } })
    .transform(base);
}
function paginaSimples(titulo, texto, status = 404) {
  return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHTML(titulo)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#f5f6f8;color:#1c2230;padding:24px}main{max-width:440px;text-align:center}h1{font-size:24px;margin:0 0 8px}a{color:#2952cc}</style>
<main><h1>${escHTML(titulo)}</h1><p>${texto}</p><p><a href="/">Ir para a página inicial</a></p></main></html>`, { status, headers: CAB_HTML });
}
function manifesto(nome, slug, yasmin) {
  return json({
    name: `${nome} · Cardápio`, short_name: nome.slice(0, 12), start_url: `/${slug}`, scope: `/${slug}`, display: "fullscreen",
    display_override: ["fullscreen", "standalone"], orientation: "any", background_color: yasmin ? "#5e0b17" : "#1f2a44", theme_color: yasmin ? "#5e0b17" : "#1f2a44", lang: "pt-BR",
    icons: yasmin
      ? [{ src: "/icone-192.png", sizes: "192x192", type: "image/png" }, { src: "/icone-512.png", sizes: "512x512", type: "image/png" }, { src: "/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }]
      : [{ src: "/s/icone-app-192.png", sizes: "192x192", type: "image/png" }, { src: "/s/icone-app-512.png", sizes: "512x512", type: "image/png" }],
  }, 200, { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" });
}

const ROBOTS = `# Robôs de treinamento de IA não podem coletar o conteúdo deste site nem os dados das lojas
${["GPTBot", "ChatGPT-User", "OAI-SearchBot", "CCBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai", "Claude-Web", "Google-Extended", "Applebot-Extended",
  "Bytespider", "PerplexityBot", "Perplexity-User", "meta-externalagent", "meta-externalfetcher", "FacebookBot", "Amazonbot", "cohere-ai", "cohere-training-data-crawler",
  "Diffbot", "ImagesiftBot", "Omgilibot", "Omgili", "Timpibot", "YouBot", "AI2Bot", "Ai2Bot-Dolma", "DuckAssistBot", "MistralAI-User", "PanguBot", "Kangaroo Bot", "Webzio-Extended"]
  .map((b) => `User-agent: ${b}`).join("\n")}
Disallow: /

User-agent: *
Disallow: /api/
Disallow: /painel
Allow: /
`;

// =====================================================================
export default {
  // Agendamento diário (wrangler.jsonc → triggers.crons): aplica os limites de retenção de dados
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(aplicarRetencao(env).then((r) => console.log("retencao", JSON.stringify(r))).catch((e) => console.error("retencao", e)));
    ctx.waitUntil(cifrarTokensAntigos(env).catch((e) => { tokensCifrados = false; console.error("seguranca: cifrar tokens", e); }));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    let p = url.pathname;
    const m = req.method;

    try {
      // Fotos (públicas)
      if (p.startsWith("/fotos/") && m === "GET") {
        await garantirBanco(env);
        const chaveFoto = decodeURIComponent(p.slice("/fotos/".length));
        const cache = { "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff", "x-robots-tag": "noai, noimageai" };
        const f = await env.DB.prepare("SELECT tipo, dados FROM fotos WHERE chave = ?").bind(chaveFoto).first();
        if (f) return new Response(new Uint8Array(f.dados), { headers: { "content-type": f.tipo, ...cache } });
        if (env.FOTOS) {
          const { value, metadata } = await env.FOTOS.getWithMetadata(chaveFoto, { type: "arrayBuffer" });
          if (value) return new Response(value, { headers: { "content-type": (metadata && metadata.tipo) || "image/jpeg", ...cache } });
        }
        return new Response("Foto não encontrada", { status: 404, headers: { "cache-control": "no-store" } });
      }

      // Fontes do Google servidas pela própria plataforma (o navegador do visitante não fala com o Google)
      if (p.startsWith("/gf/") && m === "GET") return await rotaFontes(req, env, ctx, url);
      if (p === "/robots.txt") return new Response(ROBOTS, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });

      // ---------------- páginas ----------------
      if (!p.startsWith("/api/")) {
        if (m !== "GET" && m !== "HEAD") return new Response("Método não permitido", { status: 405 });
        if (p === "/.well-known/security.txt") {
          await garantirBanco(env); const plat = await plataforma(env);
          if (!plat.empresa.email) return new Response("Não encontrado", { status: 404 });
          return new Response(`Contact: mailto:${plat.empresa.email}\nExpires: ${new Date(Date.now() + 300 * DIA_MS).toISOString()}\nPreferred-Languages: pt-BR, en\nPolicy: ${url.origin}/termos#seguranca\n`,
            { headers: { "content-type": "text/plain; charset=utf-8" } });
        }
        const leg = /^\/(privacidade|termos|reembolso|cookies|suboperadores|licencas|dados)\/?$/.exec(p);
        if (leg) { await garantirBanco(env); return new Response(paginaLegal(leg[1], await plataforma(env), url.origin, turnstileLigado(env) ? env.TURNSTILE_SITEKEY : null), { headers: CAB_HTML }); }
        if (p === "/descadastrar") {
          await garantirBanco(env);
          const t = await lerToken(env, url.searchParams.get("t"), "mk");
          if (!t || !t.mk) return paginaSimples("Link inválido", "Este link de descadastro não é válido. Entre na sua conta e desmarque as novidades em Assinatura e conta.", 400);
          const u = await env.DB.prepare("SELECT id, cliente, email FROM usuarios WHERE id = ?").bind(t.mk).first();
          if (u) { await env.DB.prepare("UPDATE usuarios SET marketing = 0 WHERE id = ?").bind(u.id).run(); await registrar(env, req, { cliente: u.cliente, usuario: u.id, email: u.email, tipo: "marketing", valor: "nao", versao: "descadastro" }); }
          return paginaSimples("Pronto, descadastrado", "Você não vai mais receber novidades e ofertas da plataforma. Avisos sobre a sua conta (cobrança e segurança) continuam.", 200);
        }
        if (p === "/" || p === "/index.html") return pagina(env, req, "/s/home");
        if (p === "/painel" || p === "/painel/") return pagina(env, req, "/s/painel");
        if (p === "/entrar" || p === "/entrar/") return pagina(env, req, "/s/home");
        await garantirBanco(env);
        if (p === "/manifest.webmanifest") return manifesto("Yasmim Lanches", "yasmin", true);
        const demo = /^\/demo\/([a-z0-9-]+)\/?$/.exec(p);
        if (demo) {
          const mod = MODELOS.find((x) => x.id === demo[1]);
          if (!mod) return paginaSimples("Modelo não encontrado", "Esse modelo de cardápio não existe.");
          if (!mod.destaque && !(await lerToken(env, lerCookie(req, "sessao"), "sessao")) && !(await adminLogado(req, env)))
            return paginaSimples("Modelo exclusivo para clientes", 'Entre na sua conta para ver este modelo funcionando. Ainda não tem conta? <a href="/#cadastro">Teste grátis</a> e veja todos os modelos. Já é cliente? <a href="/#entrar">Entrar</a>.', 403);
          return paginaApp(env, req, { modelo: mod, dados: cardapioInicial(mod, "Seu Negócio"),
            cliente: { demo: true, slug: "demo/" + mod.id, nome: "Demonstração · " + mod.nome, area: "Área do dono", modelo: mod.id, situacao: { codigo: "ativo", bloqueado: false } } });
        }
        const mm = /^\/([a-z0-9-]+)(\/manifest\.webmanifest|\/)?$/.exec(p);
        if (mm) {
          const k = await clientePorSlug(env, mm[1]);
          if (!k) return paginaSimples("Cardápio não encontrado", "Confira o endereço. Se você é o dono, fale com o suporte.");
          if (mm[2] === "/manifest.webmanifest") return manifesto(k.nome, k.slug, k.id === "yasmin");
          if (mm[2] === "/") return Response.redirect(new URL("/" + k.slug + url.search, req.url).toString(), 301);
          const plat = await plataforma(env);
          const c = await env.DB.prepare("SELECT dados, ver, ped_ver FROM cardapios WHERE cliente = ?").bind(k.id).first();
          const sit = situacao(k, plat);
          return paginaApp(env, req, { modelo: modeloPorId(k.modelo), dados: c ? JSON.parse(c.dados) : {},
            cliente: { slug: k.slug, nome: k.nome, area: k.id === "yasmin" ? "Área Yasmin" : "Área do dono", modelo: k.modelo, situacao: { codigo: sit.codigo, bloqueado: sit.bloqueado },
              mp: await pagLoja(env, k), nivel: k.nivel || null, recursos: recursosDe(k),
              turnstile: turnstileLigado(env) ? env.TURNSTILE_SITEKEY : null, cfg: c ? c.ver : 0, ped: c ? c.ped_ver : 0, plataforma: plat.nome } });
        }
        return env.ASSETS.fetch(req);
      }

      // ---------------- API ----------------
      // Aviso do Mercado Pago (vem do servidor deles, sem o cabeçalho das nossas telas)
      if (p.startsWith("/api/mp/aviso/")) { await garantirBanco(env); return await avisoMP(req, env, url, p, ctx); }
      if (p.startsWith("/api/pb/aviso/")) { await garantirBanco(env); return await avisoPB(req, env, p, ctx); }
      if (m !== "GET" && req.headers.get("x-yasmin") !== "1") return erro("Requisição inválida", 403);
      await garantirBanco(env);
      if (!tokensCifrados && temChaveSeguranca(env)) ctx.waitUntil(cifrarTokensAntigos(env).catch((e) => { tokensCifrados = false; console.error("seguranca: cifrar tokens", e); }));

      // Telas antigas da Yasmin ainda abertas (antes da plataforma) usam /api/... sem o nome: trata como Yasmin
      if (/^\/api\/(estado|cardapio|prontos|pedidos|sessao|login|logout|limpar|fotos)(\/|$)/.test(p)) p = "/api/t/yasmin" + p.slice(4);

      if (p.startsWith("/api/t/")) return await apiCliente(req, env, url, p, m, ctx);
      if (p.startsWith("/api/painel/")) return await apiPainel(req, env, url, p, m);
      return await apiPublica(req, env, url, p, m);
    } catch (e) {
      console.error(e);
      return p.startsWith("/api/") ? erro("Erro no servidor. Tente de novo.", 500) : paginaSimples("Algo deu errado", "Tente de novo em instantes.", 500);
    }
  },
};

// ---------------- API pública da plataforma (página de vendas e cadastro) ----------------
async function apiPublica(req, env, url, p, m) {
  if (p === "/api/plataforma" && m === "GET") {
    const plat = await plataforma(env);
    return json({ nome: plat.nome, preco_mensal: plat.preco_mensal, preco_anual: plat.preco_anual, planos: tabelaPrecos(plat, null), teste_dias: plat.teste_dias, carencia: plat.carencia, whatsapp: plat.whatsapp,
      empresa: plat.empresa, versoes: { termos: VERSAO_TERMOS, privacidade: VERSAO_PRIVACIDADE },
      turnstile: turnstileLigado(env) ? env.TURNSTILE_SITEKEY : null, modelos: listaModelos(true), total_modelos: MODELOS.length });
  }
  if (p === "/api/endereco" && m === "GET") {
    const s = slugDe(url.searchParams.get("s") || "");
    if (RESERVADOS.has(s)) return json({ slug: s, livre: false, motivo: "Esse endereço é reservado. Escolha outro." });
    if (!slugOk(s)) return json({ slug: s, livre: false, motivo: "Use de 3 a 30 letras, números ou hífen." });
    const k = await env.DB.prepare("SELECT 1 FROM clientes WHERE slug = ?").bind(s).first();
    return json({ slug: s, livre: !k, motivo: k ? "Esse endereço já está em uso." : "" });
  }
  if (p === "/api/entrar" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "login:" + ipDe(req))) return erro("Muitas tentativas. Espere um minuto e tente de novo.", 429);
    const b = (await corpoJson(req)) || {};
    const email = limpa(b.email, 190).toLowerCase(), senha = String(b.senha || "");
    const u = await env.DB.prepare("SELECT u.id, u.hash, u.sal, u.iter, k.id AS cid, k.slug FROM usuarios u JOIN clientes k ON k.id = u.cliente WHERE u.email = ?").bind(email).first();
    if (!u || !iguais(await hashSenha(senha, u.sal, u.iter), u.hash)) {
      const ck = await loginAdmin(env, email, senha); // administrador da plataforma: vai para o painel
      if (ck) { await acesso(env, req, "admin", "login_painel"); return json({ ok: true, painel: true }, 200, { "set-cookie": ck }); }
      await new Promise((r) => setTimeout(r, 700)); return erro("E-mail ou senha incorretos.", 401);
    }
    await acesso(env, req, "dono", "login", u.cid, u.id);
    return json({ ok: true, slug: u.slug }, 200, { "set-cookie": cookie("sessao", await criarToken(env, "sessao", { c: u.cid, u: u.id, h: u.hash.slice(0, 10) }), 30 * 86400) });
  }
  if (p === "/api/cadastro" && m === "POST") {
    const ip = ipDe(req);
    if (await excedeu(env.LIMITE_LOGIN, "cadastro:" + ip)) return erro("Muitas tentativas. Espere um minuto.", 429);
    const b = (await corpoJson(req)) || {};
    const nome = limpa(b.negocio, 60), slug = slugDe(b.slug || b.negocio), email = limpa(b.email, 190).toLowerCase(), senha = String(b.senha || "");
    if (nome.length < 2) return erro("Digite o nome do negócio.");
    if (!slugOk(slug)) return erro("Endereço inválido. Use de 3 a 30 letras, números ou hífen.");
    if (!emailOk(email)) return erro("E-mail inválido.");
    if (senha.length < 8) return erro("A senha precisa ter pelo menos 8 caracteres.");
    if (b.aceite !== true) return erro("Para criar a conta, leia e aceite os Termos de Uso e a Política de Privacidade.");
    if (!(await turnstileOk(env, b.turnstile, ip, url.hostname, "cadastro"))) return erro("Não conseguimos confirmar que é uma pessoa. Tente de novo.", 403);
    const mod = modeloPorId(b.modelo);
    const plat = await plataforma(env);
    const r = await novoCliente(env, { nome, slug, email, senha, modelo: mod.id, telefone: limpa(b.telefone, 30), status: "teste", nivel: b.nivel,
      vence_em: somaDias(diaHoje(), plat.teste_dias), origem: "site" });
    if (r.erro) return erro(r.erro, 409);
    const mk = b.marketing === true;
    await env.DB.prepare("UPDATE usuarios SET marketing = ? WHERE id = ?").bind(mk ? 1 : 0, r.usuario).run();
    for (const [tipo, versao, valor] of [["termos", VERSAO_TERMOS, "aceito"], ["privacidade", VERSAO_PRIVACIDADE, "ciente"], ["marketing", "cadastro", mk ? "sim" : "nao"]])
      await registrar(env, req, { cliente: r.id, usuario: r.usuario, email, tipo, versao, valor });
    await acesso(env, req, "dono", "cadastro", r.id, r.usuario);
    const tk = await criarToken(env, "sessao", { c: r.id, u: r.usuario, h: r.h });
    return json({ ok: true, slug }, 200, { "set-cookie": cookie("sessao", tk, 30 * 86400) });
  }
  // Pedido de titular de dados (LGPD art. 18) ou aviso de conteúdo (direitos autorais, conteúdo ilegal), sem precisar de conta
  if (p === "/api/solicitacao" && m === "POST") {
    const ip = ipDe(req);
    if (await excedeu(env.LIMITE_LOGIN, "solic:" + ip)) return erro("Muitas tentativas. Espere um minuto.", 429);
    const b = (await corpoJson(req)) || {};
    const tipos = ["acesso", "correcao", "exclusao", "portabilidade", "informacao", "revogacao", "oposicao", "conteudo", "outro"];
    if (!tipos.includes(b.tipo)) return erro("Escolha o tipo de pedido.");
    const nome = limpa(b.nome, 80), contato = limpa(b.contato, 120), loja = slugDe(b.loja || ""), detalhe = String(b.detalhe || "").trim().slice(0, 2000);
    if (nome.length < 2) return erro("Digite o seu nome.");
    if (!emailOk(contato.toLowerCase()) && soDig(contato).length < 10) return erro("Informe um e-mail ou WhatsApp para a resposta.");
    if (b.tipo === "conteudo" && detalhe.length < 20) return erro("Descreva o conteúdo e o endereço da página (mínimo 20 letras).");
    if (!(await turnstileOk(env, b.turnstile, ip, url.hostname, "solicitacao"))) return erro("Não conseguimos confirmar que é uma pessoa. Tente de novo.", 403);
    const k = loja ? await env.DB.prepare("SELECT id FROM clientes WHERE slug = ?").bind(loja).first() : null;
    const id = await novaSolicitacao(env, { tipo: b.tipo, origem: "titular", cliente: k ? k.id : null, nome, contato, loja, detalhe, prazo: 15 });
    return json({ ok: true, protocolo: id });
  }
  return erro("Não encontrado", 404);
}

async function novoCliente(env, { nome, slug, email, senha, modelo, telefone = "", status, vence_em, plano = "mensal", origem, nivel = "essencial" }) {
  if (await env.DB.prepare("SELECT 1 FROM clientes WHERE slug = ?").bind(slug).first()) return { erro: "Esse endereço já está em uso. Escolha outro." };
  if (await env.DB.prepare("SELECT 1 FROM usuarios WHERE email = ?").bind(email).first()) return { erro: "Já existe uma conta com esse e-mail." };
  const id = "c_" + aleatorio(8);
  const mod = modeloPorId(modelo);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO clientes (id, slug, nome, modelo, status, plano, nivel, vence_em, email, telefone, origem, criado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, slug, nome, mod.id, status, plano, nivelOk(nivel) ? nivel : "essencial", vence_em, email, telefone, origem, agoraISO()),
    env.DB.prepare("INSERT INTO cardapios (cliente, dados, atualizado, ver, ped_ver) VALUES (?, ?, ?, 1, 0)").bind(id, JSON.stringify(cardapioInicial(mod, nome)), agoraISO()),
  ]);
  const usuario = await criarUsuario(env, id, email, senha);
  const u = await env.DB.prepare("SELECT hash FROM usuarios WHERE id = ?").bind(usuario).first();
  return { id, usuario, h: u.hash.slice(0, 10) };
}

// ---------------- WhatsApp: aviso de pedido novo para a loja ----------------
// Provedores: callmebot (grátis), evolution (grátis com servidor próprio), zapi (pago) e webhook (n8n, Make etc.)
const PROVEDORES_WA = ["mar7ins", "callmebot", "evolution", "zapi", "webhook"];
// WhatsApp oficial da plataforma (Meta Cloud API): um número da Mar7ins avisa todas as lojas por um modelo de mensagem aprovado.
const GRAPH = "https://graph.facebook.com/v23.0";
async function metaCfg(env) {
  const r = await env.DB.prepare("SELECT v FROM app WHERE k = 'whatsapp_meta'").first();
  let c = {}; try { c = r ? JSON.parse(r.v) : {}; } catch {}
  return { ativo: false, phone_id: "", token: "", modelo: "novo_pedido", idioma: "pt_BR", ...c };
}
const metaPronto = (c) => !!(c.ativo && c.phone_id && c.token && c.modelo);
const paramMeta = (t) => String(t ?? "").replace(/[\n\t\r]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 900) || "-";
function explicaMeta(j, status) {
  const e = (j && j.error) || {}; const cod = e.code;
  const R = (codigo, msg) => ({ codigo, msg });
  if (cod === 190 || status === 401) return R("token", "token da Meta inválido ou vencido");
  if (cod === 132001) return R("modelo", "o modelo de mensagem não existe ou ainda não foi aprovado com esse nome e idioma");
  if (cod === 132000) return R("modelo_campos", "o modelo aprovado tem um número de campos diferente de 7");
  if (cod === 131030) return R("lista_teste", "número fora da lista de teste da Meta");
  if (cod === 131026) return R("numero_invalido", "esse número não tem WhatsApp ou não pode receber a mensagem");
  if (cod === 131042) return R("pagamento", "problema com o pagamento na Meta");
  if ([130429, 131048, 131056, 131047, 131051, 368].includes(cod)) return R("limite", "o WhatsApp segurou a mensagem por limite de envio ou qualidade do número");
  if (cod === 133010) return R("nao_registrado", "o número da Mar7ins ainda não foi registrado na Meta");
  if (cod === 100 && /phone|object/i.test(e.message || "")) return R("phone_id", "ID do número (Phone number ID) incorreto");
  return R("outro", (e.error_data && e.error_data.details) || e.message || `erro ${status}`);
}
async function enviarMeta(mc, para, params) {
  const r = await fetch(`${GRAPH}/${encodeURIComponent(mc.phone_id)}/messages`, { method: "POST", signal: AbortSignal.timeout(10000),
    headers: { "content-type": "application/json", authorization: "Bearer " + mc.token },
    body: JSON.stringify({ messaging_product: "whatsapp", to: para, type: "template",
      template: { name: mc.modelo, language: { code: mc.idioma || "pt_BR" }, components: [{ type: "body", parameters: params.map((t) => ({ type: "text", text: paramMeta(t) })) }] } }) });
  const j = await r.json().catch(() => null);
  const x = r.ok ? null : explicaMeta(j, r.status);
  return { ok: r.ok && !!(j && j.messages), erro: x && x.msg, codigo: x && x.codigo };
}
const paramsPedido = (k, ped) => [k ? k.nome : "", String(ped.senha).padStart(3, "0"), ped.nome, [ped.tipo, ...linhasCliente(ped)].join(" · "),
  ped.itens.length ? ped.itens.map((i) => `${i.q}x ${i.nome}`).join("; ") : "-", brlTxt(ped.total), ped.obs || "-"];
const soDig = (t) => String(t ?? "").replace(/\D/g, "");
function foneWA(t) { let d = soDig(t); if (d.length === 10 || d.length === 11) d = "55" + d; return d.length >= 12 && d.length <= 15 ? d : ""; }
const mascara = (t) => (t ? "••••" + String(t).slice(-4) : "");
const brlTxt = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
function urlExternaOk(u) {
  try { const x = new URL(u); return x.protocol === "https:" && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(x.hostname) && !x.hostname.endsWith(".local"); }
  catch { return false; }
}
async function lerWA(env, cid) {
  const r = await env.DB.prepare("SELECT whatsapp, ultimo FROM integracoes WHERE cliente = ?").bind(cid).first();
  let cfg = {}, ultimo = {};
  try { cfg = r ? JSON.parse(r.whatsapp || "{}") : {}; } catch {}
  try { ultimo = r ? JSON.parse(r.ultimo || "{}") : {}; } catch {}
  return { cfg, ultimo };
}
async function gravarUltimoWA(env, cid, r) {
  const quando = agoraISO(), msg = String(r.msg || "").slice(0, 300);
  const ops = [env.DB.prepare("INSERT INTO wa_log (cliente, quando, ok, provedor, teste, senha, msg, codigo, pedido) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(cid, quando, r.ok ? 1 : 0, r.provedor || "", r.teste ? 1 : 0, r.senha || null, msg, r.ok ? "" : r.codigo || "outro", r.pedido || null)];
  if (cid !== "_plataforma") ops.push(env.DB.prepare("INSERT INTO integracoes (cliente, ultimo) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET ultimo = excluded.ultimo")
    .bind(cid, JSON.stringify({ quando, ok: !!r.ok, msg: msg.slice(0, 200), teste: !!r.teste, senha: r.senha || null })));
  if (Math.random() < 0.02) ops.push(env.DB.prepare("DELETE FROM wa_log WHERE quando < ?").bind(new Date(Date.now() - 90 * DIA_MS).toISOString()));
  await env.DB.batch(ops);
}
// O que volta para a tela: nunca as chaves inteiras
function waPublico(c, ultimo, oficial) {
  return { oficial: !!oficial, ativo: !!c.ativo, provedor: c.provedor || "mar7ins",
    destinos: (c.destinos || []).map((d) => ({ n: d.n, k: mascara(d.k) })),
    zapi_instancia: c.zapi_instancia || "", zapi_token: mascara(c.zapi_token), zapi_client_token: mascara(c.zapi_client_token),
    evo_url: c.evo_url || "", evo_instancia: c.evo_instancia || "", evo_chave: mascara(c.evo_chave),
    webhook_url: c.webhook_url || "", ultimo: ultimo || {} };
}
// Junta o que veio da tela com o que já estava salvo (campo de chave vazio ou mascarado = mantém a chave antiga)
function montarWA(b, antigo) {
  const manter = (novo, velho) => { const t = limpa(novo, 300); return !t || t.startsWith("••••") ? (velho || "") : t; };
  const provedor = PROVEDORES_WA.includes(b.provedor) ? b.provedor : "mar7ins";
  const destinos = [];
  for (const d of (Array.isArray(b.destinos) ? b.destinos : []).slice(0, 3)) {
    const n = foneWA(d && d.n);
    if (!n) { if (soDig(d && d.n)) return { erro: "Número de WhatsApp inválido. Use DDD + número, ex.: 61 99999-9999." }; continue; }
    const velho = (antigo.destinos || []).find((x) => x.n === n);
    destinos.push({ n, k: manter(d.k, velho && velho.k).replace(/\s/g, "") });
  }
  const c = { ativo: !!b.ativo, provedor, destinos,
    zapi_instancia: limpa(b.zapi_instancia, 120).replace(/\s/g, ""), zapi_token: manter(b.zapi_token, antigo.zapi_token), zapi_client_token: manter(b.zapi_client_token, antigo.zapi_client_token),
    evo_url: limpa(b.evo_url, 200).replace(/\/+$/, ""), evo_instancia: limpa(b.evo_instancia, 120), evo_chave: manter(b.evo_chave, antigo.evo_chave),
    webhook_url: limpa(b.webhook_url, 300) };
  c.desde = c.ativo ? (antigo.ativo && antigo.desde && antigo.provedor === provedor ? antigo.desde : agoraISO()) : null;
  c.criado = antigo.criado || agoraISO();
  if (!c.ativo) return { cfg: c };
  if (provedor !== "webhook" && !destinos.length) return { erro: "Coloque pelo menos um número de WhatsApp que vai receber os pedidos." };
  if (provedor === "callmebot" && destinos.some((d) => !/^\d{4,12}$/.test(d.k))) return { erro: "Coloque a chave (apikey) do CallMeBot de cada número. Ela tem só números." };
  if (provedor === "zapi" && (!c.zapi_instancia || !c.zapi_token)) return { erro: "Preencha o ID da instância e o token da Z-API." };
  if (provedor === "evolution" && (!urlExternaOk(c.evo_url) || !c.evo_instancia || !c.evo_chave)) return { erro: "Preencha o endereço (https://...), a instância e a chave da Evolution API." };
  if (provedor === "webhook" && !urlExternaOk(c.webhook_url)) return { erro: "O endereço do webhook precisa começar com https://" };
  return { cfg: c };
}
function textoPedido(k, ped) {
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(ped.criado));
  const linhas = [`🛎️ *Pedido novo · senha ${String(ped.senha).padStart(3, "0")}*`, `*${k.nome}* · ${hora}`, "",
    `👤 ${ped.nome}`, `🧾 ${ped.tipo}`, ...linhasCliente(ped), "",
    ...ped.itens.map((i) => `${i.q}x ${i.nome} — ${brlTxt(i.valor * i.q)}`), "",
    ...(ped.extra && ped.extra.taxa ? [`Entrega: ${brlTxt(ped.extra.taxa)}`] : []),
    `*Total: ${brlTxt(ped.total)}*`];
  if (ped.obs) linhas.push("", `📝 ${ped.obs}`);
  return linhas.join("\n");
}
async function chamar(url, op) {
  const r = await fetch(url, { ...op, signal: AbortSignal.timeout(10000) });
  const t = (await r.text().catch(() => "")).slice(0, 400);
  return { ok: r.ok, status: r.status, t };
}
// Manda para todos os números configurados. Devolve { ok, msg }.
async function enviarWA(env, c, texto, ped, k) {
  const res = [];
  try {
    if (c.provedor === "mar7ins") {
      const mc = await metaCfg(env);
      if (!metaPronto(mc)) return { ok: false, codigo: "ativacao", msg: "O WhatsApp oficial da plataforma ainda está em ativação. Os avisos começam assim que ele for ligado." };
      for (const d of c.destinos || []) { const r = await enviarMeta(mc, d.n, paramsPedido(k, ped)); res.push({ n: d.n, ok: r.ok, erro: r.erro, codigo: r.codigo }); }
    }
    if (c.provedor === "webhook") {
      const r = await chamar(c.webhook_url, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ evento: ped.teste ? "teste" : "pedido.novo", negocio: k && k.nome, endereco: k && k.slug, texto, numeros: (c.destinos || []).map((d) => d.n), pedido: ped }) });
      return { ok: r.ok, codigo: r.ok ? "" : "webhook", msg: r.ok ? "Enviado ao webhook." : `O webhook respondeu ${r.status}.` };
    }
    for (const d of c.destinos || []) {
      let r;
      if (c.provedor === "callmebot") {
        r = await chamar(`https://api.callmebot.com/whatsapp.php?phone=${d.n}&apikey=${encodeURIComponent(d.k)}&text=${encodeURIComponent(texto)}`, { method: "GET" });
        const t = r.t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        r.ok = r.ok && !/invalid|error|not\s+(allowed|registered|activated)|wrong/i.test(t);
        if (!r.ok) { r.codigo = "callmebot"; r.erro = /apikey/i.test(t) ? "chave (apikey) incorreta ou número não ativado no CallMeBot" : t.slice(0, 120) || `erro ${r.status}`; }
      } else if (c.provedor === "zapi") {
        const h = { "content-type": "application/json" }; if (c.zapi_client_token) h["Client-Token"] = c.zapi_client_token;
        r = await chamar(`https://api.z-api.io/instances/${encodeURIComponent(c.zapi_instancia)}/token/${encodeURIComponent(c.zapi_token)}/send-text`,
          { method: "POST", headers: h, body: JSON.stringify({ phone: d.n, message: texto }) });
        if (!r.ok) { r.codigo = "zapi"; r.erro = (/"(error|message)"\s*:\s*"([^"]+)/.exec(r.t) || [])[2] || `erro ${r.status}`; }
      } else if (c.provedor === "evolution") {
        const u = `${c.evo_url}/message/sendText/${encodeURIComponent(c.evo_instancia)}`, h = { "content-type": "application/json", apikey: c.evo_chave };
        r = await chamar(u, { method: "POST", headers: h, body: JSON.stringify({ number: d.n, text: texto }) });            // Evolution v2
        if (!r.ok && r.status === 400) r = await chamar(u, { method: "POST", headers: h, body: JSON.stringify({ number: d.n, textMessage: { text: texto } }) }); // v1
        if (!r.ok) { r.codigo = "evolution"; r.erro = r.status === 401 ? "chave (apikey) recusada" : r.status === 404 ? "instância não encontrada" : `erro ${r.status}`; }
      }
      res.push({ n: d.n, ok: !!(r && r.ok), erro: r && r.erro, codigo: r && r.codigo });
    }
  } catch (e) {
    return { ok: false, codigo: "rede", msg: e && e.name === "TimeoutError" ? "O serviço de WhatsApp demorou demais para responder." : "Não foi possível falar com o serviço de WhatsApp." };
  }
  if (!res.length) return { ok: false, codigo: "sem_numero", msg: "Nenhum número configurado." };
  const falhas = res.filter((x) => !x.ok);
  return { ok: !falhas.length, codigo: falhas.length ? falhas[0].codigo || "outro" : "",
    msg: falhas.length ? falhas.map((x) => `${x.n}: ${x.erro || "falhou"}`).join(" · ") : `Enviado para ${res.length} número(s).` };
}
// De quem é a correção: "loja" (número ou serviço que ela escolheu) ou "plataforma" (bot M7W)
const ladoErro = (provedor, codigo) => (provedor !== "mar7ins" || ["numero_invalido", "sem_numero"].includes(codigo) ? "loja" : "plataforma");
// O que a tela da loja recebe, com o problema que ela mesma precisa corrigir (último envio falhou por algo do lado dela)
async function respostaWA(env, k) {
  const w = await lerWA(env, k.id);
  const pub = waPublico(w.cfg, w.ultimo, metaPronto(await metaCfg(env)));
  const ult = await env.DB.prepare("SELECT quando, ok, provedor, codigo, msg, resolvido FROM wa_log WHERE cliente = ? ORDER BY id DESC LIMIT 1").bind(k.id).first();
  pub.problema = ult && !ult.ok && !ult.resolvido && w.cfg.ativo && ladoErro(ult.provedor, ult.codigo) === "loja" ? { quando: ult.quando, codigo: ult.codigo, provedor: ult.provedor, msg: ult.msg } : null;
  return pub;
}
async function avisarPedido(env, k, ped) {
  if (!temRecurso(k, "whatsapp")) return;
  const { cfg } = await lerWA(env, k.id);
  if (!cfg.ativo) return;
  if (cfg.provedor === "mar7ins" && !metaPronto(await metaCfg(env))) return; // bot M7W ainda em ativação: não é erro
  const r = await enviarWA(env, cfg, textoPedido(k, ped), ped, k);
  await gravarUltimoWA(env, k.id, { ...r, senha: ped.senha, pedido: ped.id || null, provedor: cfg.provedor });
}

// ---------------- Sistema de caixa (PDV): a loja cola um link e cada pedido é enviado para lá ----------------
// Vai do servidor (não do navegador): chega mesmo que o totem desligue e não esbarra em bloqueio de CORS.
// Formato aberto (JSON). Com "chave de segurança", vai no cabeçalho Authorization e numa assinatura HMAC do corpo.
const STATUS_TXT = { novo: "Novo", preparo: "Em preparo", pronto: "Pronto", entregue: "Entregue", cancelado: "Cancelado" };
async function lerCaixa(env, cid) {
  const r = await env.DB.prepare("SELECT caixa FROM integracoes WHERE cliente = ?").bind(cid).first().catch(() => null);
  try { return r ? JSON.parse(r.caixa || "{}") : {}; } catch { return {}; }
}
function montarCaixa(b, antigo) {
  const chave = limpa(b.chave, 200);
  const c = { ativo: !!b.ativo, url: limpa(b.url, 500), status: !!b.status,
    chave: !chave || chave.startsWith("••••") ? (antigo.chave || "") : chave.replace(/\s/g, "") };
  c.desde = c.ativo ? (antigo.ativo && antigo.desde && antigo.url === c.url ? antigo.desde : agoraISO()) : null;
  if (c.url && !urlExternaOk(c.url)) return { erro: "O link do sistema de caixa precisa começar com https:// (endereço público, não da rede local)." };
  if (c.ativo && !c.url) return { erro: "Cole o link do sistema de caixa para ligar o envio." };
  return { cfg: c };
}
async function respostaCaixa(env, k) {
  const c = await lerCaixa(env, k.id);
  const { results } = await env.DB.prepare("SELECT id, quando, ok, evento, teste, senha, pedido, http, msg FROM caixa_log WHERE cliente = ? ORDER BY id DESC LIMIT 10").bind(k.id).all();
  return { ativo: !!c.ativo, url: c.url || "", chave: mascara(c.chave), status: !!c.status, desde: c.desde || null, envios: results };
}
// O corpo enviado ao caixa: nomes estáveis, valores em reais (número) e em centavos (inteiro), datas ISO.
function corpoCaixa(k, ped, evento) {
  const x = ped.extra || {}, cent = (n) => Math.round(Number(n || 0) * 100);
  const itens = (ped.itens || []).map((i) => ({ id: i.id || null, nome: i.nome, quantidade: i.q, preco_unitario: i.valor, preco_unitario_centavos: cent(i.valor),
    total: Math.round(i.valor * i.q * 100) / 100, total_centavos: cent(i.valor * i.q), opcoes: i.op || null }));
  const subtotal = x.subtotal != null ? x.subtotal : Math.round(itens.reduce((a, i) => a + i.total, 0) * 100) / 100;
  return {
    evento, enviado_em: agoraISO(),
    loja: { nome: k.nome, endereco: k.slug },
    pedido: {
      id: ped.id || null, senha: ped.senha, senha_texto: String(ped.senha).padStart(3, "0"), dia: ped.dia || diaHoje(), criado: ped.criado,
      status: ped.status || "novo", status_texto: STATUS_TXT[ped.status || "novo"] || ped.status,
      forma: x.codigo || null, forma_texto: ped.tipo,
      cliente: { nome: ped.nome, telefone: x.tel || null },
      mesa: x.mesa ? { nome: x.mesaNome || "Mesa", numero: x.mesa } : null,
      entrega: x.end ? { rua: x.end.rua, bairro: x.end.bairro, complemento: x.end.comp || "" } : null,
      pagamento: x.pag ? { forma: x.pag, forma_texto: nomePag(x.pag), troco_para: x.troco || null,
        pago_online: !!(x.pg && x.pg.st === "pago"), provedor: x.pg ? (x.pg.prov === "pb" ? "pagbank" : "mercadopago") : null,
        pagamento_id: (x.pg && x.pg.st === "pago" && x.pg.mp) || null, mercadopago_id: (x.pg && x.pg.st === "pago" && x.pg.prov !== "pb" && x.pg.mp) || null } : null,
      observacao: ped.obs || "",
      itens,
      subtotal, subtotal_centavos: cent(subtotal), taxa_entrega: x.taxa || 0, taxa_entrega_centavos: cent(x.taxa),
      total: ped.total, total_centavos: cent(ped.total),
    },
    teste: !!ped.teste,
  };
}
async function hmacHex(chave, texto) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// Envia uma vez e, se der erro de rede ou 5xx, tenta de novo depois de 3 s. Grava o resultado.
async function enviarCaixa(env, k, c, ped, evento) {
  const corpo = JSON.stringify(corpoCaixa(k, ped, evento));
  const h = { "content-type": "application/json; charset=utf-8", "user-agent": "Mar7ins-Cardapio/1.0", "x-evento": evento, "x-pedido-id": String(ped.id || "") };
  if (c.chave) { h.authorization = "Bearer " + c.chave; h["x-assinatura"] = "sha256=" + (await hmacHex(c.chave, corpo)); }
  let r = null, msg = "";
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      r = await chamar(c.url, { method: "POST", headers: h, body: corpo });
      if (r.ok || r.status < 500) break;
    } catch (e) { r = { ok: false, status: 0, t: e && e.name === "TimeoutError" ? "demorou mais de 10 s" : "sem resposta" }; }
    if (tentativa === 0) await new Promise((ok) => setTimeout(ok, 3000));
  }
  // Se o caixa respondeu em JSON com uma mensagem (erro, mensagem ou message), mostra ela para o dono
  let dito = ""; try { const j = JSON.parse(r.t || ""); dito = String((j && (j.erro || j.mensagem || j.message || j.error)) || "").slice(0, 200); } catch {}
  if (r.ok) msg = dito ? `Recebido pelo caixa: ${dito}` : `Recebido pelo caixa (${r.status}).`;
  else if (!r.status) msg = `O sistema de caixa não respondeu (${r.t}).`;
  else if (dito) msg = `O caixa recusou (${r.status}): ${dito}`;
  else if (r.status === 401 || r.status === 403) msg = `O caixa recusou a chave de segurança (${r.status}).`;
  else if (r.status === 404) msg = "O link do caixa não foi encontrado (404). Confira o endereço.";
  else msg = `O caixa respondeu com erro ${r.status}. ${String(r.t || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140)}`;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO caixa_log (cliente, quando, ok, evento, teste, senha, pedido, http, msg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(k.id, agoraISO(), r.ok ? 1 : 0, evento, ped.teste ? 1 : 0, ped.senha ?? null, ped.id || null, r.status || null, msg.slice(0, 300)),
    ...(Math.random() < 0.02 ? [env.DB.prepare("DELETE FROM caixa_log WHERE quando < ?").bind(new Date(Date.now() - 90 * DIA_MS).toISOString())] : []),
  ]);
  return { ok: !!r.ok, http: r.status, msg };
}
async function avisarCaixa(env, k, ped, evento) {
  if (!temRecurso(k, "caixa")) return;
  const c = await lerCaixa(env, k.id);
  if (!c.ativo || !c.url) return;
  if (evento !== "pedido.novo" && !c.status) return;
  await enviarCaixa(env, k, c, ped, evento);
}

// ---------------- Comanda do garçom ----------------
// O garçom entra com um PIN de 4 a 6 números criado pelo dono (aba Garçons). A sessão vale 14 horas e só serve para
// lançar pedidos de mesa e fechar contas desta loja. O PIN guarda hash PBKDF2 com sal próprio, como as senhas.
const ITER_PIN = 10000; // PIN curto + limite de tentativas: menos iterações para caber no tempo de CPU do Worker
const PIN_OK = (p) => /^\d{4,6}$/.test(String(p || ""));
async function garcomLogado(req, env, k) {
  const t = await lerToken(env, lerCookie(req, "garcom"), "garcom");
  if (!t || t.c !== k.id) return null;
  return env.DB.prepare("SELECT id, nome FROM equipe WHERE id = ? AND cliente = ? AND ativo = 1").bind(t.g, k.id).first();
}
// Conta aberta da mesa (cria se não houver). Uma conta por mesa até o garçom fechar.
async function contaDaMesa(env, k, mesa, garcom) {
  const c = await env.DB.prepare("SELECT id FROM contas WHERE cliente = ? AND mesa = ? AND fechada IS NULL").bind(k.id, mesa).first();
  if (c) return c.id;
  const id = "ct_" + aleatorio(10);
  await env.DB.prepare("INSERT INTO contas (id, cliente, mesa, aberta, garcom) VALUES (?, ?, ?, ?, ?)").bind(id, k.id, mesa, agoraISO(), garcom).run();
  return id;
}
async function pedidosDaConta(env, k, contaId) {
  const { results } = await env.DB.prepare(`SELECT id, senha, nome, itens, total, status, criado, extra FROM pedidos WHERE cliente = ? AND json_valid(extra)
    AND json_extract(extra, '$.conta') = ? AND status NOT IN ('cancelado', 'expirado', 'aguardando') ORDER BY criado`).bind(k.id, contaId).all();
  return results.map((r) => { const p = lerPedido(r); return { id: p.id, senha: p.senha, itens: p.itens, total: p.total, status: p.status, criado: p.criado, garcom: p.extra.garcom || "" }; });
}
async function contasAbertas(env, k) {
  const { results } = await env.DB.prepare("SELECT id, mesa, aberta, garcom FROM contas WHERE cliente = ? AND fechada IS NULL ORDER BY aberta").bind(k.id).all();
  const out = [];
  for (const c of results) {
    const ps = await pedidosDaConta(env, k, c.id);
    out.push({ ...c, pedidos: ps, subtotal: Math.round(ps.reduce((a, p) => a + p.total, 0) * 100) / 100 });
  }
  return out;
}
const servicoDe = async (env, k) => { const pc = await lerPagCfg(env, k.id); const v = Number(pc.servico); return Number.isFinite(v) && v >= 0 && v <= 20 ? v : 10; };

// ---------------- Pagamento online (Mercado Pago) ----------------
// Loja: integracoes.mp = { ativo, pix, cartao, local, parcelas, token, conta, desde }. O token nunca sai do servidor.
// Plataforma (assinaturas): app k='mercadopago' = { ativo, pix, cartao, token, conta }.
// Tokens de pagamento ficam cifrados no banco (AES-GCM, src/seguranca.js); aqui eles voltam abertos só para uso no servidor
async function lerJsonComToken(env, json) {
  let c = {}; try { c = json ? JSON.parse(json) : {}; } catch {}
  if (c.token) c.token = await decifrar(env, c.token);
  return c;
}
const gravarJsonComToken = async (env, c) => JSON.stringify({ ...c, token: await cifrar(env, c.token) });
async function lerMP(env, cid) {
  const r = await env.DB.prepare("SELECT mp FROM integracoes WHERE cliente = ?").bind(cid).first().catch(() => null);
  return lerJsonComToken(env, r && r.mp);
}
const mpPronto = (c) => !!(c && c.ativo && c.token && (c.pix || c.cartao));
async function lerPB(env, cid) {
  const r = await env.DB.prepare("SELECT pb FROM integracoes WHERE cliente = ?").bind(cid).first().catch(() => null);
  return lerJsonComToken(env, r && r.pb);
}
const pbPronto = (c) => !!(c && c.ativo && c.token);
async function lerPagCfg(env, cid) {
  const r = await env.DB.prepare("SELECT pagcfg FROM integracoes WHERE cliente = ?").bind(cid).first().catch(() => null);
  try { return r ? JSON.parse(r.pagcfg || "{}") : {}; } catch { return {}; }
}
// O que o cardápio público pode saber (sem token): quais formas online aparecem, onde, e se são obrigatórias.
// "Só pedido pago" só vale com pelo menos um provedor pronto (sem isso a loja ficaria sem receber pedidos).
function publicoPag(mp, pb, pc = {}) {
  const a = mpPronto(mp), b = pbPronto(pb);
  if (!a && !b) return null;
  return { pix: a && !!mp.pix, cartao: a && !!mp.cartao, local: a && !!mp.local, pb: b, pbLocal: b && !!pb.local, obrig: !!pc.exigir };
}
// Sem o recurso "online" no plano, o cardápio não oferece pagamento online; "só pedido pago" depende do recurso "so_pago"
const pagLoja = async (env, k) => (temRecurso(k, "online") ? publicoPag(await lerMP(env, k.id), await lerPB(env, k.id), temRecurso(k, "so_pago") ? await lerPagCfg(env, k.id) : {}) : null);
async function mpPlat(env) {
  const r = await env.DB.prepare("SELECT v FROM app WHERE k = 'mercadopago'").first().catch(() => null);
  return { ativo: false, pix: true, cartao: true, token: "", conta: null, ...(await lerJsonComToken(env, r && r.v)) };
}
// O Mercado Pago exige um e-mail do pagador; o cardápio não pede e-mail, então vai um endereço técnico do pedido
const emailComprador = (url, id) => `pedido-${String(id).replace(/[^a-z0-9]/gi, "").slice(0, 12).toLowerCase()}@${url.hostname}`;
// Dados do pagamento que o cliente pode ver (sem ids internos)
const extraPublico = (x) => { const { pg, ...resto } = x || {}; return pg ? { ...resto, pg: { st: pg.st } } : resto; };
function pedidoPublico(ped) {
  const g = ped.extra.pg || {};
  // "expirado" = pedido online que não foi pago (nunca aparece na cozinha)
  const st = ped.status === "aguardando" ? "aguardando" : ped.status === "expirado" || (ped.status === "cancelado" && g.st !== "pago") ? "cancelado" : "pago";
  return { id: ped.id, pagamento: st, status: ped.status, senha: ped.senha, nome: ped.nome, obs: ped.obs, tipo: ped.tipo, itens: ped.itens, total: ped.total,
    subtotal: ped.extra.subtotal ?? ped.total, taxa: ped.extra.taxa || 0, extra: extraPublico(ped.extra),
    copia: st === "aguardando" && g.copia ? g.copia : null, link: st === "aguardando" && g.link ? g.link : null, expira: g.expira || null };
}
async function cobrarPedido(env, k, mpc, url, { id, nome, total, pag }) {
  const ref = "ped:" + id, aviso = `${url.origin}/api/mp/aviso/${k.slug}`;
  if (pag === "mp_pix") {
    const r = await criarPix(mpc.token, { valor: total, descricao: `Pedido em ${k.nome}`, ref, aviso, email: emailComprador(url, id), nome, minutos: 30, idem: ref });
    if (!r.ok) return r;
    return { ok: true, pg: { st: "aguardando", forma: "pix", mp: r.id, copia: r.copia, expira: r.expira },
      cliente: { forma: "pix", copia: r.copia, qr64: r.qr64, expira: r.expira } };
  }
  const voltar = `${url.origin}/${k.slug}?pago=${id}`;
  const r = await criarCheckout(mpc.token, { valor: total, titulo: `Pedido em ${k.nome}`, ref, aviso, voltar, minutos: 60, parcelas: mpc.parcelas || 1 });
  if (!r.ok) return r;
  const expira = new Date(Date.now() + 60 * 60000).toISOString();
  return { ok: true, pg: { st: "aguardando", forma: "cartao", pref: r.id, link: r.link, expira }, cliente: { forma: "cartao", link: r.link, expira } };
}
// PagBank: uma página de pagamento (Checkout PagBank) onde o cliente escolhe PIX ou cartão
async function cobrarPedidoPB(k, pbc, url, { id, total }) {
  const ref = "ped:" + id;
  const r = await criarCheckoutPB(pbc, { valor: total, titulo: `Pedido em ${k.nome}`, ref, aviso: `${url.origin}/api/pb/aviso/${k.slug}`,
    voltar: `${url.origin}/${k.slug}?pago=${id}`, minutos: 60, parcelas: pbc.parcelas || 1 });
  if (!r.ok) return r;
  const expira = new Date(Date.now() + 60 * 60000).toISOString();
  return { ok: true, pg: { st: "aguardando", prov: "pb", forma: "link", chk: r.id, link: r.link, expira }, cliente: { forma: "link", prov: "pb", link: r.link, expira } };
}
// Troca o status do pedido que está aguardando pagamento. Só um aviso consegue (WHERE status = 'aguardando').
async function marcarPedido(env, k, ped, status, pg, ctx) {
  const agora = agoraISO();
  const extra = { ...ped.extra, pg: { ...(ped.extra.pg || {}), ...pg } };
  if (status !== "aguardando") { delete extra.pg.copia; delete extra.pg.link; }
  // Pago: entra na cozinha agora, então o relógio da cozinha começa na hora do pagamento
  const res = await env.DB.prepare("UPDATE pedidos SET status = ?, extra = ?, atualizado = ?" + (status === "novo" ? ", criado = ?" : "") + " WHERE id = ? AND cliente = ? AND status = 'aguardando'")
    .bind(...(status === "novo" ? [status, JSON.stringify(extra), agora, agora] : [status, JSON.stringify(extra), agora]), ped.id, k.id).run();
  if (!res.meta.changes) return null; // outro aviso chegou primeiro
  await env.DB.prepare("UPDATE cardapios SET ped_ver = ped_ver + 1 WHERE cliente = ?").bind(k.id).run();
  const novo = { ...ped, status, extra, atualizado: agora, ...(status === "novo" ? { criado: agora } : {}) };
  if (status === "novo") {
    const aviso = Promise.all([
      avisarPedido(env, k, novo).catch((e) => console.error("whatsapp", e)),
      avisarCaixa(env, k, novo, "pedido.novo").catch((e) => console.error("caixa", e)),
    ]);
    if (ctx && ctx.waitUntil) ctx.waitUntil(aviso); else await aviso;
  }
  return novo;
}
// Aplica o que o Mercado Pago disse sobre um pagamento deste pedido
async function aplicarPagamentoPedido(env, k, ped, p, ctx) {
  if (ped.status !== "aguardando" || p.ref !== "ped:" + ped.id) return ped;
  const g = ped.extra.pg || {};
  if (p.status === "approved") {
    if (p.valor + 0.01 < ped.total) { console.error("mercadopago valor menor", ped.id, p.valor, ped.total); return ped; }
    return (await marcarPedido(env, k, ped, "novo", { st: "pago", mp: p.id, ...(p.charge ? { charge: p.charge } : {}), metodo: p.metodo, em: p.pago_em || agoraISO() }, ctx)) || ped;
  }
  // PIX recusado ou cancelado: o QR não vale mais. No cartão, o cliente pode tentar outro cartão na mesma página.
  if (g.forma === "pix" && ["cancelled", "rejected"].includes(p.status) && p.id === g.mp)
    return (await marcarPedido(env, k, ped, "expirado", { st: "recusado" }, ctx)) || ped;
  return ped;
}
// Consulta o Mercado Pago (quando o cliente está esperando ou o aviso não chegou) e expira o que passou do prazo
async function conferirPedido(env, k, ped, ctx) {
  const g = ped.extra.pg || {};
  if (g.prov === "pb") {
    const pbc = await lerPB(env, k.id);
    if (pbc.token && g.chk) {
      const r = await buscarCheckoutPB(pbc, g.chk);
      if (r.ok && r.p) ped = await aplicarPagamentoPedido(env, k, ped, r.p, ctx);
    }
  } else {
    const mpc = await lerMP(env, k.id);
    if (mpc.token) {
      const r = g.mp ? await pagamentoMP(mpc.token, g.mp) : await buscarPorRef(mpc.token, "ped:" + ped.id);
      if (r.ok && r.p) ped = await aplicarPagamentoPedido(env, k, ped, r.p, ctx);
    }
  }
  if (ped.status === "aguardando" && g.expira && Date.now() > Date.parse(g.expira) + 5 * 60000)
    ped = (await marcarPedido(env, k, ped, "expirado", { st: "expirado" }, ctx)) || ped;
  return ped;
}
// Assinatura: confirma o pagamento uma vez só (a troca para 'pago_mp' trava os avisos repetidos)
async function aplicarPagamentoAssinatura(env, pg, p) {
  if (pg.status !== "aguardando" || p.ref !== "ass:" + pg.id) return false;
  let info = {}; try { info = JSON.parse(pg.mp || "{}"); } catch {}
  if (p.status === "approved") {
    if (p.valor + 0.01 < pg.valor) { console.error("mercadopago assinatura valor menor", pg.id, p.valor, pg.valor); return false; }
    const res = await env.DB.prepare("UPDATE pagamentos SET status = 'pago_mp', mp = ? WHERE id = ? AND status = 'aguardando'")
      .bind(JSON.stringify({ forma: info.forma, mp: p.id, metodo: p.metodo, em: p.pago_em || agoraISO() }), pg.id).run();
    if (!res.meta.changes) return false;
    await confirmarPagamento(env, pg.id);
    return true;
  }
  if (info.forma === "pix" && ["cancelled", "rejected"].includes(p.status) && p.id === info.mp)
    await env.DB.prepare("UPDATE pagamentos SET status = 'expirado' WHERE id = ? AND status = 'aguardando'").bind(pg.id).run();
  return false;
}
async function conferirAssinatura(env, pg) {
  const pc = await mpPlat(env);
  let info = {}; try { info = JSON.parse(pg.mp || "{}"); } catch {}
  if (pc.token) {
    const r = info.mp ? await pagamentoMP(pc.token, info.mp) : await buscarPorRef(pc.token, "ass:" + pg.id);
    if (r.ok && r.p && (await aplicarPagamentoAssinatura(env, pg, r.p))) return;
  }
  if (info.expira && Date.now() > Date.parse(info.expira) + 10 * 60000)
    await env.DB.prepare("UPDATE pagamentos SET status = 'expirado' WHERE id = ? AND status = 'aguardando'").bind(pg.id).run();
}
// Aviso (webhook): /api/mp/aviso/<endereço da loja> ou /api/mp/aviso/_plataforma
// Responde 200 para o Mercado Pago parar de reenviar; 500 só quando o Mercado Pago estava fora (aí ele tenta de novo).
async function avisoMP(req, env, url, p, ctx) {
  const ok = () => new Response("ok", { headers: { "cache-control": "no-store" } });
  const alvo = p.slice("/api/mp/aviso/".length).replace(/\/$/, "");
  let id = url.searchParams.get("data.id") || url.searchParams.get("id");
  let tipo = url.searchParams.get("type") || url.searchParams.get("topic") || "";
  if (req.method === "POST") { const b = await corpoJson(req); if (b) { id = (b.data && b.data.id) || id; tipo = b.type || b.topic || tipo; } }
  if (!id || !/^\d{1,22}$/.test(String(id)) || (tipo && tipo !== "payment")) return ok();
  if (alvo === "_plataforma") {
    const pc = await mpPlat(env);
    if (!pc.token) return ok();
    const r = await pagamentoMP(pc.token, String(id));
    if (!r.ok) return r.status === 0 || r.status >= 500 ? new Response("tente de novo", { status: 500 }) : ok();
    if (!r.p.ref.startsWith("ass:")) return ok();
    const pg = await env.DB.prepare("SELECT * FROM pagamentos WHERE id = ?").bind(r.p.ref.slice(4)).first();
    if (pg) await aplicarPagamentoAssinatura(env, pg, r.p);
    return ok();
  }
  if (!/^[a-z0-9-]{3,30}$/.test(alvo)) return ok();
  const k = await clientePorSlug(env, alvo);
  if (!k) return ok();
  const mpc = await lerMP(env, k.id);
  if (!mpc.token) return ok();
  const r = await pagamentoMP(mpc.token, String(id));
  if (!r.ok) return r.status === 0 || r.status >= 500 ? new Response("tente de novo", { status: 500 }) : ok();
  if (!r.p.ref.startsWith("ped:")) return ok();
  const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(r.p.ref.slice(4), k.id).first();
  if (row) await aplicarPagamentoPedido(env, k, lerPedido(row), r.p, ctx);
  return ok();
}
// Aviso do PagBank: /api/pb/aviso/<endereço da loja>. O corpo traz o pedido (ORDE_...), que é consultado de novo no PagBank.
async function avisoPB(req, env, p, ctx) {
  const ok = () => new Response("ok", { headers: { "cache-control": "no-store" } });
  const alvo = p.slice("/api/pb/aviso/".length).replace(/\/$/, "");
  if (req.method !== "POST" || !/^[a-z0-9-]{3,30}$/.test(alvo)) return ok();
  const b = await corpoJson(req);
  const id = b && (String(b.id || "").startsWith("ORDE_") ? b.id : b.order_id);
  if (!id) return ok();
  const k = await clientePorSlug(env, alvo);
  if (!k) return ok();
  const pbc = await lerPB(env, k.id);
  if (!pbc.token) return ok();
  const r = await pedidoPB(pbc, String(id));
  if (!r.ok) return r.status === 0 || r.status >= 500 ? new Response("tente de novo", { status: 500 }) : ok();
  if (!r.p.ref.startsWith("ped:")) return ok();
  const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(r.p.ref.slice(4), k.id).first();
  if (row) await aplicarPagamentoPedido(env, k, lerPedido(row), r.p, ctx);
  return ok();
}
async function respostaPB(env, k) {
  const c = await lerPB(env, k.id);
  return { ativo: !!c.ativo, local: !!c.local, parcelas: c.parcelas || 1, teste: !!c.teste, token: mascara(c.token), desde: c.desde || null, pronto: pbPronto(c) };
}
async function respostaMP(env, k) {
  const c = await lerMP(env, k.id);
  const { results } = await env.DB.prepare(`SELECT id, senha, nome, total, status, criado, dia, extra FROM pedidos WHERE cliente = ? AND json_valid(extra)
    AND json_extract(extra, '$.pg') IS NOT NULL ORDER BY criado DESC LIMIT 20`).bind(k.id).all();
  const pc = await lerPagCfg(env, k.id), pbOk = pbPronto(await lerPB(env, k.id));
  return { ativo: !!c.ativo, pix: c.pix !== false, cartao: c.cartao !== false, local: !!c.local, parcelas: c.parcelas || 1, token: mascara(c.token), conta: c.conta || null,
    desde: c.desde || null, pronto: mpPronto(c), exigir: !!pc.exigir, algumPronto: mpPronto(c) || pbOk,
    recentes: results.map((r) => { const x = lerPedido(r).extra; const g = x.pg || {};
      return { id: r.id, senha: r.senha, nome: r.nome, total: r.total, status: r.status, criado: r.criado, forma: g.forma || "", prov: g.prov === "pb" ? "pb" : "mp", st: g.st || "", mp: g.mp || null }; }) };
}

// ---------------- API de cada cardápio: /api/t/<endereço>/... ----------------
async function apiCliente(req, env, url, p, m, ctx) {
  const mt = /^\/api\/t\/([a-z0-9-]+)\/(.+)$/.exec(p);
  if (!mt) return erro("Não encontrado", 404);
  const k = await clientePorSlug(env, mt[1]);
  if (!k) return erro("Cardápio não encontrado", 404);
  const rota = mt[2];
  const plat = await plataforma(env);
  const sit = situacao(k, plat);

  // ----- públicas -----
  if (rota === "estado" && m === "GET") {
    const v = await env.DB.prepare("SELECT ver, ped_ver FROM cardapios WHERE cliente = ?").bind(k.id).first();
    return json({ cfg: v ? v.ver : 0, ped: v ? v.ped_ver : 0, bloqueado: sit.bloqueado });
  }
  if (rota === "cardapio" && m === "GET") {
    const c = await env.DB.prepare("SELECT dados, ver FROM cardapios WHERE cliente = ?").bind(k.id).first();
    return json({ dados: c ? JSON.parse(c.dados) : {}, cfg: c ? c.ver : 0, turnstile: turnstileLigado(env) ? env.TURNSTILE_SITEKEY : null,
      cliente: { nome: k.nome, modelo: k.modelo, situacao: { codigo: sit.codigo, bloqueado: sit.bloqueado }, mp: await pagLoja(env, k), nivel: k.nivel || null, recursos: recursosDe(k) } });
  }
  if (rota === "prontos" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT senha, nome FROM pedidos WHERE cliente = ? AND dia = ? AND status = 'pronto' ORDER BY atualizado DESC LIMIT 8").bind(k.id, diaHoje()).all();
    return json(results);
  }
  if (rota === "pedidos" && m === "POST") {
    if (sit.bloqueado) return erro("Este cardápio não está recebendo pedidos no momento.", 403);
    const ip = ipDe(req);
    // Pedido lançado pelo garçom (sessão própria): só de mesa, sem anti-robô e sem pagamento online, vai para a conta da mesa
    const garc = lerCookie(req, "garcom") ? await garcomLogado(req, env, k) : null;
    if (garc && !temRecurso(k, "garcom")) return erro(msgPlano("garcom"), 403);
    if (await excedeu(env.LIMITE_PEDIDOS, garc ? "pedgarc:" + garc.id : "pedido:" + k.id + ":" + ip)) return erro("Muitos pedidos seguidos. Espere um minuto e tente de novo.", 429);
    const b = await corpoJson(req);
    if (!b) return erro("Pedido inválido");
    if (garc) { if (b.tipo !== "mesa") return erro("O garçom lança só pedidos de mesa."); delete b.pag; }
    const nome = limpa(b.nome, 60), obs = String(b.obs || "").trim(), itens = b.itens;
    if (nome.length < 2 || nome.length > 30) return erro("Digite um nome de 2 a 30 letras.");
    if (obs.length > 160) return erro("Observação muito longa (máx. 160 letras).");
    if (!Array.isArray(itens) || !itens.length || itens.length > 50) return erro("Itens inválidos");
    const cfg = await env.DB.prepare("SELECT dados FROM cardapios WHERE cliente = ?").bind(k.id).first();
    const D = cfg ? JSON.parse(cfg.dados) : null;
    const cfgP = cfgPedidos(D);
    if (garc) cfgP.tipos.mesa.on = true; // a loja pode usar mesas só pelo garçom, sem QR code para o cliente
    // Pedido de fora da loja (retirada, entrega, combinar) só nos planos com delivery
    if (TIPOS_FORA.includes(b.tipo) && !temRecurso(k, "delivery")) return erro("Esta forma de pedido não está disponível nesta loja.", 403);
    const mpc = await lerMP(env, k.id), pbc = await lerPB(env, k.id);
    const ent = validarEntrega(cfgP, b, await pagLoja(env, k));
    if (ent.erro) return erro(ent.erro);
    const tipo = ent.rot;
    if (!garc && !(await turnstileOk(env, b.turnstile, ip, url.hostname, "pedido"))) return erro("Não conseguimos confirmar que é uma pessoa. Toque em Enviar de novo.", 403);
    const oficial = cardapioDeHoje(D);
    let limpos;
    if (oficial) {
      limpos = [];
      for (const i of itens) {
        const x = oficial.get(String((i && i.id) || ""));
        if (!x) return erro("Um item do pedido não está mais disponível hoje. Toque em Voltar e confira o pedido.", 409);
        const o = aplicarOpcoes(x.op, i.op);
        if (o.erro) return erro(o.erro + ` (${x.nome})`, 409);
        const it = { id: String(i.id), nome: x.nome + (o.rotulo ? ` (${o.rotulo})` : ""), q: Math.max(1, Math.min(99, parseInt(i.q, 10) || 1)), valor: Math.round((x.valor + o.acrescimo) * 100) / 100 };
        if (o.rotulo) it.op = o.sel;
        limpos.push(it);
      }
    } else {
      limpos = itens.map((i) => ({ nome: String((i && i.nome) || "").slice(0, 120), q: Math.max(1, Math.min(99, parseInt(i && i.q, 10) || 1)), valor: Math.max(0, Math.round(Number(i && i.valor) * 100) / 100 || 0) }));
    }
    const subtotal = Math.round(limpos.reduce((a, i) => a + i.valor * i.q, 0) * 100) / 100;
    if (ent.codigo === "entrega" && cfgP.minimo && subtotal < cfgP.minimo) return erro(`O pedido mínimo para entrega é ${brlTxt(cfgP.minimo)}.`);
    const extra = { ...ent.extra };
    if (ent.taxa) { extra.taxa = ent.taxa; extra.subtotal = subtotal; }
    if (garc) { extra.garcom = garc.nome; extra.conta = await contaDaMesa(env, k, extra.mesa, garc.nome); }
    const total = Math.round((subtotal + ent.taxa) * 100) / 100;
    if (total > 100000) return erro("Total inválido");
    const dia = diaHoje(), agora = agoraISO(), id = crypto.randomUUID();
    // Pagamento online: cria a cobrança no Mercado Pago antes de gravar. O pedido fica "aguardando" (fora da cozinha)
    // e só vira "novo", com aviso no WhatsApp e no caixa, quando o Mercado Pago confirmar o pagamento.
    let cobranca = null;
    if (extra.online) {
      const pb = extra.pag === "pb";
      if (pb ? !pbPronto(pbc) : !mpPronto(mpc)) return erro("O pagamento online desta loja está desligado agora. Escolha outra forma de pagamento.", 409);
      const r = pb ? await cobrarPedidoPB(k, pbc, url, { id, total }) : await cobrarPedido(env, k, mpc, url, { id, nome, total, pag: extra.pag });
      if (!r.ok) { console.error(pb ? "pagbank" : "mercadopago", k.slug, r.status, r.erro); return erro(r.erro || "Não foi possível gerar o pagamento. Tente de novo.", 502); }
      extra.pg = r.pg; cobranca = r.cliente;
    }
    const stIni = cobranca ? "aguardando" : "novo";
    // Se gravar o pedido falhar depois de criar a cobrança, cancela a cobrança para o cliente não pagar um pedido que não existe
    const desfazer = async (e) => {
      console.error("pedido não gravado", k.slug, e && e.message);
      if (!cobranca) throw e;
      if (extra.pg.prov === "pb") await inativarPB(pbc, extra.pg.chk).catch(() => {});
      else if (extra.pg.mp) await cancelarMP(mpc.token, extra.pg.mp).catch(() => {});
      return null;
    };
    const res = await env.DB.batch([
      env.DB.prepare("INSERT INTO contadores_c (cliente, dia, n) VALUES (?, ?, 1) ON CONFLICT(cliente, dia) DO UPDATE SET n = n + 1").bind(k.id, dia),
      env.DB.prepare("INSERT INTO pedidos (id, cliente, dia, senha, nome, obs, tipo, itens, total, status, criado, atualizado, extra) SELECT ?, ?, ?, n, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM contadores_c WHERE cliente = ? AND dia = ?")
        .bind(id, k.id, dia, nome, obs, tipo, JSON.stringify(limpos), total, stIni, agora, agora, JSON.stringify(extra), k.id, dia),
      env.DB.prepare("SELECT n FROM contadores_c WHERE cliente = ? AND dia = ?").bind(k.id, dia),
      env.DB.prepare("DELETE FROM contadores_c WHERE cliente = ? AND dia < ?").bind(k.id, somaDias(dia, -8)),
      env.DB.prepare("UPDATE cardapios SET ped_ver = ped_ver + 1 WHERE cliente = ?").bind(k.id),
    ]).catch(desfazer);
    if (!res) return erro("Não foi possível registrar o pedido agora. Nada foi cobrado. Tente de novo em instantes.", 500);
    const senha = res[2].results[0].n;
    if (cobranca) return json({ id, senha, itens: limpos, total, subtotal, taxa: ent.taxa, tipo, extra: extraPublico(extra), pagamento: cobranca });
    const novo = { id, dia, senha, nome, obs, tipo, itens: limpos, total, extra, status: "novo", criado: agora };
    const aviso = Promise.all([
      avisarPedido(env, k, novo).catch((e) => console.error("whatsapp", e)),
      avisarCaixa(env, k, novo, "pedido.novo").catch((e) => console.error("caixa", e)),
    ]);
    if (ctx && ctx.waitUntil) ctx.waitUntil(aviso);
    return json({ senha, itens: limpos, total, subtotal, taxa: ent.taxa, tipo, extra });
  }

  // ----- pagamento online do cliente (o id do pedido é o "bilhete": só quem fez o pedido tem) -----
  const mpp = /^pagamento\/([0-9a-f-]{36})(\/cancelar)?$/.exec(rota);
  if (mpp) {
    const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(mpp[1], k.id).first();
    if (!row) return erro("Pedido não encontrado.", 404);
    let ped = lerPedido(row);
    if (!mpp[2] && m === "GET") {
      // Confere direto no Mercado Pago (não depende do aviso chegar), no máximo 20 vezes por minuto por rede
      if (ped.status === "aguardando" && !(await excedeu(env.LIMITE_PEDIDOS, "pgver:" + ipDe(req)))) ped = await conferirPedido(env, k, ped, ctx);
      return json(pedidoPublico(ped));
    }
    if (mpp[2] && m === "POST") {
      if (ped.status === "aguardando") {
        ped = await conferirPedido(env, k, ped, ctx); // se pagou no último segundo, vale o pagamento
        if (ped.status === "aguardando") {
          const g = ped.extra.pg || {};
          if (g.prov === "pb") { const pbc = await lerPB(env, k.id); if (g.chk && pbc.token) await inativarPB(pbc, g.chk).catch(() => {}); }
          else { const mpc = await lerMP(env, k.id); if (g.mp && mpc.token) await cancelarMP(mpc.token, g.mp).catch(() => {}); }
          ped = (await marcarPedido(env, k, ped, "expirado", { st: "desistiu" })) || ped;
        }
      }
      return json(pedidoPublico(ped));
    }
    return erro("Não encontrado", 404);
  }

  // ----- comanda do garçom (sessão própria por PIN) -----
  if (rota === "garcom/entrar" && m === "POST") {
    if (!temRecurso(k, "garcom")) return erro(msgPlano("garcom"), 403);
    if (await excedeu(env.LIMITE_LOGIN, "garcom:" + k.id + ":" + ipDe(req))) return erro("Muitas tentativas. Espere um minuto e tente de novo.", 429);
    const b = (await corpoJson(req)) || {};
    if (!PIN_OK(b.pin)) return erro("Digite o PIN de 4 a 6 números.");
    const chT = "pin:" + k.id;
    const tent = await env.DB.prepare("SELECT erros, ate FROM tentativas WHERE chave = ?").bind(chT).first();
    if (tent && tent.ate && tent.ate > agoraISO()) return erro("Muitos PINs errados nesta loja. A entrada dos garçons fica pausada por 15 minutos.", 429);
    const { results } = await env.DB.prepare("SELECT id, nome, pin, sal, iter FROM equipe WHERE cliente = ? AND ativo = 1").bind(k.id).all();
    for (const g of results) {
      if (iguais(g.pin, await hashSenha(String(b.pin), g.sal, g.iter))) {
        if (tent) await env.DB.prepare("DELETE FROM tentativas WHERE chave = ?").bind(chT).run();
        await acesso(env, req, "garcom", "entrou:" + g.nome, k.id, g.id);
        return json({ ok: true, nome: g.nome }, 200, { "set-cookie": cookie("garcom", await criarToken(env, "garcom", { c: k.id, g: g.id }, 14 / 24), 14 * 3600) });
      }
    }
    // 10 erros seguidos na loja (de qualquer rede): pausa de 15 minutos
    const erros = (tent ? tent.erros : 0) + 1, pausa = erros >= 10;
    await env.DB.prepare("INSERT INTO tentativas (chave, erros, ate) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET erros = excluded.erros, ate = excluded.ate")
      .bind(chT, pausa ? 0 : erros, pausa ? new Date(Date.now() + 15 * 60000).toISOString() : null).run();
    if (pausa) await acesso(env, req, "garcom", "pin_bloqueado", k.id);
    return erro(pausa ? "Muitos PINs errados nesta loja. A entrada dos garçons fica pausada por 15 minutos." : "PIN incorreto.", pausa ? 429 : 401);
  }
  if (rota === "garcom/sair" && m === "POST") return json({ ok: true }, 200, { "set-cookie": cookie("garcom", "", 0) });
  if (rota.startsWith("garcom/") && rota !== "garcom/entrar") {
    const g = await garcomLogado(req, env, k);
    if (!g) return erro("auth: entre com o PIN", 401);
    if (!temRecurso(k, "garcom")) return erro(msgPlano("garcom"), 403);
    if (rota === "garcom/estado" && m === "GET") {
      const cfg = await env.DB.prepare("SELECT dados FROM cardapios WHERE cliente = ?").bind(k.id).first();
      const P = (cfg && JSON.parse(cfg.dados).pedidos) || {};
      return json({ nome: g.nome, mesas: Math.max(1, Math.min(200, parseInt(P.mesas, 10) || 10)), mesaNome: cfgPedidos(cfg ? JSON.parse(cfg.dados) : null).mesaNome,
        servico: await servicoDe(env, k), contas: await contasAbertas(env, k) });
    }
    if (rota === "garcom/fechar" && m === "POST") {
      const b = (await corpoJson(req)) || {};
      const c = await env.DB.prepare("SELECT * FROM contas WHERE id = ? AND cliente = ? AND fechada IS NULL").bind(String(b.conta || ""), k.id).first();
      if (!c) return erro("Essa conta já foi fechada ou não existe.", 409);
      const ps = await pedidosDaConta(env, k, c.id);
      const subtotal = Math.round(ps.reduce((a, p) => a + p.total, 0) * 100) / 100;
      const servico = b.servico === true ? Math.round(subtotal * (await servicoDe(env, k))) / 100 : 0;
      const total = Math.round((subtotal + servico) * 100) / 100;
      const FORMAS = ["dinheiro", "pix", "credito", "debito", "outro"];
      const pags = (Array.isArray(b.pagamentos) ? b.pagamentos : []).slice(0, 10)
        .map((x) => ({ forma: FORMAS.includes(x && x.forma) ? x.forma : "outro", valor: Math.round(Number(x && x.valor) * 100) / 100 }))
        .filter((x) => Number.isFinite(x.valor) && x.valor > 0);
      const pago = Math.round(pags.reduce((a, x) => a + x.valor, 0) * 100) / 100;
      if (total > 0 && pago + 0.009 < total) return erro(`Faltam ${brlTxt(total - pago)} para fechar a conta.`);
      const pessoas = Math.max(1, Math.min(50, parseInt(b.pessoas, 10) || 1));
      const res = await env.DB.prepare(`UPDATE contas SET fechada = ?, subtotal = ?, servico = ?, total = ?, pessoas = ?, pagamentos = ?, fechou = ?
        WHERE id = ? AND fechada IS NULL`).bind(agoraISO(), subtotal, servico, total, pessoas, JSON.stringify(pags), g.nome, c.id).run();
      if (!res.meta.changes) return erro("Essa conta já foi fechada.", 409);
      await acesso(env, req, "garcom", `fechou_conta:mesa ${c.mesa}:${total}`, k.id, g.id);
      return json({ ok: true, subtotal, servico, total, troco: Math.max(0, Math.round((pago - total) * 100) / 100) });
    }
    return erro("Não encontrado", 404);
  }

  // ----- link de acesso gerado no painel: o dono cria a própria senha -----
  if (rota === "acesso" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "acesso:" + ipDe(req))) return erro("Muitas tentativas. Espere um minuto e tente de novo.", 429);
    const b = (await corpoJson(req)) || {};
    const t = await lerToken(env, String(b.token || ""), "acesso");
    const u = t && t.c === k.id
      ? await env.DB.prepare("SELECT id, email, hash FROM usuarios WHERE id = ? AND cliente = ?").bind(t.ac, k.id).first() : null;
    if (!u || u.hash.slice(0, 10) !== t.h) return erro("Este link de acesso expirou ou já foi usado. Peça um novo ao suporte.", 410);
    if (b.verificar === true) return json({ ok: true, email: u.email, nome: k.nome });
    const nova = String(b.senha || "");
    if (nova.length < 8) return erro("A senha precisa ter pelo menos 8 caracteres.");
    if (nova.length > 200) return erro("Senha longa demais.");
    await trocarSenha(env, u.id, nova);
    const h = (await env.DB.prepare("SELECT hash FROM usuarios WHERE id = ?").bind(u.id).first()).hash.slice(0, 10);
    await acesso(env, req, "dono", "criou_senha_pelo_link", k.id, u.id);
    return json({ ok: true, email: u.email }, 200, { "set-cookie": cookie("sessao", await criarToken(env, "sessao", { c: k.id, u: u.id, h }), 30 * 86400) });
  }

  // ----- login do dono -----
  if (rota === "sessao" && m === "GET") { const s = await donoLogado(req, env, k); return json({ ok: !!s, imp: !!(s && s.imp) }); }
  if (rota === "login" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "login:" + ipDe(req))) return erro("Muitas tentativas. Espere um minuto e tente de novo.", 429);
    const b = (await corpoJson(req)) || {};
    const email = limpa(b.email, 190).toLowerCase(), senha = String(b.senha || "");
    const u = await env.DB.prepare("SELECT id, cliente, hash, sal, iter FROM usuarios WHERE email = ?").bind(email).first();
    const ok = u && iguais(await hashSenha(senha, u.sal, u.iter), u.hash);
    if (!ok) { await new Promise((r) => setTimeout(r, 700)); return erro("E-mail ou senha incorretos.", 401); }
    if (u.cliente !== k.id) {
      const outro = await env.DB.prepare("SELECT slug FROM clientes WHERE id = ?").bind(u.cliente).first();
      return erro(`Esse e-mail é de outro cardápio${outro ? ` (endereço /${outro.slug})` : ""}.`, 401);
    }
    await acesso(env, req, "dono", "login", k.id, u.id);
    return json({ ok: true }, 200, { "set-cookie": cookie("sessao", await criarToken(env, "sessao", { c: k.id, u: u.id, h: u.hash.slice(0, 10) }), 30 * 86400) });
  }
  if (rota === "logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": cookie("sessao", "", 0) });

  // ----- só o dono daqui pra baixo -----
  const sess = await donoLogado(req, env, k);
  if (!sess) return erro("auth: entre de novo", 401);

  // Recursos que dependem do plano: ligar ou testar é recusado fora do plano (desligar continua permitido)
  const recRota = { whatsapp: "whatsapp", "whatsapp/teste": "whatsapp", mp: "online", pb: "online", pagcfg: "so_pago", caixa: "caixa", "caixa/teste": "caixa", "caixa/reenviar": "caixa" }[rota];
  if (recRota && m !== "GET" && !temRecurso(k, recRota)) {
    const b = rota.includes("/") ? { ativo: true } : (await req.clone().json().catch(() => ({}))) || {};
    if (b.ativo === true || b.exigir === true) return erro(msgPlano(recRota), 403);
  }

  if (rota === "assinatura" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, plano, nivel, valor, status, criado, confirmado, ate FROM pagamentos WHERE cliente = ? ORDER BY criado DESC LIMIT 12").bind(k.id).all();
    const u = await usuarioDe(env, k, sess);
    const sol = await env.DB.prepare("SELECT id, criado, tipo, status, valor, resposta FROM solicitacoes WHERE cliente = ? AND origem = 'dono' ORDER BY criado DESC LIMIT 10").bind(k.id).all();
    return json({ nome: k.nome, slug: k.slug, modelo: k.modelo, plano: k.plano, vence_em: k.vence_em, situacao: sit, email: u ? u.email : "", imp: !!sess.imp,
      precos: precosDe(plat, k), pix: { chave: plat.pix_chave, nome: plat.pix_nome }, whatsapp: plat.whatsapp, carencia: plat.carencia,
      nivel: k.nivel || null, nivel_nome: nivelOk(k.nivel) ? NIVEIS[k.nivel].nome : null, planos: tabelaPrecos(plat, k), recursos: recursosDe(k),
      mp: await (async () => { const pc = await mpPlat(env); return pc.ativo && pc.token ? { pix: !!pc.pix, cartao: !!pc.cartao } : null; })(),
      plataforma: plat.nome, pagamentos: results, modelos: listaModelos(),
      aceite: await aceitesDe(env, k.id), marketing: !!(u && u.marketing), cancelado_em: k.cancelado_em || null,
      reembolso: calcReembolso(k, results), solicitacoes: sol.results });
  }
  // ----- privacidade e contrato (só o próprio dono; no modo suporte não) -----
  if (rota.startsWith("conta/")) {
    if (sess.imp) return erro("No modo suporte não dá para aceitar termos, exportar, cancelar ou excluir pelo cliente.", 403);
    const u = await usuarioDe(env, k, sess);
    const b = m === "GET" ? {} : (await corpoJson(req)) || {};
    if (rota === "conta/aceitar" && m === "POST") {
      if (b.termos !== true || b.privacidade !== true) return erro("Marque a caixa para aceitar os Termos de Uso e a Política de Privacidade.");
      await registrar(env, req, { cliente: k.id, usuario: u && u.id, email: u ? u.email : "", tipo: "termos", versao: VERSAO_TERMOS, valor: "aceito" });
      await registrar(env, req, { cliente: k.id, usuario: u && u.id, email: u ? u.email : "", tipo: "privacidade", versao: VERSAO_PRIVACIDADE, valor: "ciente" });
      return json({ ok: true, aceite: await aceitesDe(env, k.id) });
    }
    if (rota === "conta/marketing" && m === "PUT") {
      if (!u) return erro("Usuário não encontrado.", 404);
      const sim = b.sim === true;
      await env.DB.prepare("UPDATE usuarios SET marketing = ? WHERE id = ?").bind(sim ? 1 : 0, u.id).run();
      await registrar(env, req, { cliente: k.id, usuario: u.id, email: u.email, tipo: "marketing", versao: "conta", valor: sim ? "sim" : "nao" });
      return json({ ok: true, marketing: sim });
    }
    if (rota === "conta/exportar" && m === "GET") {
      await acesso(env, req, "dono", "exportou_dados", k.id, u && u.id);
      const tudo = async (q, ...v) => (await env.DB.prepare(q).bind(...v).all()).results;
      const card = await env.DB.prepare("SELECT dados, atualizado FROM cardapios WHERE cliente = ?").bind(k.id).first();
      const integ = await env.DB.prepare("SELECT whatsapp FROM integracoes WHERE cliente = ?").bind(k.id).first();
      const dados = {
        gerado_em: agoraISO(), plataforma: plat.nome, aviso: "Cópia completa dos dados da sua conta (LGPD, art. 18, II e V). Senhas não são exportadas porque só guardamos um código irreversível.",
        conta: await env.DB.prepare("SELECT id, slug, nome, modelo, status, plano, nivel, vence_em, email, telefone, doc, origem, criado, cancelado_em, preco_mensal, preco_anual FROM clientes WHERE id = ?").bind(k.id).first(),
        usuarios: await tudo("SELECT id, email, criado, marketing FROM usuarios WHERE cliente = ?", k.id),
        cardapio: card ? { atualizado: card.atualizado, dados: JSON.parse(card.dados) } : null,
        pedidos: (await tudo("SELECT * FROM pedidos WHERE cliente = ? ORDER BY criado", k.id)).map(lerPedido),
        pagamentos: await tudo("SELECT id, plano, valor, status, criado, confirmado, ate FROM pagamentos WHERE cliente = ? ORDER BY criado", k.id),
        whatsapp: integ ? JSON.parse(integ.whatsapp) : null,
        historico_whatsapp: await tudo("SELECT quando, ok, provedor, codigo, msg FROM wa_log WHERE cliente = ? ORDER BY id", k.id),
        sistema_de_caixa: await (async () => { const c = await lerCaixa(env, k.id); return { ...c, chave: mascara(c.chave) }; })(),
        historico_caixa: await tudo("SELECT quando, ok, evento, senha, http, msg FROM caixa_log WHERE cliente = ? ORDER BY id", k.id),
        aceites_e_consentimentos: await tudo("SELECT quando, email, tipo, versao, valor, ip FROM registros WHERE cliente = ? ORDER BY id", k.id),
        registros_de_acesso: await tudo("SELECT quando, ator, evento, ip, ua FROM acessos WHERE cliente = ? ORDER BY id", k.id),
        solicitacoes: await tudo("SELECT id, criado, tipo, status, detalhe, resposta FROM solicitacoes WHERE cliente = ? ORDER BY criado", k.id),
      };
      return new Response(JSON.stringify(dados, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
        "content-disposition": `attachment; filename="meus-dados-${k.slug}-${diaHoje()}.json"` } });
    }
    if (rota === "conta/cancelar" && m === "POST") {
      if (k.cancelado_em) return json({ ok: true, cancelado_em: k.cancelado_em });
      const quando = agoraISO();
      await env.DB.prepare("UPDATE clientes SET cancelado_em = ? WHERE id = ?").bind(quando, k.id).run();
      await registrar(env, req, { cliente: k.id, usuario: u && u.id, email: u ? u.email : "", tipo: "cancelamento", valor: limpa(b.motivo, 300) });
      await acesso(env, req, "dono", "cancelou_assinatura", k.id, u && u.id);
      return json({ ok: true, cancelado_em: quando, vence_em: k.vence_em });
    }
    if (rota === "conta/reativar" && m === "POST") {
      await env.DB.prepare("UPDATE clientes SET cancelado_em = NULL WHERE id = ?").bind(k.id).run();
      await registrar(env, req, { cliente: k.id, usuario: u && u.id, email: u ? u.email : "", tipo: "cancelamento", valor: "desfeito" });
      return json({ ok: true });
    }
    if (rota === "conta/reembolso" && m === "POST") {
      const { results: pgs } = await env.DB.prepare("SELECT id, plano, valor, status, criado, confirmado, ate FROM pagamentos WHERE cliente = ? ORDER BY criado DESC LIMIT 12").bind(k.id).all();
      const r = calcReembolso(k, pgs);
      if (!r.pode) return erro(r.motivo);
      if (await env.DB.prepare("SELECT 1 FROM solicitacoes WHERE cliente = ? AND tipo = 'reembolso' AND status = 'aberta'").bind(k.id).first()) return erro("Você já tem um pedido de reembolso em análise.", 409);
      const id = await novaSolicitacao(env, { tipo: "reembolso", origem: "dono", cliente: k.id, nome: k.nome, contato: u ? u.email : "", loja: k.slug,
        detalhe: `${r.regra}. Pagamento ${r.pagamento}. Chave PIX para devolução: ${limpa(b.pix, 120) || "(não informada)"}. Motivo: ${limpa(b.motivo, 300) || "-"}`, valor: r.valor, prazo: 7 });
      if (!k.cancelado_em) await env.DB.prepare("UPDATE clientes SET cancelado_em = ? WHERE id = ?").bind(agoraISO(), k.id).run();
      await acesso(env, req, "dono", "pediu_reembolso", k.id, u && u.id);
      return json({ ok: true, protocolo: id, valor: r.valor });
    }
    if (rota === "conta/excluir" && m === "POST") {
      if (b.confirmar !== k.slug) return erro("Digite o endereço da sua página para confirmar.");
      if (u && !iguais(await hashSenha(String(b.senha || ""), u.sal, u.iter), u.hash)) return erro("Senha incorreta.", 401);
      await acesso(env, req, "dono", "excluiu_conta", k.id, u && u.id);
      await novaSolicitacao(env, { tipo: "exclusao", origem: "dono", cliente: k.id, loja: k.slug, detalhe: "Conta excluída pelo próprio dono, na hora.", status: "concluida", prazo: 0 });
      await excluirConta(env, k);
      return json({ ok: true }, 200, { "set-cookie": cookie("sessao", "", 0) });
    }
    return erro("Não encontrado", 404);
  }
  // Durante o teste grátis o dono pode experimentar outro plano à vontade (depois, o plano muda ao pagar)
  if (rota === "assinatura/plano" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    if (!nivelOk(b.nivel)) return erro("Escolha um plano.");
    if (k.status !== "teste") return erro("Para mudar de plano, pague o plano novo aqui mesmo nesta aba. O plano muda assim que o pagamento for confirmado.", 409);
    await env.DB.batch([
      env.DB.prepare("UPDATE clientes SET nivel = ? WHERE id = ?").bind(b.nivel, k.id),
      env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id),
    ]);
    await acesso(env, req, "dono", "trocou_plano_no_teste:" + b.nivel, k.id, (sess && sess.usuario) || null);
    return json({ ok: true, nivel: b.nivel });
  }
  if (rota === "assinatura/informar" && m === "POST") {
    const b = (await corpoJson(req)) || {};
    const plano = b.plano === "anual" ? "anual" : "mensal", nivel = nivelOk(b.nivel) ? b.nivel : k.nivel || null;
    const pend = await env.DB.prepare("SELECT 1 FROM pagamentos WHERE cliente = ? AND status = 'informado'").bind(k.id).first();
    if (pend) return erro("Já tem um pagamento aguardando confirmação. Assim que conferirmos o PIX, o plano é renovado.", 409);
    await env.DB.prepare("INSERT INTO pagamentos (id, cliente, plano, nivel, valor, status, criado, obs) VALUES (?, ?, ?, ?, ?, 'informado', ?, ?)")
      .bind("pg_" + aleatorio(8), k.id, plano, nivel, valorPlano(plat, plano, k, nivel), agoraISO(), limpa(b.obs, 200)).run();
    return json({ ok: true });
  }
  if (rota === "negocio" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const nome = limpa(b.nome, 60); const modelo = MODELOS.some((x) => x.id === b.modelo) ? b.modelo : k.modelo;
    if (nome.length < 2) return erro("Digite o nome do negócio.");
    // Trocou de modelo: o título e a frase acompanham o modelo novo quando ainda são os do modelo antigo (não foram editados).
    // A frase editada pela loja só é trocada se ela pedir (b.textos).
    let textos = [];
    if (modelo !== k.modelo) {
      const ant = modeloPorId(k.modelo), nov = modeloPorId(modelo);
      const cd = await env.DB.prepare("SELECT json_extract(dados, '$.titulo') AS t, json_extract(dados, '$.slogan') AS s FROM cardapios WHERE cliente = ?").bind(k.id).first();
      if (cd) {
        const sets = [];
        if (!cd.t || cd.t === ant.titulo) sets.push(["$.titulo", nov.titulo]);
        if (!cd.s || cd.s === ant.slogan || b.textos === true) sets.push(["$.slogan", nov.slogan]);
        if (sets.length) textos = [env.DB.prepare(`UPDATE cardapios SET dados = json_set(dados, ${sets.map(() => "?, ?").join(", ")}) WHERE cliente = ?`).bind(...sets.flat(), k.id)];
      }
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE clientes SET nome = ?, modelo = ? WHERE id = ?").bind(nome, modelo, k.id),
      ...textos,
      // Trocou para um modelo de loja ou serviço e ainda não configurou as formas de pedido: já vem com as do modelo
      ...(modelo !== k.modelo && modeloPorId(modelo).pedidos
        ? [env.DB.prepare("UPDATE cardapios SET dados = json_set(dados, '$.pedidos', json(?)) WHERE cliente = ? AND json_extract(dados, '$.pedidos') IS NULL").bind(JSON.stringify(modeloPorId(modelo).pedidos), k.id)] : []),
      env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id),
    ]);
    return json({ ok: true });
  }
  if (rota === "senha" && m === "POST") {
    if (sess.imp) return erro("No modo suporte não dá para trocar a senha do cliente. Use o painel geral.", 403);
    const b = (await corpoJson(req)) || {};
    const nova = String(b.nova || "");
    if (nova.length < 8) return erro("A nova senha precisa ter pelo menos 8 caracteres.");
    const u = sess.usuario
      ? await env.DB.prepare("SELECT id, hash, sal, iter FROM usuarios WHERE id = ?").bind(sess.usuario).first()
      : await env.DB.prepare("SELECT id, hash, sal, iter FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1").bind(k.id).first();
    if (!u || !iguais(await hashSenha(String(b.atual || ""), u.sal, u.iter), u.hash)) return erro("A senha atual está errada.", 401);
    await trocarSenha(env, u.id, nova);
    const h = (await env.DB.prepare("SELECT hash FROM usuarios WHERE id = ?").bind(u.id).first()).hash.slice(0, 10);
    return json({ ok: true }, 200, { "set-cookie": cookie("sessao", await criarToken(env, "sessao", { c: k.id, u: u.id, h }), 30 * 86400) });
  }
  if (rota === "cardapio" && m === "PUT") {
    const b = await corpoJson(req);
    if (!b || !b.dados || typeof b.dados !== "object") return erro("Dados inválidos");
    const texto = JSON.stringify(b.dados);
    if (texto.length > 1500000) return erro("Cardápio grande demais. Use fotos enviadas, não coladas.");
    const base = Number.isInteger(b.base) ? b.base : null;
    const marca = agoraISO() + "#" + crypto.randomUUID().slice(0, 8);
    const upd = env.DB.prepare("UPDATE cardapios SET dados = ?, atualizado = ? WHERE cliente = ?" + (base === null ? "" : " AND ver = ?"));
    const res = await env.DB.batch([
      base === null ? upd.bind(texto, marca, k.id) : upd.bind(texto, marca, k.id, base),
      env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ? AND atualizado = ?").bind(k.id, marca),
      env.DB.prepare("SELECT ver FROM cardapios WHERE cliente = ?").bind(k.id),
    ]);
    if (!res[0].meta.changes) return erro("O cardápio foi salvo em outro aparelho. Recarregue a página.", 409);
    return json({ ok: true, cfg: res[2].results[0].ver });
  }
  if (rota === "whatsapp" && m === "GET") return json(await respostaWA(env, k));
  if (rota === "whatsapp" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const antigo = (await lerWA(env, k.id)).cfg;
    const r = montarWA(b, antigo);
    if (r.erro) return erro(r.erro);
    const oficial = metaPronto(await metaCfg(env));
    await env.DB.prepare("INSERT INTO integracoes (cliente, whatsapp) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET whatsapp = excluded.whatsapp")
      .bind(k.id, JSON.stringify(r.cfg)).run();
    return json(await respostaWA(env, k));
  }
  if (rota === "whatsapp/teste" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "wateste:" + k.id)) return erro("Muitos testes seguidos. Espere um minuto.", 429);
    const { cfg } = await lerWA(env, k.id);
    if (!cfg.provedor) return erro("Salve a configuração antes de testar.");
    if (cfg.provedor === "mar7ins" && !metaPronto(await metaCfg(env))) return erro("O WhatsApp oficial ainda está em ativação. Seu número já está salvo; os avisos começam assim que ele for ligado.", 409);
    const r = await enviarWA(env, cfg, `✅ *Teste do cardápio ${k.nome}*\nSe você recebeu esta mensagem, os pedidos novos vão chegar aqui no WhatsApp.`,
      { teste: true, senha: 0, nome: "Teste", tipo: "Teste", itens: [], total: 0, obs: "", criado: agoraISO() }, k);
    await gravarUltimoWA(env, k.id, { ...r, teste: true, provedor: cfg.provedor });
    if (r.ok) await env.DB.prepare("UPDATE wa_log SET resolvido = 1 WHERE cliente = ? AND ok = 0 AND resolvido = 0 AND (provedor != 'mar7ins' OR codigo IN ('numero_invalido','sem_numero'))").bind(k.id).run();
    return r.ok ? json(r) : erro(r.msg || "Não foi possível enviar.", 502);
  }
  // ----- pagamento online (Mercado Pago da loja) -----
  if (rota === "mp" && m === "GET") return json(await respostaMP(env, k));
  if (rota === "mp" && m === "PUT") {
    if (await excedeu(env.LIMITE_LOGIN, "mpcfg:" + k.id)) return erro("Muitas tentativas seguidas. Espere um minuto.", 429);
    const b = (await corpoJson(req)) || {};
    const antigo = await lerMP(env, k.id);
    const tok = limpa(b.token, 300).replace(/\s/g, "");
    const nova = { ativo: !!b.ativo, pix: !!b.pix, cartao: !!b.cartao, local: !!b.local, parcelas: Math.max(1, Math.min(12, parseInt(b.parcelas, 10) || 1)),
      token: antigo.token || "", conta: antigo.conta || null, desde: antigo.desde || null };
    if (b.desconectar === true) { nova.token = ""; nova.conta = null; nova.ativo = false; }
    else if (tok && !tok.startsWith("••••")) {
      if (!tokenOk(tok)) return erro("Esse não parece um Access Token do Mercado Pago. Ele começa com APP_USR- e é bem comprido.");
      const c = await contaMP(tok);
      if (!c.ok) return erro(c.erro, 400);
      nova.token = tok; nova.conta = c.conta;
    }
    if (nova.ativo && !nova.token) return erro("Cole o Access Token do Mercado Pago para ligar o pagamento online.");
    if (nova.ativo && !nova.pix && !nova.cartao) return erro("Marque PIX, cartão ou os dois.");
    nova.desde = nova.ativo ? (antigo.ativo && antigo.desde && antigo.token === nova.token ? antigo.desde : agoraISO()) : null;
    await env.DB.prepare("INSERT INTO integracoes (cliente, mp) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET mp = excluded.mp").bind(k.id, await gravarJsonComToken(env, nova)).run();
    await env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id).run(); // telas abertas recarregam e veem as formas novas
    return json(await respostaMP(env, k));
  }
  // Só aceitar pedido pago online (vale para Mercado Pago e PagBank)
  if (rota === "pagcfg" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const nova = { ...(await lerPagCfg(env, k.id)), exigir: !!b.exigir };
    if (nova.exigir && !mpPronto(await lerMP(env, k.id)) && !pbPronto(await lerPB(env, k.id)))
      return erro("Ligue o Mercado Pago ou o PagBank antes. Sem pagamento online, a loja ficaria sem receber pedidos.");
    await env.DB.prepare("INSERT INTO integracoes (cliente, pagcfg) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET pagcfg = excluded.pagcfg").bind(k.id, JSON.stringify(nova)).run();
    await env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id).run();
    await acesso(env, req, "dono", nova.exigir ? "ligou_pedido_so_pago" : "desligou_pedido_so_pago", k.id, (sess && sess.usuario) || null);
    return json(await respostaMP(env, k));
  }
  // ----- garçons (só o dono) -----
  if (rota === "equipe" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, nome, criado FROM equipe WHERE cliente = ? AND ativo = 1 ORDER BY nome").bind(k.id).all();
    const hoje = diaHoje();
    const fechadas = await env.DB.prepare("SELECT id, mesa, aberta, fechada, fechou, subtotal, servico, total, pessoas, pagamentos FROM contas WHERE cliente = ? AND fechada >= ? ORDER BY fechada DESC LIMIT 50")
      .bind(k.id, hoje).all();
    return json({ equipe: results, servico: await servicoDe(env, k), abertas: await contasAbertas(env, k),
      fechadas: fechadas.results.map((c) => ({ ...c, pagamentos: JSON.parse(c.pagamentos || "[]") })) });
  }
  if (rota === "equipe" && m === "POST") {
    if (!temRecurso(k, "garcom")) return erro(msgPlano("garcom"), 403);
    const b = (await corpoJson(req)) || {};
    const nome = limpa(b.nome, 30);
    if (nome.length < 2) return erro("Digite o nome do garçom.");
    if (!PIN_OK(b.pin)) return erro("O PIN precisa ter de 4 a 6 números.");
    const { results } = await env.DB.prepare("SELECT pin, sal, iter FROM equipe WHERE cliente = ? AND ativo = 1").bind(k.id).all();
    if (results.length >= 30) return erro("Limite de 30 garçons por loja.");
    for (const x of results) if (iguais(x.pin, await hashSenha(String(b.pin), x.sal, x.iter))) return erro("Esse PIN já é de outro garçom. Escolha outro.", 409);
    const sal = aleatorio(12);
    await env.DB.prepare("INSERT INTO equipe (id, cliente, nome, pin, sal, iter, criado) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind("eq_" + aleatorio(8), k.id, nome, await hashSenha(String(b.pin), sal, ITER_PIN), sal, ITER_PIN, agoraISO()).run();
    return json({ ok: true });
  }
  const meq = /^equipe\/(eq_[\w-]+)$/.exec(rota);
  if (meq && m === "DELETE") {
    await env.DB.prepare("UPDATE equipe SET ativo = 0 WHERE id = ? AND cliente = ?").bind(meq[1], k.id).run();
    return json({ ok: true });
  }
  if (rota === "equipe/servico" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const v = Number(b.servico);
    if (!Number.isFinite(v) || v < 0 || v > 20) return erro("A taxa de serviço vai de 0% a 20%.");
    const nova = { ...(await lerPagCfg(env, k.id)), servico: Math.round(v * 10) / 10 };
    await env.DB.prepare("INSERT INTO integracoes (cliente, pagcfg) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET pagcfg = excluded.pagcfg").bind(k.id, JSON.stringify(nova)).run();
    return json({ ok: true, servico: nova.servico });
  }
  if (rota === "pb" && m === "GET") return json(await respostaPB(env, k));
  if (rota === "pb" && m === "PUT") {
    if (await excedeu(env.LIMITE_LOGIN, "pbcfg:" + k.id)) return erro("Muitas tentativas seguidas. Espere um minuto.", 429);
    const b = (await corpoJson(req)) || {};
    const antigo = await lerPB(env, k.id);
    const tok = limpa(b.token, 300).replace(/\s/g, "");
    const nova = { ativo: !!b.ativo, local: !!b.local, teste: !!b.teste, parcelas: Math.max(1, Math.min(12, parseInt(b.parcelas, 10) || 1)),
      token: antigo.token || "", desde: antigo.desde || null };
    if (b.desconectar === true) { nova.token = ""; nova.ativo = false; }
    else if ((tok && !tok.startsWith("••••")) || (nova.token && nova.teste !== !!antigo.teste)) {
      const t = tok && !tok.startsWith("••••") ? tok : nova.token;
      if (!tokenPBOk(t)) return erro("Esse não parece um token do PagBank. Copie de novo o token gerado no PagBank.");
      const c = await contaPB({ token: t, teste: nova.teste });
      if (!c.ok) return erro(c.erro, 400);
      nova.token = t;
    }
    if (nova.ativo && !nova.token) return erro("Cole o token do PagBank para ligar o pagamento online.");
    nova.desde = nova.ativo ? (antigo.ativo && antigo.desde && antigo.token === nova.token ? antigo.desde : agoraISO()) : null;
    await env.DB.prepare("INSERT INTO integracoes (cliente, pb) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET pb = excluded.pb").bind(k.id, await gravarJsonComToken(env, nova)).run();
    await env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id).run();
    return json(await respostaPB(env, k));
  }
  // ----- assinatura paga pelo Mercado Pago (conta da plataforma) -----
  if (rota === "assinatura/mp" && m === "POST") {
    const b = (await corpoJson(req)) || {};
    const pc = await mpPlat(env);
    const forma = b.forma === "cartao" ? "cartao" : "pix";
    if (!pc.ativo || !pc.token || !pc[forma]) return erro("O pagamento online da assinatura não está disponível agora. Use o PIX manual.", 409);
    if (await excedeu(env.LIMITE_LOGIN, "assmp:" + k.id)) return erro("Muitas tentativas seguidas. Espere um minuto.", 429);
    const plano = b.plano === "anual" ? "anual" : "mensal", nivel = nivelOk(b.nivel) ? b.nivel : k.nivel || null, valor = valorPlano(plat, plano, k, nivel);
    if (!(valor > 0)) return erro("Valor do plano não configurado. Fale com o suporte.");
    const u = await usuarioDe(env, k, sess);
    const pgId = "pg_" + aleatorio(8), ref = "ass:" + pgId;
    const aviso = `${url.origin}/api/mp/aviso/_plataforma`;
    const r = forma === "pix"
      ? await criarPix(pc.token, { valor, descricao: `${plat.nome} · ${nivel ? NIVEIS[nivel].nome + " " : ""}${plano} · ${k.nome}`, ref, aviso, email: (u && u.email) || emailComprador(url, pgId), nome: k.nome, minutos: 60, idem: ref })
      : await criarCheckout(pc.token, { valor, titulo: `${plat.nome} · ${nivel ? NIVEIS[nivel].nome + " " : ""}${plano} (${k.nome})`, ref, aviso, voltar: `${url.origin}/${k.slug}#admin`, minutos: 120, parcelas: plano === "anual" ? 12 : 1, email: u && u.email });
    if (!r.ok) { console.error("mercadopago assinatura", r.status, r.erro); return erro(r.erro || "Não foi possível gerar o pagamento.", 502); }
    const info = forma === "pix" ? { forma, mp: r.id, copia: r.copia, expira: r.expira } : { forma, pref: r.id, link: r.link, expira: new Date(Date.now() + 120 * 60000).toISOString() };
    await env.DB.batch([
      env.DB.prepare("UPDATE pagamentos SET status = 'expirado' WHERE cliente = ? AND status = 'aguardando'").bind(k.id),
      env.DB.prepare("INSERT INTO pagamentos (id, cliente, plano, nivel, valor, status, criado, obs, mp) VALUES (?, ?, ?, ?, ?, 'aguardando', ?, ?, ?)")
        .bind(pgId, k.id, plano, nivel, valor, agoraISO(), forma === "pix" ? "Mercado Pago · PIX" : "Mercado Pago · cartão", JSON.stringify(info)),
    ]);
    return json({ id: pgId, forma, valor, plano, nivel, copia: r.copia || null, qr64: r.qr64 || null, link: r.link || null, expira: info.expira });
  }
  const amp = /^assinatura\/mp\/(pg_[\w-]+)$/.exec(rota);
  if (amp && m === "GET") {
    const pg = await env.DB.prepare("SELECT * FROM pagamentos WHERE id = ? AND cliente = ?").bind(amp[1], k.id).first();
    if (!pg) return erro("Pagamento não encontrado.", 404);
    if (pg.status === "aguardando") await conferirAssinatura(env, pg);
    const at = await env.DB.prepare("SELECT status, ate, mp FROM pagamentos WHERE id = ?").bind(amp[1]).first();
    let info = {}; try { info = JSON.parse(at.mp || "{}"); } catch {}
    return json({ status: at.status, ate: at.ate, copia: at.status === "aguardando" ? info.copia || null : null, link: at.status === "aguardando" ? info.link || null : null, forma: info.forma || null, expira: info.expira || null });
  }
  if (rota === "caixa" && m === "GET") return json(await respostaCaixa(env, k));
  if (rota === "caixa" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const r = montarCaixa(b, await lerCaixa(env, k.id));
    if (r.erro) return erro(r.erro);
    await env.DB.prepare("INSERT INTO integracoes (cliente, caixa) VALUES (?, ?) ON CONFLICT(cliente) DO UPDATE SET caixa = excluded.caixa").bind(k.id, JSON.stringify(r.cfg)).run();
    return json(await respostaCaixa(env, k));
  }
  if (rota === "caixa/teste" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "cxteste:" + k.id)) return erro("Muitos testes seguidos. Espere um minuto.", 429);
    const c = await lerCaixa(env, k.id);
    if (!c.url) return erro("Cole o link do sistema de caixa e salve antes de testar.");
    const r = await enviarCaixa(env, k, c, { teste: true, id: "teste-" + aleatorio(6), dia: diaHoje(), senha: 0, nome: "Cliente de teste", obs: "Pedido de teste: pode ignorar.",
      tipo: "Para viagem", status: "novo", criado: agoraISO(), total: 10, extra: { codigo: "viagem" },
      itens: [{ id: "teste", nome: "Item de teste", q: 1, valor: 10 }] }, "teste");
    return r.ok ? json({ ...r, caixa: await respostaCaixa(env, k) }) : erro(r.msg, 502);
  }
  if (rota === "caixa/reenviar" && m === "POST") {
    const b = (await corpoJson(req)) || {};
    if (await excedeu(env.LIMITE_LOGIN, "cxreenv:" + k.id)) return erro("Muitos reenvios seguidos. Espere um minuto.", 429);
    const c = await lerCaixa(env, k.id);
    if (!c.url) return erro("Cole o link do sistema de caixa e salve antes de reenviar.");
    const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(String(b.pedido || ""), k.id).first();
    if (!row) return erro("Esse pedido não existe mais.", 404);
    const ped = lerPedido(row);
    const r = await enviarCaixa(env, k, c, ped, ped.status === "novo" ? "pedido.novo" : "pedido.status");
    return r.ok ? json({ ...r, caixa: await respostaCaixa(env, k) }) : erro(r.msg, 502);
  }
  if (rota === "pedidos" && m === "GET") {
    const dia = url.searchParams.get("dia") || diaHoje();
    const { results } = await env.DB.prepare("SELECT * FROM pedidos WHERE cliente = ? AND dia = ? ORDER BY criado ASC").bind(k.id, dia).all();
    return json(results.map(lerPedido));
  }
  const mp = /^pedidos\/([0-9a-f-]{36})$/.exec(rota);
  if (mp && m === "PATCH") {
    const b = (await corpoJson(req)) || {};
    if (!["novo", "preparo", "pronto", "entregue", "cancelado"].includes(b.status)) return erro("Status inválido");
    // Cancelar um pedido pago online pode devolver o dinheiro na hora (estorno total no Mercado Pago)
    if (b.status === "cancelado" && b.estornar === true) {
      const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(mp[1], k.id).first();
      const ped = row && lerPedido(row);
      if (!ped) return erro("Pedido não encontrado.", 404);
      const g = ped.extra.pg || {};
      if (g.st === "pago" && g.mp) {
        const pb = g.prov === "pb", nomeP = pb ? "PagBank" : "Mercado Pago";
        const cfg = pb ? await lerPB(env, k.id) : await lerMP(env, k.id);
        if (!cfg.token) return erro(`A conta do ${nomeP} foi desconectada. Faça a devolução pelo app do ${nomeP}.`, 409);
        if (pb && !g.charge) return erro("Não achamos a cobrança no PagBank. Faça a devolução pelo app do PagBank.", 409);
        const r = pb ? await estornarPB(cfg, g.charge, ped.total, "estorno:" + ped.id) : await estornarMP(cfg.token, g.mp, "estorno:" + ped.id);
        if (!r.ok) return erro(`Não foi possível devolver pelo ${nomeP}: ${r.erro} O pedido não foi cancelado.`, 502);
        await env.DB.prepare("UPDATE pedidos SET extra = ? WHERE id = ?").bind(JSON.stringify({ ...ped.extra, pg: { ...g, st: "estornado", estorno: agoraISO() } }), ped.id).run();
      }
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE pedidos SET status = ?, atualizado = ? WHERE id = ? AND cliente = ?").bind(b.status, agoraISO(), mp[1], k.id),
      env.DB.prepare("UPDATE cardapios SET ped_ver = ped_ver + 1 WHERE cliente = ?").bind(k.id),
    ]);
    const tarefa = (async () => {
      const row = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(mp[1], k.id).first();
      if (row) await avisarCaixa(env, k, lerPedido(row), "pedido.status");
    })().catch((e) => console.error("caixa", e));
    if (ctx && ctx.waitUntil) ctx.waitUntil(tarefa);
    return json({ ok: true });
  }
  if (rota === "limpar" && m === "POST") {
    await env.DB.prepare("DELETE FROM pedidos WHERE cliente = ? AND dia < ?").bind(k.id, somaDias(diaHoje(), -7)).run();
    return json({ ok: true });
  }
  if (rota.startsWith("fotos") && m === "POST") {
    const tipo = req.headers.get("content-type") || "";
    if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return erro("Envie uma imagem JPG, PNG ou WebP");
    const dados = await req.arrayBuffer();
    if (dados.byteLength > 1024 * 1024) return erro("Foto grande demais (máx. 1 MB)");
    const id = (url.searchParams.get("id") || "foto").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    const chaveFoto = (k.id === "yasmin" ? "produtos/" : `c/${k.id}/`) + `${id}-${Date.now()}.${tipo.split("/")[1]}`;
    await env.DB.prepare("INSERT OR REPLACE INTO fotos (chave, tipo, dados, criado) VALUES (?, ?, ?, ?)").bind(chaveFoto, tipo, dados, agoraISO()).run();
    return json({ url: "/fotos/" + chaveFoto });
  }
  return erro("Não encontrado", 404);
}

// ---------------- painel geral: /api/painel/... ----------------
async function apiPainel(req, env, url, p, m) {
  const rota = p.slice("/api/painel/".length);
  if (rota === "login" && m === "POST") {
    if (await excedeu(env.LIMITE_LOGIN, "painel:" + ipDe(req))) return erro("Muitas tentativas. Espere um minuto.", 429);
    const b = (await corpoJson(req)) || {};
    const email = limpa(b.email, 190).toLowerCase(), senha = String(b.senha || "");
    const ck = await loginAdmin(env, email, senha);
    if (ck) { await acesso(env, req, "admin", "login_painel"); return json({ ok: true }, 200, { "set-cookie": ck }); }
    await new Promise((r) => setTimeout(r, 800));
    return erro("E-mail ou senha incorretos.", 401);
  }
  if (rota === "logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": cookie("painel", "", 0) });
  if (rota === "sessao" && m === "GET") {
    const adm = await adminLogado(req, env);
    const temBanco = await env.DB.prepare("SELECT 1 FROM admins LIMIT 1").first();
    return json({ ok: !!adm, banco: !!(adm && adm.id), configurado: !!((env.ADMIN_EMAIL && env.ADMIN_SENHA) || temBanco) });
  }
  const adm = await adminLogado(req, env);
  if (!adm) return erro("auth: entre de novo", 401);
  if (rota === "senha" && m === "POST") {
    if (!adm.id) return erro("Este acesso vem dos segredos da Cloudflare. Troque a senha editando ADMIN_SENHA lá.", 400);
    const b = (await corpoJson(req)) || {};
    const a = await env.DB.prepare("SELECT id, hash, sal, iter FROM admins WHERE id = ?").bind(adm.id).first();
    if (!a || !iguais(await hashSenha(String(b.atual || ""), a.sal, a.iter), a.hash)) return erro("A senha atual está errada.", 401);
    const nova = String(b.nova || "");
    if (nova.length < 10) return erro("A nova senha precisa ter pelo menos 10 caracteres.");
    const sal = aleatorio(12), hash = await hashSenha(nova, sal, ITER);
    await env.DB.prepare("UPDATE admins SET hash = ?, sal = ?, iter = ? WHERE id = ?").bind(hash, sal, ITER, a.id).run();
    return json({ ok: true }, 200, { "set-cookie": cookie("painel", await criarToken(env, "painel", { a: 2, u: a.id, h: hash.slice(0, 10) }, 7), 7 * 86400) });
  }

  const plat = await plataforma(env);
  const comSituacao = (k) => ({ ...k, situacao: situacao(k, plat) });

  if (rota === "resumo" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, slug, nome, status, plano, nivel, vence_em, criado, preco_mensal, preco_anual, cancelado_em FROM clientes").all();
    const ks = results.map(comSituacao);
    const conta = (c) => ks.filter((k) => k.situacao.codigo === c).length;
    const pagantes = ks.filter((k) => ["ativo", "atrasado"].includes(k.situacao.codigo) && k.id !== "yasmin");
    const mrr = pagantes.reduce((a, k) => { const pr = precosDe(plat, k); return a + (k.plano === "anual" ? pr.anual / 12 : pr.mensal); }, 0);
    const informados = await env.DB.prepare("SELECT count(*) AS n FROM pagamentos WHERE status = 'informado'").first();
    const mes = diaHoje().slice(0, 7);
    const recebido = await env.DB.prepare("SELECT coalesce(sum(valor),0) AS v FROM pagamentos WHERE status = 'confirmado' AND substr(confirmado,1,7) = ?").bind(mes).first();
    const aVencer = ks.filter((k) => !k.situacao.bloqueado && k.situacao.dias !== null && k.situacao.dias <= 7).sort((a, b) => a.vence_em.localeCompare(b.vence_em));
    return json({ total: ks.length, ativos: conta("ativo"), teste: conta("teste"), atrasados: conta("atrasado"), vencidos: conta("vencido"),
      suspensos: conta("suspenso") + conta("cancelado"), mrr: Math.round(mrr * 100) / 100, recebido_mes: recebido.v, pagamentos_informados: informados.n,
      a_vencer: aVencer.slice(0, 20), novos: ks.sort((a, b) => b.criado.localeCompare(a.criado)).slice(0, 6) });
  }
  if (rota === "clientes" && m === "GET") {
    const { results } = await env.DB.prepare(`SELECT k.id, k.slug, k.nome, k.modelo, k.status, k.plano, k.nivel, k.vence_em, k.email, k.telefone, k.origem, k.criado, k.preco_mensal, k.preco_anual, k.cancelado_em,
      (SELECT max(confirmado) FROM pagamentos g WHERE g.cliente = k.id AND g.status = 'confirmado') AS ultimo_pagamento
      FROM clientes k ORDER BY k.criado DESC`).all();
    return json(results.map((k) => ({ ...comSituacao(k), precos: precosDe(plat, k) })));
  }
  if (rota === "clientes" && m === "POST") {
    const b = (await corpoJson(req)) || {};
    const nome = limpa(b.nome, 60), slug = slugDe(b.slug || b.nome), email = limpa(b.email, 190).toLowerCase();
    if (nome.length < 2) return erro("Digite o nome do negócio.");
    if (!slugOk(slug)) return erro("Endereço inválido. Use de 3 a 30 letras, números ou hífen.");
    if (!emailOk(email)) return erro("E-mail inválido.");
    const senha = String(b.senha || "") || senhaTemporaria();
    if (senha.length < 8) return erro("A senha precisa ter pelo menos 8 caracteres.");
    const status = b.status === "ativo" ? "ativo" : "teste";
    const vence = /^\d{4}-\d{2}-\d{2}$/.test(b.vence_em || "") ? b.vence_em : somaDias(diaHoje(), status === "teste" ? plat.teste_dias : 30);
    const r = await novoCliente(env, { nome, slug, email, senha, modelo: b.modelo, telefone: limpa(b.telefone, 30), status, vence_em: vence, nivel: b.nivel,
      plano: b.plano === "anual" ? "anual" : "mensal", origem: "painel" });
    if (r.erro) return erro(r.erro, 409);
    return json({ ok: true, id: r.id, slug, senha });
  }
  const mc = /^clientes\/([\w-]+)(?:\/(senha|entrar|pagamento|prazo|link))?$/.exec(rota);
  if (mc) {
    const k = await env.DB.prepare("SELECT * FROM clientes WHERE id = ?").bind(mc[1]).first();
    if (!k) return erro("Cliente não encontrado", 404);
    const acao = mc[2];
    if (!acao && m === "GET") {
      const pg = await env.DB.prepare("SELECT * FROM pagamentos WHERE cliente = ? ORDER BY criado DESC LIMIT 50").bind(k.id).all();
      const us = await env.DB.prepare("SELECT id, email, criado, marketing FROM usuarios WHERE cliente = ?").bind(k.id).all();
      const ped = await env.DB.prepare("SELECT count(*) AS n, coalesce(sum(total),0) AS v FROM pedidos WHERE cliente = ? AND dia >= ? AND status != 'cancelado'").bind(k.id, somaDias(diaHoje(), -7)).first();
      const ac = await env.DB.prepare("SELECT quando, ator, evento, ip FROM acessos WHERE cliente = ? ORDER BY id DESC LIMIT 15").bind(k.id).all();
      return json({ ...comSituacao(k), precos: precosDe(plat, k), pagamentos: pg.results, usuarios: us.results, pedidos_7d: ped, aceite: await aceitesDe(env, k.id), acessos: ac.results });
    }
    if (!acao && m === "PATCH") {
      const b = (await corpoJson(req)) || {};
      const nome = b.nome != null ? limpa(b.nome, 60) : k.nome;
      const slug = b.slug != null ? slugDe(b.slug) : k.slug;
      if (nome.length < 2) return erro("Nome inválido.");
      if (slug !== k.slug) {
        if (!slugOk(slug)) return erro("Endereço inválido.");
        if (await env.DB.prepare("SELECT 1 FROM clientes WHERE slug = ? AND id != ?").bind(slug, k.id).first()) return erro("Esse endereço já está em uso.", 409);
      }
      const status = ["teste", "ativo", "suspenso", "cancelado"].includes(b.status) ? b.status : k.status;
      const plano = ["mensal", "anual"].includes(b.plano) ? b.plano : k.plano;
      const vence = /^\d{4}-\d{2}-\d{2}$/.test(b.vence_em || "") ? b.vence_em : k.vence_em;
      const modelo = MODELOS.some((x) => x.id === b.modelo) ? b.modelo : k.modelo;
      const email = b.email != null ? limpa(b.email, 190).toLowerCase() : k.email;
      if (email && !emailOk(email)) return erro("E-mail inválido.");
      await env.DB.batch([
        env.DB.prepare("UPDATE clientes SET nome=?, slug=?, status=?, plano=?, vence_em=?, modelo=?, email=?, telefone=?, doc=?, obs=? WHERE id=?")
          .bind(nome, slug, status, plano, vence, modelo, email, b.telefone != null ? limpa(b.telefone, 30) : k.telefone, b.doc != null ? limpa(b.doc, 30) : k.doc, b.obs != null ? String(b.obs).slice(0, 2000) : k.obs, k.id),
        env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id),
      ]);
      if ("nivel" in b) {
        if (b.nivel !== null && !nivelOk(b.nivel)) return erro("Plano inválido.");
        await env.DB.batch([
          env.DB.prepare("UPDATE clientes SET nivel = ? WHERE id = ?").bind(b.nivel, k.id),
          env.DB.prepare("UPDATE cardapios SET ver = ver + 1 WHERE cliente = ?").bind(k.id),
        ]);
        await acesso(env, req, "admin", "mudou_plano:" + (b.nivel || "sem_plano"), k.id);
      }
      if ("preco_mensal" in b || "preco_anual" in b) {
        const v = (x, atual) => (x === undefined ? atual : x === null || x === "" ? null : Number.isFinite(Number(x)) && Number(x) >= 0 ? Math.round(Number(x) * 100) / 100 : atual);
        await env.DB.prepare("UPDATE clientes SET preco_mensal = ?, preco_anual = ? WHERE id = ?").bind(v(b.preco_mensal, k.preco_mensal), v(b.preco_anual, k.preco_anual), k.id).run();
      }
      if (b.email != null && email) await env.DB.prepare("UPDATE usuarios SET email = ? WHERE cliente = ? AND id = (SELECT id FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1)").bind(email, k.id, k.id).run().catch(() => {});
      return json({ ok: true });
    }
    if (!acao && m === "DELETE") {
      const b = (await corpoJson(req)) || {};
      if (b.confirmar !== k.slug) return erro("Digite o endereço do cliente para confirmar.");
      await acesso(env, req, "admin", "excluiu_cliente", k.id);
      await excluirConta(env, k);
      return json({ ok: true });
    }
    if (acao === "senha" && m === "POST") {
      const nova = senhaTemporaria();
      const u = await env.DB.prepare("SELECT id FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1").bind(k.id).first();
      if (u) await trocarSenha(env, u.id, nova);
      else if (k.email) await criarUsuario(env, k.id, k.email, nova);
      else return erro("Cadastre um e-mail para este cliente primeiro.");
      return json({ ok: true, senha: nova, email: k.email });
    }
    if (acao === "prazo" && m === "POST") {
      const b = (await corpoJson(req)) || {};
      const dias = Math.max(-366, Math.min(3660, parseInt(b.dias, 10) || 0));
      const meses = Math.max(-12, Math.min(36, parseInt(b.meses, 10) || 0));
      const base = b.de_hoje ? diaHoje() : k.vence_em;
      const nova = somaDias(somaMeses(base, meses), dias);
      await env.DB.prepare("UPDATE clientes SET vence_em = ?, status = CASE WHEN status IN ('suspenso','cancelado') THEN status ELSE status END WHERE id = ?").bind(nova, k.id).run();
      return json({ ok: true, vence_em: nova });
    }
    // Link de acesso: o dono abre e cria a própria senha (vale 24 h e para de valer quando a senha é criada)
    if (acao === "link" && m === "POST") {
      let u = await env.DB.prepare("SELECT id, email, hash FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1").bind(k.id).first();
      if (!u) {
        if (!k.email) return erro("Cadastre um e-mail para este cliente primeiro.");
        await criarUsuario(env, k.id, k.email, aleatorio(24));
        u = await env.DB.prepare("SELECT id, email, hash FROM usuarios WHERE cliente = ? ORDER BY criado LIMIT 1").bind(k.id).first();
      }
      const token = await criarToken(env, "acesso", { c: k.id, ac: u.id, h: u.hash.slice(0, 10) }, 1);
      await acesso(env, req, "admin", "gerou_link_de_acesso", k.id, u.id);
      return json({ ok: true, email: u.email, cardapio: `${url.origin}/${k.slug}`, acesso: `${url.origin}/${k.slug}#acesso=${token}`,
        expira: new Date(Date.now() + DIA_MS).toISOString(), telefone: k.telefone || "" });
    }
    if (acao === "entrar" && m === "POST") {
      await acesso(env, req, "admin", "suporte_entrou_na_conta", k.id);
      return json({ ok: true, slug: k.slug }, 200, { "set-cookie": cookie("sessao", await criarToken(env, "sessao", { c: k.id, imp: 1 }, 1), 86400) });
    }
    if (acao === "pagamento" && m === "POST") {
      const b = (await corpoJson(req)) || {};
      const plano = b.plano === "anual" ? "anual" : "mensal", nivel = nivelOk(b.nivel) ? b.nivel : k.nivel || null;
      const valor = Number(b.valor) > 0 ? Math.round(Number(b.valor) * 100) / 100 : valorPlano(plat, plano, k, nivel);
      const id = "pg_" + aleatorio(8);
      await env.DB.prepare("INSERT INTO pagamentos (id, cliente, plano, nivel, valor, status, criado, obs) VALUES (?, ?, ?, ?, ?, 'registrado', ?, ?)")
        .bind(id, k.id, plano, nivel, valor, agoraISO(), limpa(b.obs, 200)).run();
      const ate = await confirmarPagamento(env, id);
      return json({ ok: true, ate });
    }
  }
  if (rota === "pagamentos" && m === "GET") {
    const st = url.searchParams.get("status");
    const q = "SELECT g.*, k.nome, k.slug FROM pagamentos g JOIN clientes k ON k.id = g.cliente" + (st ? " WHERE g.status = ?" : "") + " ORDER BY g.criado DESC LIMIT 200";
    const { results } = st ? await env.DB.prepare(q).bind(st).all() : await env.DB.prepare(q).all();
    return json(results);
  }
  const mpg = /^pagamentos\/([\w-]+)$/.exec(rota);
  if (mpg && m === "PATCH") {
    const b = (await corpoJson(req)) || {};
    if (b.acao === "confirmar") { const ate = await confirmarPagamento(env, mpg[1]); return ate ? json({ ok: true, ate }) : erro("Pagamento não encontrado ou já confirmado."); }
    if (b.acao === "recusar") { await env.DB.prepare("UPDATE pagamentos SET status = 'recusado', obs = ? WHERE id = ? AND status = 'informado'").bind(limpa(b.obs, 200), mpg[1]).run(); return json({ ok: true }); }
    return erro("Ação inválida");
  }
  if (rota === "mercadopago" && m === "GET") { const c = await mpPlat(env); return json({ ativo: !!c.ativo, pix: !!c.pix, cartao: !!c.cartao, token: mascara(c.token), conta: c.conta || null }); }
  if (rota === "mercadopago" && m === "PUT") {
    const b = (await corpoJson(req)) || {}; const c = await mpPlat(env);
    const tok = limpa(b.token, 300).replace(/\s/g, "");
    const nova = { ativo: !!b.ativo, pix: !!b.pix, cartao: !!b.cartao, token: c.token || "", conta: c.conta || null };
    if (tok && !tok.startsWith("••••")) { const x = await contaMP(tok); if (!x.ok) return erro(x.erro); nova.token = tok; nova.conta = x.conta; }
    if (nova.ativo && !nova.token) return erro("Cole o Access Token do Mercado Pago da plataforma.");
    if (nova.ativo && !nova.pix && !nova.cartao) return erro("Marque PIX, cartão ou os dois.");
    await env.DB.prepare("INSERT OR REPLACE INTO app (k, v) VALUES ('mercadopago', ?)").bind(await gravarJsonComToken(env, nova)).run();
    return json({ ativo: nova.ativo, pix: nova.pix, cartao: nova.cartao, token: mascara(nova.token), conta: nova.conta });
  }
  if (rota === "config" && m === "GET") return json({ ...plat, seguranca: temChaveSeguranca(env), versao_app: VERSAO_APP });
  if (rota === "config" && m === "PUT") {
    const b = (await corpoJson(req)) || {};
    const n = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v) * 100) / 100 : d);
    const bn = b.niveis && typeof b.niveis === "object" ? b.niveis : {};
    const niveis = {};
    for (const nv of ORDEM_NIVEIS) niveis[nv] = { mensal: n(bn[nv] && bn[nv].mensal, plat.niveis[nv].mensal), anual: n(bn[nv] && bn[nv].anual, plat.niveis[nv].anual) };
    const nova = { nome: limpa(b.nome, 40) || plat.nome, preco_mensal: n(b.preco_mensal, plat.preco_mensal), preco_anual: n(b.preco_anual, plat.preco_anual), niveis,
      pix_chave: limpa(b.pix_chave, 120), pix_nome: limpa(b.pix_nome, 80), whatsapp: limpa(b.whatsapp, 30).replace(/[^\d+]/g, ""),
      teste_dias: Math.min(60, Math.max(0, parseInt(b.teste_dias, 10) || 0)), carencia: Math.min(30, Math.max(0, parseInt(b.carencia, 10) || 0)) };
    const e = b.empresa && typeof b.empresa === "object" ? b.empresa : plat.empresa;
    const em = (x) => { const v = limpa(x, 120).toLowerCase(); return v && emailOk(v) ? v : ""; };
    if (e.email && !em(e.email)) return erro("E-mail de contato da empresa inválido.");
    if (e.encarregado_email && !em(e.encarregado_email)) return erro("E-mail do encarregado inválido.");
    nova.empresa = { razao: limpa(e.razao, 120), doc: limpa(e.doc, 30), endereco: limpa(e.endereco, 200), email: em(e.email), encarregado: limpa(e.encarregado, 80), encarregado_email: em(e.encarregado_email) };
    await env.DB.prepare("INSERT OR REPLACE INTO app (k, v) VALUES ('plataforma', ?)").bind(JSON.stringify(nova)).run();
    return json(nova);
  }
  if (rota === "whatsapp" && m === "GET") {
    const c = await metaCfg(env); const u = await env.DB.prepare("SELECT v FROM app WHERE k = 'whatsapp_meta_ultimo'").first();
    const usando = await env.DB.prepare("SELECT count(*) AS n FROM integracoes WHERE json_extract(whatsapp, '$.ativo') = 1 AND json_extract(whatsapp, '$.provedor') = 'mar7ins'").first();
    return json({ ativo: c.ativo, phone_id: c.phone_id, modelo: c.modelo, idioma: c.idioma, token: mascara(c.token), pronto: metaPronto(c), lojas: usando ? usando.n : 0, ultimo: u ? JSON.parse(u.v) : null });
  }
  if (rota === "whatsapp" && m === "PUT") {
    const b = (await corpoJson(req)) || {}; const c = await metaCfg(env);
    const tok = limpa(b.token, 600).replace(/\s/g, "");
    const nova = { ativo: !!b.ativo, phone_id: soDig(b.phone_id).slice(0, 30), token: !tok || tok.startsWith("••••") ? c.token : tok,
      modelo: limpa(b.modelo, 60).toLowerCase().replace(/[^a-z0-9_]/g, "") || "novo_pedido", idioma: /^[a-z]{2}(_[A-Z]{2})?$/.test(b.idioma || "") ? b.idioma : "pt_BR" };
    if (nova.ativo && (!nova.phone_id || !nova.token)) return erro("Preencha o ID do número (Phone number ID) e o token.");
    await env.DB.prepare("INSERT OR REPLACE INTO app (k, v) VALUES ('whatsapp_meta', ?)").bind(JSON.stringify(nova)).run();
    return json({ ok: true });
  }
  if (rota === "whatsapp/uso" && m === "GET") {
    const d30 = new Date(Date.now() - 30 * DIA_MS).toISOString(), d1 = new Date(Date.now() - DIA_MS).toISOString();
    const [lojas, est, tot, erros, mc] = await Promise.all([
      env.DB.prepare("SELECT k.id, k.nome, k.slug, i.whatsapp, i.ultimo FROM integracoes i JOIN clientes k ON k.id = i.cliente ORDER BY k.nome").all(),
      env.DB.prepare("SELECT cliente, sum(ok) AS enviados, sum(1 - ok) AS falhas FROM wa_log WHERE quando >= ? AND teste = 0 GROUP BY cliente").bind(d30).all(),
      env.DB.prepare(`SELECT coalesce(sum(CASE WHEN quando >= ?1 AND ok = 1 THEN 1 END), 0) AS env24, coalesce(sum(CASE WHEN quando >= ?1 AND ok = 0 THEN 1 END), 0) AS fal24,
        coalesce(sum(CASE WHEN quando >= ?1 AND ok = 0 AND provedor = 'mar7ins' AND resolvido = 0 THEN 1 END), 0) AS fal24_m7w,
        (SELECT count(*) FROM wa_log WHERE ok = 0 AND resolvido = 0 AND teste = 0) AS abertos,
        coalesce(sum(ok), 0) AS env30, coalesce(sum(1 - ok), 0) AS fal30,
        coalesce(sum(CASE WHEN provedor = 'mar7ins' AND ok = 1 THEN 1 END), 0) AS env30_m7w FROM wa_log WHERE quando >= ?2 AND teste = 0`).bind(d1, d30).first(),
      env.DB.prepare(`SELECT l.id, l.quando, l.cliente, l.provedor, l.teste, l.senha, l.msg, l.codigo, l.pedido, l.resolvido, k.nome FROM wa_log l
        LEFT JOIN clientes k ON k.id = l.cliente WHERE l.ok = 0 ${url.searchParams.get("historico") ? "" : "AND l.resolvido = 0"} ORDER BY l.id DESC LIMIT 80`).all(),
      metaCfg(env),
    ]);
    const mapa = Object.fromEntries(est.results.map((x) => [x.cliente, x]));
    const ler = (t) => { try { return JSON.parse(t || "{}"); } catch { return {}; } };
    return json({
      bot: { pronto: metaPronto(mc), ativo: !!mc.ativo, configurado: !!(mc.phone_id && mc.token) },
      totais: tot,
      lojas: lojas.results.map((x) => { const c = ler(x.whatsapp), u = ler(x.ultimo), e = mapa[x.id] || {};
        return { id: x.id, nome: x.nome, slug: x.slug, ativo: !!c.ativo, provedor: c.provedor || "mar7ins", numeros: (c.destinos || []).map((d) => d.n),
          desde: c.desde || null, criado: c.criado || null, ultimo: u.quando ? u : null, enviados: e.enviados || 0, falhas: e.falhas || 0 }; }),
      erros: erros.results.map((x) => ({ ...x, lado: ladoErro(x.provedor, x.codigo), nome: x.cliente === "_plataforma" ? "Teste do painel" : x.nome || x.cliente })),
    });
  }
  const mer = /^whatsapp\/erros\/(\d+)\/(reenviar|resolver)$/.exec(rota);
  if (mer && m === "POST") {
    const l = await env.DB.prepare("SELECT * FROM wa_log WHERE id = ? AND ok = 0").bind(+mer[1]).first();
    if (!l) return erro("Erro não encontrado.", 404);
    if (mer[2] === "resolver") { await env.DB.prepare("UPDATE wa_log SET resolvido = 1 WHERE id = ?").bind(l.id).run(); return json({ ok: true }); }
    if (!l.pedido) return erro("Esse aviso não tem pedido para reenviar (teste ou registro antigo). Marque como resolvido.");
    const k = await env.DB.prepare("SELECT * FROM clientes WHERE id = ?").bind(l.cliente).first();
    const pd = await env.DB.prepare("SELECT * FROM pedidos WHERE id = ? AND cliente = ?").bind(l.pedido, l.cliente).first();
    if (!k || !pd) return erro("O pedido não existe mais (pedidos são guardados por 7 dias). Marque como resolvido.", 404);
    const { cfg } = await lerWA(env, k.id);
    if (!cfg.ativo) return erro("A loja desligou o WhatsApp. Marque como resolvido.");
    if (cfg.provedor === "mar7ins" && !metaPronto(await metaCfg(env))) return erro("O bot M7W está desligado. Ligue em Configurações antes de reenviar.");
    const ped = { ...lerPedido(pd), id: pd.id };
    const r = await enviarWA(env, cfg, textoPedido(k, ped), ped, k);
    await gravarUltimoWA(env, k.id, { ...r, senha: ped.senha, pedido: ped.id, provedor: cfg.provedor });
    if (!r.ok) return erro("Ainda não foi: " + r.msg, 502);
    await env.DB.prepare("UPDATE wa_log SET resolvido = 1 WHERE id = ?").bind(l.id).run();
    return json({ ok: true, msg: r.msg });
  }
  if (rota === "whatsapp/erros/resolver-todos" && m === "POST") {
    const b = (await corpoJson(req)) || {};
    const f = b.filtro === "m7w" ? " AND provedor = 'mar7ins'" : b.filtro === "outros" ? " AND provedor != 'mar7ins'" : "";
    const r = await env.DB.prepare("UPDATE wa_log SET resolvido = 1 WHERE ok = 0 AND resolvido = 0" + f).run();
    return json({ ok: true, n: r.meta.changes });
  }
  if (rota === "whatsapp/teste" && m === "POST") {
    const b = (await corpoJson(req)) || {}; const para = foneWA(b.numero);
    if (!para) return erro("Digite o número que vai receber o teste, com DDD.");
    const c = await metaCfg(env);
    if (!c.phone_id || !c.token) return erro("Salve o ID do número e o token antes de testar.");
    let r; try { r = await enviarMeta(c, para, ["Lanchonete Teste", "001", "Cliente Teste", "Para viagem", "2x X-Burguer; 1x Refrigerante", "R$ 45,00", "teste da plataforma"]); }
    catch (e) { r = { ok: false, erro: "a Meta não respondeu a tempo" }; }
    await env.DB.prepare("INSERT OR REPLACE INTO app (k, v) VALUES ('whatsapp_meta_ultimo', ?)").bind(JSON.stringify({ quando: agoraISO(), ok: r.ok, msg: r.erro || "Enviado para " + para })).run();
    await gravarUltimoWA(env, "_plataforma", { ok: r.ok, msg: r.erro || "Teste do painel enviado para " + para, teste: true, provedor: "mar7ins", codigo: r.codigo || "rede" });
    return r.ok ? json({ ok: true }) : erro("Não foi enviado: " + r.erro, 502);
  }
  if (rota === "modelos" && m === "GET") return json(listaModelos());
  // ----- LGPD: solicitações, consentimento de marketing e retenção -----
  if (rota === "solicitacoes" && m === "GET") {
    const st = url.searchParams.get("status");
    const q = "SELECT * FROM solicitacoes" + (st ? " WHERE status = ?" : "") + " ORDER BY (status = 'aberta') DESC, prazo ASC LIMIT 300";
    const { results } = st ? await env.DB.prepare(q).bind(st).all() : await env.DB.prepare(q).all();
    return json(results);
  }
  const msol = /^solicitacoes\/(s_[\w-]+)$/.exec(rota);
  if (msol && m === "PATCH") {
    const b = (await corpoJson(req)) || {};
    const sl = await env.DB.prepare("SELECT * FROM solicitacoes WHERE id = ?").bind(msol[1]).first();
    if (!sl) return erro("Solicitação não encontrada.", 404);
    const status = ["aberta", "concluida", "recusada"].includes(b.status) ? b.status : sl.status;
    await env.DB.prepare("UPDATE solicitacoes SET status = ?, resposta = ?, atualizado = ? WHERE id = ?").bind(status, String(b.resposta ?? sl.resposta).slice(0, 2000), agoraISO(), sl.id).run();
    // Reembolso pago: encerra o acesso (o período devolvido deixa de valer)
    if (sl.tipo === "reembolso" && status === "concluida" && b.encerrar === true && sl.cliente)
      await env.DB.prepare("UPDATE clientes SET vence_em = ?, cancelado_em = coalesce(cancelado_em, ?) WHERE id = ?").bind(somaDias(diaHoje(), -1), agoraISO(), sl.cliente).run();
    return json({ ok: true });
  }
  if (rota === "marketing" && m === "GET") {
    // Só quem marcou que quer receber novidades. Cada linha leva o link de descadastro para colocar no e-mail.
    const { results } = await env.DB.prepare("SELECT u.id, u.email, k.nome, k.slug FROM usuarios u JOIN clientes k ON k.id = u.cliente WHERE u.marketing = 1 ORDER BY u.criado").all();
    const out = [];
    for (const r of results) out.push({ email: r.email, negocio: r.nome, endereco: r.slug, descadastro: `${url.origin}/descadastrar?t=${encodeURIComponent(await criarToken(env, "mk", { mk: r.id }, 3650))}` });
    return json(out);
  }
  if (rota === "retencao" && m === "POST") return json(await aplicarRetencao(env));
  return erro("Não encontrado", 404);
}
