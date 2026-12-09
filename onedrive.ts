// ════════════════════════════════════════════════════════════════════
//  MdTec Gestão — Robô do OneDrive (Supabase Edge Function "onedrive")
//
//  Entra nas pastas do OneDrive cadastradas no Kit da Marca de cada conta do Marketing, pega as
//  imagens NOVAS e cria os posts (com data → "Aguardando aprovação"; sem data → "Produção"), com a legenda da planilha Excel
//  (ou do .txt com o mesmo nome da imagem) e o rodapé padrão da conta. Só LÊ o OneDrive.
//
//  Rotas (https://<projeto>.supabase.co/functions/v1/onedrive):
//    GET  /callback  → retorno do "Conectar OneDrive" (login da Microsoft)
//    POST /cron      → a cada 15 min (pg_cron), com o cabeçalho x-cron-secret
//    POST /api       → ações do sistema (usuário logado): estado, link-conexao, desconectar,
//                      buscar, verificar-pasta, importar-existentes
//
//  Segredos (Edge Functions → Secrets):
//    MS_CLIENT_ID            → "ID do aplicativo (cliente)" do registro na Microsoft (Entra ID)
//    MS_CLIENT_SECRET        → "Valor" do segredo do cliente
//    MS_CLIENT_SECRET_EXPIRA → data de vencimento do segredo (AAAA-MM-DD) — o sistema avisa 30 dias antes
//    MS_TENANT               → opcional; padrão "consumers" (OneDrive pessoal)
//    APP_URL, CRON_SECRET    → os mesmos do robô do Instagram
//  SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem automaticamente.
//
//  IMPORTANTE: desligue "Verify JWT" nesta função (a Microsoft precisa acessar /callback).
//  As ações de /api conferem o login do usuário dentro do código.
// ════════════════════════════════════════════════════════════════════
import { createClient } from "npm:@supabase/supabase-js@2";
import { unzipSync, strFromU8 } from "npm:fflate@0.8.2";

const env = (k: string) => (Deno.env.get(k) || "").trim();
const SUPABASE_URL = env("SUPABASE_URL");
const SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const MS_CLIENT_ID = env("MS_CLIENT_ID");
const MS_CLIENT_SECRET = env("MS_CLIENT_SECRET");
const MS_SECRET_EXPIRA = env("MS_CLIENT_SECRET_EXPIRA");
const MS_TENANT = env("MS_TENANT") || "consumers";
const APP_URL = env("APP_URL").replace(/\/+$/, "");
const CRON_SECRET = env("CRON_SECRET");
const SIGN_SECRET = env("OD_SIGN_SECRET") || env("IG_SIGN_SECRET") || SERVICE_KEY;

const LOGIN = `https://login.microsoftonline.com/${MS_TENANT}/oauth2/v2.0`;
const GRAPH = "https://graph.microsoft.com/v1.0";
const ESCOPOS = "offline_access Files.Read User.Read";
const REDIRECT_URI = SUPABASE_URL + "/functions/v1/onedrive/callback";
const IG_ROW_ID = 24;
const ROBO = "☁️ Robô OneDrive";
const MAX_POR_RODADA = 25;          // imagens por rodada (o restante vai na próxima)
const MAX_BYTES = 30 * 1024 * 1024; // imagem maior que isso é ignorada
const MAX_JPEG_ORIGINAL = 8 * 1024 * 1024; // JPEG até 8 MB vai como está (limite do Instagram)
const LADO_JPEG = 1440;                   // demais formatos viram JPEG de até 1440 px (igual ao envio pela tela)
const MAX_CARROSSEL = 10;           // limite do Instagram

// deno-lint-ignore no-explicit-any
type Payload = any;
// deno-lint-ignore no-explicit-any
let db: any = SUPABASE_URL ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } }) : null;
/** só para os testes automáticos */
// deno-lint-ignore no-explicit-any
export function __usarBanco(fake: any) { db = fake; }

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Assinatura (HMAC) do "state" do login ────────────────────────────
const enc = new TextEncoder();
async function assinar(txt: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(SIGN_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(txt)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const b64url = (s: string) => btoa(String.fromCharCode(...enc.encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64url = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

// ════════════════════════════════════════════════════════════════════
//  PARTE 1 — regras puras (sem rede): nomes, planilha, legendas, posts
// ════════════════════════════════════════════════════════════════════
/** nome comparável: sem acento, sem extensão, minúsculo, espaços simples */
export function chaveNome(nome: string) {
  return String(nome || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\.[A-Za-z0-9]{1,5}$/, "").toLowerCase().replace(/[\s_]+/g, " ").trim();
}
const ehImagem = (it: Payload) => !!it?.file && /^image\/(jpeg|png|webp|heic|heif|gif)$/i.test(it.file.mimeType || "")
  && !/^[~.]/.test(it.name || "");
const ehPlanilha = (it: Payload) => !!it?.file && /\.xlsx$/i.test(it.name || "") && !/^[~.]/.test(it.name || "");
const ehTexto = (it: Payload) => !!it?.file && /\.txt$/i.test(it.name || "") && !/^[~.]/.test(it.name || "");

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const desEscapar = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTIDADES[e.toLowerCase()]);
/** texto de um <si>/<is>: junta os <t> (texto com formatação vem em vários pedaços) */
const textoDosT = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)].map((m) => desEscapar(m[1] || "")).join("");

/** Lê um .xlsx e devolve as linhas de todas as abas que têm a coluna "Imagem". Sem dependência de terceiros além do unzip. */
export function lerPlanilha(bytes: Uint8Array): Record<string, unknown>[] {
  const arq = unzipSync(bytes);
  const txt = (p: string) => (arq[p] ? strFromU8(arq[p]) : "");
  const compart = [...txt("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDosT(m[1]));
  const colNum = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  const linhas: Record<string, unknown>[] = [];
  const abas = Object.keys(arq).filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p)).sort();
  for (const aba of abas) {
    const grade: unknown[][] = [];
    for (const lm of txt(aba).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const lin: unknown[] = [];
      for (const cm of lm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const at = cm[1], corpo = cm[2] || "";
        const ref = (at.match(/\br="([A-Z]+\d+)"/) || [])[1];
        const tipo = (at.match(/\bt="(\w+)"/) || [])[1] || "n";
        const v = (corpo.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let val: unknown = null;
        if (tipo === "s") val = v != null ? compart[Number(v)] ?? "" : "";
        else if (tipo === "inlineStr") val = textoDosT((corpo.match(/<is>([\s\S]*?)<\/is>/) || [])[1] || "");
        else if (tipo === "str" || tipo === "e") val = v != null ? desEscapar(v) : "";
        else if (tipo === "b") val = v === "1";
        else val = v != null && v !== "" ? Number(v) : null;
        lin[ref ? colNum(ref) : lin.length] = val;
      }
      grade.push(lin);
    }
    const iCab = grade.findIndex((l) => l.some((c) => typeof c === "string" && chaveNome(c) === "imagem"));
    if (iCab < 0) continue;
    const cab = grade[iCab].map((c) => (typeof c === "string" ? chaveNome(c) : ""));
    for (const l of grade.slice(iCab + 1)) {
      const o: Record<string, unknown> = {};
      cab.forEach((h, i) => { if (h) o[h] = l[i]; });
      if (o.imagem != null && String(o.imagem).trim() !== "") linhas.push(o);
    }
  }
  return linhas;
}

/** Data da planilha → AAAA-MM-DD. Aceita número do Excel, 20/12/2026, 20/12 e 2026-12-20. */
export function dataDaCelula(v: unknown, hoje = new Date()): string {
  if (v == null || v === "") return "";
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v).trim().split(/\s+/)[0]; // "20/12/2026 18:00" → só a data
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (m) {
    const dia = Number(m[1]), mes = Number(m[2]);
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return "";
    let ano = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : hoje.getFullYear();
    if (!m[3] && new Date(ano, mes - 1, dia) < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 7)) ano++; // "05/01" em dezembro = ano que vem
    if (new Date(ano, mes - 1, dia).getMonth() !== mes - 1) return ""; // 31/02 não existe
    return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  }
  return "";
}
/** Hora da planilha → HH:MM. Aceita fração do Excel, 18:00, 18h, 18h30. */
export function horaDaCelula(v: unknown): string {
  if (v == null || v === "") return "";
  if (typeof v === "number") {
    const min = Math.round((v % 1) * 1440) % 1440;
    return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  }
  const m = String(v).trim().toLowerCase().match(/^(\d{1,2})\s*(?:[:h]\s*(\d{2})?)?\s*(?:min)?$/);
  if (!m) return "";
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h < 24 && mi < 60 ? `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}` : "";
}
const TIPOS = ["feed", "story", "reels", "carrossel"];
const tipoDaCelula = (v: unknown) => { const t = chaveNome(String(v || "")).replace("stories", "story").replace("carousel", "carrossel"); return TIPOS.includes(t) ? t : ""; };

/** Texto de .txt: UTF-8 (sem BOM); se não for UTF-8 válido, lê como Windows-1252 (Bloco de Notas antigo). */
export function lerTexto(bytes: Uint8Array) {
  let s: string;
  try { s = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { s = new TextDecoder("windows-1252").decode(bytes); }
  return s.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
}

export interface Legenda { legenda: string; hashtags: string; data: string; hora: string; tipo: string; origem: "txt" | "planilha" }
/** Monta o mapa nome→legenda: planilha primeiro, .txt por cima (o .txt é mais específico). */
export function mapaDeLegendas(linhas: Record<string, unknown>[], textos: { nome: string; texto: string }[]) {
  const mapa = new Map<string, Legenda>();
  for (const l of linhas) {
    mapa.set(chaveNome(String(l.imagem)), {
      legenda: String(l.legenda ?? "").replace(/\r\n?/g, "\n").trim(),
      hashtags: String(l.hashtags ?? "").trim(),
      data: dataDaCelula(l.data), hora: horaDaCelula(l.hora), tipo: tipoDaCelula(l.tipo), origem: "planilha",
    });
  }
  for (const t of textos) {
    const k = chaveNome(t.nome), antes = mapa.get(k);
    mapa.set(k, { legenda: t.texto, hashtags: antes?.hashtags || "", data: antes?.data || "", hora: antes?.hora || "", tipo: antes?.tipo || "", origem: "txt" });
  }
  return mapa;
}

const comRodape = (texto: string, rodape: string) => [String(texto || "").trim(), String(rodape || "").trim()].filter(Boolean).join("\n\n");
const quandoDe = (data: string, hora: string) => (data ? new Date(`${data}T${hora || "09:00"}:00-03:00`).toISOString() : "");
const ehStory = (w?: number, h?: number) => !!(w && h && Math.abs(w / h - 9 / 16) < 0.03);
const novoIdMidia = () => 1000000000 + Math.floor(Math.random() * 1000000000);
const novoIdPost = () => "od_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Cria o post (ou acrescenta ao carrossel do mesmo grupo ainda em produção/aprovação). Devolve a lista nova de posts.
 *  Regra do fluxo: só vai para Aprovação com data; sem data fica em Produção (sobe quando a data chegar). */
export function aplicarImportacao(posts: Payload[], conta: Payload, grupo: { chave: string; ehSubpasta: boolean; nomeGrupo: string },
  midias: Payload[], leg: Legenda | undefined, agora = new Date()): { posts: Payload[]; postId: string } {
  const existente = grupo.ehSubpasta ? posts.find((p) => p.od?.grupo === grupo.chave && ["producao", "aprovacao"].includes(p.status) && (p.midias || []).length < MAX_CARROSSEL) : null;
  if (existente) {
    const cabe = midias.slice(0, MAX_CARROSSEL - existente.midias.length);
    return { postId: existente.id, posts: posts.map((p) => p.id === existente.id
      ? { ...p, midias: [...p.midias, ...cabe], od: { ...p.od, itens: [...(p.od.itens || []), ...cabe.map((m) => m.odId)] } } : p) };
  }
  const tipo = leg?.tipo || (grupo.ehSubpasta ? "carrossel" : ehStory(midias[0]?.w, midias[0]?.h) ? "story" : "feed");
  const legenda = comRodape(leg?.legenda || "", conta.rodape || "");
  const hashtags = leg?.hashtags || conta.hashtagsPadrao || "";
  const data = leg?.data || "", hora = leg?.hora || "09:00";
  const iso = agora.toISOString();
  const post = {
    id: novoIdPost(), contaId: conta.id, tipo, status: data ? "aprovacao" : "producao", data, hora, quando: quandoDe(data, hora),
    legenda, hashtags, primeiroComentario: "", responsavelId: conta.respPadrao || "", midias, ajustes: [],
    notas: `Importado do OneDrive (${grupo.nomeGrupo}).`, criadoPor: ROBO, criadoEm: iso, editadoPor: ROBO, editadoEm: iso,
    origem: "onedrive", importAvisado: false,
    od: { grupo: grupo.chave, nomeGrupo: grupo.nomeGrupo, itens: midias.map((m) => m.odId), legendaAuto: legenda, hashtagsAuto: hashtags, semLegenda: !leg?.legenda },
  };
  return { postId: post.id, posts: [...posts, post] };
}

/** Planilha/.txt mudou depois: mexe só em posts do robô ainda em Produção/Aprovação. A legenda só se ninguém editou
 *  o texto; a data só se o post ainda está sem data — e aí ele sobe de Produção para Aprovação. */
export function atualizarLegendasTardias(posts: Payload[], conta: Payload, mapa: Map<string, Legenda>, nomesPorItem: Map<string, string>) {
  let n = 0;
  const novos = posts.map((p) => {
    if (p.origem !== "onedrive" || p.contaId !== conta.id || !["producao", "aprovacao"].includes(p.status) || !p.od) return p;
    const nomes = [p.od.nomeGrupo, ...(p.od.itens || []).map((id: string) => nomesPorItem.get(id))].filter(Boolean) as string[];
    const leg = nomes.map((nm) => mapa.get(chaveNome(nm))).find(Boolean);
    if (!leg) return p;
    const novaLeg = leg.legenda && p.legenda === p.od.legendaAuto ? comRodape(leg.legenda, conta.rodape || "") : null;
    const legOk = novaLeg != null && novaLeg !== p.legenda, dataOk = !p.data && !!leg.data;
    if (!legOk && !dataOk) return p;
    n++;
    const hashtagsOk = legOk && p.hashtags === p.od.hashtagsAuto && !!leg.hashtags;
    const hora = leg.hora || p.hora || "09:00";
    return {
      ...p, ...(legOk ? { legenda: novaLeg } : {}), ...(hashtagsOk ? { hashtags: leg.hashtags } : {}),
      ...(dataOk ? { data: leg.data, hora, quando: quandoDe(leg.data, hora), ...(p.status === "producao" ? { status: "aprovacao" } : {}) } : {}),
      editadoPor: ROBO, editadoEm: new Date().toISOString(),
      od: { ...p.od, ...(legOk ? { legendaAuto: novaLeg, semLegenda: false } : {}), hashtagsAuto: hashtagsOk ? leg.hashtags : p.od.hashtagsAuto },
    };
  });
  return { posts: novos, atualizados: n };
}

// ════════════════════════════════════════════════════════════════════
//  PARTE 2 — Microsoft (login e OneDrive)
// ════════════════════════════════════════════════════════════════════
async function lerConexao() {
  const { data, error } = await db.from("onedrive_conexao").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error("Tabela onedrive_conexao não encontrada — rode o SQL do robô do OneDrive. (" + error.message + ")");
  return data as Payload;
}
async function salvarConexao(campos: Payload) {
  const { error } = await db.from("onedrive_conexao").upsert({ id: 1, ...campos, atualizado_em: new Date().toISOString() });
  if (error) throw new Error("Não foi possível guardar a conexão do OneDrive: " + error.message);
}

async function trocarToken(params: Record<string, string>) {
  const r = await fetch(LOGIN + "/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: MS_CLIENT_ID, client_secret: MS_CLIENT_SECRET, scope: ESCOPOS, ...params }).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    const cod = String(j.error || r.status);
    if (cod === "invalid_grant" || cod === "interaction_required") throw new Error("A conexão com o OneDrive expirou ou foi removida. Clique em Conectar OneDrive de novo.");
    if (cod === "invalid_client") throw new Error("A Microsoft recusou o aplicativo (MS_CLIENT_ID/MS_CLIENT_SECRET). Confira os segredos — o segredo pode ter vencido.");
    throw new Error("A Microsoft recusou o login: " + (j.error_description || cod).split("\r\n")[0]);
  }
  return j as { access_token: string; refresh_token?: string; expires_in: number };
}

let _tokenMem: { token: string; ate: number } | null = null;
async function tokenAtual(): Promise<string> {
  if (_tokenMem && _tokenMem.ate > Date.now() + 60000) return _tokenMem.token;
  const c = await lerConexao();
  if (!c?.refresh_token) throw new Error("O OneDrive não está conectado.");
  if (c.access_token && c.expira_em && Date.parse(c.expira_em) > Date.now() + 120000) {
    _tokenMem = { token: c.access_token, ate: Date.parse(c.expira_em) };
    return c.access_token;
  }
  try {
    const j = await trocarToken({ grant_type: "refresh_token", refresh_token: c.refresh_token });
    const expira = new Date(Date.now() + (Number(j.expires_in) || 3600) * 1000).toISOString();
    await salvarConexao({ access_token: j.access_token, refresh_token: j.refresh_token || c.refresh_token, expira_em: expira, erro: "" });
    _tokenMem = { token: j.access_token, ate: Date.parse(expira) };
    return j.access_token;
  } catch (e) {
    await salvarConexao({ erro: (e as Error).message }).catch(() => {});
    throw e;
  }
}

/** GET no Graph (com 1 nova tentativa se a Microsoft pedir para esperar) */
async function graph(urlOuCaminho: string, bruto = false): Promise<Payload> {
  const url = urlOuCaminho.startsWith("http") ? urlOuCaminho : GRAPH + urlOuCaminho;
  for (let t = 0; t < 3; t++) {
    const r = await fetch(url, { headers: { Authorization: "Bearer " + (await tokenAtual()) } });
    if (r.status === 429 || r.status === 503) { await sleep(Math.min(10, Number(r.headers.get("retry-after")) || 2) * 1000); continue; }
    if (r.status === 401 && t === 0) { _tokenMem = null; await salvarConexao({ access_token: null, expira_em: null }).catch(() => {}); continue; }
    if (bruto) {
      if (!r.ok) throw new Error("OneDrive respondeu " + r.status + " ao baixar o arquivo.");
      return new Uint8Array(await r.arrayBuffer());
    }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 || j?.error?.code === "itemNotFound") throw new Error("Pasta ou arquivo não encontrado no OneDrive (foi apagado, movido ou o link mudou).");
    if (r.status === 403) throw new Error("Sem permissão para ler esta pasta no OneDrive.");
    if (!r.ok) throw new Error("OneDrive: " + (j?.error?.message || ("erro " + r.status)));
    return j;
  }
  throw new Error("O OneDrive está ocupado — tente de novo em alguns minutos.");
}

/** Link da pasta (copiado do OneDrive) → {driveId, itemId, nome} */
export async function resolverPasta(link: string) {
  const s = String(link || "").trim();
  if (!/^https:\/\/(1drv\.ms|onedrive\.live\.com|[a-z0-9-]+\.sharepoint\.com|[a-z0-9-]+-my\.sharepoint\.com)\//i.test(s)) {
    throw new Error("Cole o link da pasta copiado do OneDrive (Compartilhar → Copiar link).");
  }
  let item: Payload;
  const u = new URL(s);
  const id = u.searchParams.get("id") || u.searchParams.get("resid"), cid = u.searchParams.get("cid");
  if (id && cid && /onedrive\.live\.com/i.test(u.hostname)) item = await graph(`/drives/${encodeURIComponent(cid)}/items/${encodeURIComponent(id)}?$select=id,name,folder,parentReference`);
  else item = await graph(`/shares/u!${b64url(s)}/driveItem?$select=id,name,folder,parentReference`);
  if (!item?.folder) throw new Error("Este link é de um arquivo, não de uma pasta.");
  return { driveId: String(item.parentReference?.driveId || ""), itemId: String(item.id), nome: String(item.name || "") };
}

/** Percorre o "delta" da pasta (o que mudou desde a última vez). Devolve os itens e o próximo link. */
async function lerDelta(driveId: string, itemId: string, deltaLink: string | null) {
  let url = deltaLink || `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/delta?$select=id,name,file,folder,deleted,parentReference,image,size`;
  const itens: Payload[] = [];
  for (let paginas = 0; paginas < 200; paginas++) {
    const j = await graph(url);
    itens.push(...(j.value || []));
    if (j["@odata.nextLink"]) { url = j["@odata.nextLink"]; continue; }
    return { itens, proximo: String(j["@odata.deltaLink"] || "") };
  }
  throw new Error("Pasta grande demais para ler de uma vez.");
}

const filhos = async (driveId: string, itemId: string) => {
  const out: Payload[] = [];
  let url = `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/children?$select=id,name,file,folder,size&$top=200`;
  for (let i = 0; i < 50 && url; i++) { const j = await graph(url); out.push(...(j.value || [])); url = j["@odata.nextLink"] || ""; }
  return out;
};
const baixar = (driveId: string, itemId: string) => graph(`/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/content`, true) as Promise<Uint8Array>;

/** Lê as legendas atuais da pasta: as .xlsx da pasta principal + os .txt da pasta e das subpastas (até 30) */
async function legendasDaPasta(driveId: string, pastaId: string, avisos: string[]) {
  const raiz = await filhos(driveId, pastaId);
  const linhas: Record<string, unknown>[] = [];
  for (const p of raiz.filter(ehPlanilha)) {
    if ((p.size || 0) > 5 * 1024 * 1024) { avisos.push(`A planilha "${p.name}" passa de 5 MB e foi ignorada.`); continue; }
    try { linhas.push(...lerPlanilha(await baixar(driveId, p.id))); }
    catch (_) { avisos.push(`Não consegui ler a planilha "${p.name}" (está aberta ou corrompida?).`); }
  }
  const textos: { nome: string; texto: string }[] = [];
  const nomesNaPasta = new Set(raiz.filter((x) => !x.folder).map((x) => chaveNome(x.name)));
  for (const sub of raiz.filter((x) => x.folder)) nomesNaPasta.add(chaveNome(sub.name));
  const listas: Payload[][] = [raiz];
  const nomesSub = new Map<string, string>();
  for (const sub of raiz.filter((x) => x.folder).slice(0, 30)) {
    nomesSub.set(String(sub.id), String(sub.name));
    const fs = await filhos(driveId, sub.id).catch(() => []);
    listas.push(fs);
    fs.filter((x: Payload) => !x.folder).forEach((x: Payload) => nomesNaPasta.add(chaveNome(x.name)));
  }
  for (const it of listas.flat().filter(ehTexto)) {
    if ((it.size || 0) > 64 * 1024) continue;
    try { textos.push({ nome: it.name, texto: lerTexto(await baixar(driveId, it.id)) }); } catch (_) { /* ignora .txt ilegível */ }
  }
  return { mapa: mapaDeLegendas(linhas, textos), linhas, nomesNaPasta, nomesSub };
}

// ════════════════════════════════════════════════════════════════════
//  PARTE 3 — rodada do robô
// ════════════════════════════════════════════════════════════════════
async function lerMarketing(): Promise<Payload> {
  const { data, error } = await db.from("app_data").select("payload").eq("id", IG_ROW_ID).maybeSingle();
  if (error) throw error;
  return data?.payload || { contas: [], posts: [] };
}
/** grava na linha 24 com a mesma regra do sistema (compara _savedAt; se alguém gravou, relê e refaz) */
async function gravarMarketing(mut: (p: Payload) => Payload): Promise<Payload> {
  for (let t = 0; t < 8; t++) {
    const { data: row, error } = await db.from("app_data").select("payload").eq("id", IG_ROW_ID).maybeSingle();
    if (error) throw error;
    const remoto = row?.payload || null;
    const base = remoto ? structuredClone(remoto) : { contas: [], posts: [] };
    if (!Array.isArray(base.posts)) base.posts = [];
    if (!Array.isArray(base.contas)) base.contas = [];
    const final = mut(base);
    const ts = Math.max(Date.now(), ((remoto && remoto._savedAt) || 0) + 1);
    final._savedAt = ts; final._t = ts;
    if (!remoto || remoto._savedAt == null) {
      const { error: e } = await db.from("app_data").upsert({ id: IG_ROW_ID, payload: final });
      if (e) throw e;
      return final;
    }
    const { data: upd, error: e2 } = await db.from("app_data").update({ payload: final })
      .eq("id", IG_ROW_ID).eq("payload->>_savedAt", String(remoto._savedAt)).select("id");
    if (e2) throw e2;
    if (upd && upd.length > 0) return final;
    await sleep(150 + Math.random() * 300);
  }
  throw new Error("Muitas gravações ao mesmo tempo no Marketing — tente de novo.");
}

/** reserva o item (evita importar 2x se duas rodadas acontecerem juntas). true = é meu. */
async function reservar(itemId: string, contaId: string, nome: string) {
  const { data, error } = await db.from("onedrive_importados")
    .upsert({ item_id: itemId, conta_id: contaId, nome }, { onConflict: "item_id", ignoreDuplicates: true }).select("item_id");
  if (error) throw error;
  return (data || []).length > 0;
}
const liberar = (ids: string[]) => ids.length ? db.from("onedrive_importados").delete().in("item_id", ids) : Promise.resolve();

async function guardarNoStorage(caminho: string, bytes: Uint8Array, tipo: string) {
  const { error } = await db.storage.from("instagram").upload(caminho, bytes, { contentType: tipo, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error("Storage: " + error.message);
  return db.storage.from("instagram").getPublicUrl(caminho).data.publicUrl as string;
}

/** O Instagram só publica fotos em JPEG. PNG/WEBP/HEIC/GIF (ou JPEG acima de 8 MB) viram JPEG de até 1440 px,
 *  gerado pelo próprio OneDrive. Devolve null se o OneDrive não conseguir converter. */
async function jpegDoOneDrive(driveId: string, it: Payload): Promise<{ bytes: Uint8Array; w: number; h: number } | null> {
  try {
    const sel = `c${LADO_JPEG}x${LADO_JPEG}`;
    const th = await graph(`/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(it.id)}/thumbnails?select=${sel}`);
    const v = th?.value?.[0]?.[sel];
    if (!v?.url) return null;
    const r = await fetch(v.url);
    if (!r.ok) return null;
    return { bytes: new Uint8Array(await r.arrayBuffer()), w: Number(v.width) || 0, h: Number(v.height) || 0 };
  } catch (_) { return null; }
}

/** baixa a imagem (em JPEG) + miniatura do OneDrive e devolve a mídia no formato do sistema */
async function importarImagem(driveId: string, it: Payload, avisos: string[]): Promise<Payload> {
  if ((it.size || 0) > MAX_BYTES) throw new Error(`"${it.name}" tem ${(it.size / 1048576).toFixed(1)} MB (máximo ${MAX_BYTES / 1048576} MB).`);
  const seguro = String(it.id).replace(/[^A-Za-z0-9_-]/g, "_");
  const ehJpeg = /^image\/jpe?g$/i.test(it.file?.mimeType || "");
  let bytes: Uint8Array, ext = "jpg", tipo = "image/jpeg", w = it.image?.width || 0, h = it.image?.height || 0, nome = String(it.name);
  const conv = ehJpeg && (it.size || 0) <= MAX_JPEG_ORIGINAL ? null : await jpegDoOneDrive(driveId, it);
  if (conv) {
    bytes = conv.bytes; if (conv.w && conv.h) { w = conv.w; h = conv.h; }
    nome = nome.replace(/\.[A-Za-z0-9]{2,5}$/, "") + ".jpg";
  } else {
    bytes = await baixar(driveId, it.id);
    if (!ehJpeg) {
      ext = (nome.match(/\.([A-Za-z0-9]{2,5})$/) || [])[1]?.toLowerCase() || "img"; tipo = it.file?.mimeType || "application/octet-stream";
      avisos.push(`"${nome}" ficou no formato original (${ext.toUpperCase()}) — o Instagram só publica JPEG; converta antes de agendar.`);
    }
  }
  const url = await guardarNoStorage(`onedrive/${seguro}.${ext}`, bytes, tipo);
  let thumb = url;
  try {
    const th = await graph(`/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(it.id)}/thumbnails?select=medium`);
    const med = th?.value?.[0]?.medium;
    if (med?.url) {
      const r = await fetch(med.url);
      if (r.ok) thumb = await guardarNoStorage(`miniaturas/od-${seguro}.jpg`, new Uint8Array(await r.arrayBuffer()), "image/jpeg");
      if (!w && med.width && med.height) { w = med.width; h = med.height; }
    }
  } catch (_) { /* sem miniatura: usa a própria imagem */ }
  return { id: novoIdMidia(), tipo: "img", thumb, nome, url, storage: `onedrive/${seguro}.${ext}`, w, h, odId: String(it.id) };
}

export async function rodada(motivo: string, limiteMs = 120000) {
  const t0 = Date.now();
  const resultado: Payload = { quando: new Date().toISOString(), motivo, importados: 0, atualizados: 0, pastas: 0, avisos: [] as string[], erros: [] as string[], pendente: false };
  const con = await lerConexao();
  if (!con?.refresh_token) { resultado.erros.push("OneDrive não conectado."); return resultado; }
  const mk = await lerMarketing();
  const contas = (mk.contas || []).filter((c: Payload) => c.ativa !== false && c.onedrive?.itemId && c.onedrive?.driveId);
  const { data: estados } = await db.from("onedrive_pastas").select("*");
  const estadoDe = new Map((estados || []).map((e: Payload) => [e.pasta_id, e]));

  for (const conta of contas) {
    if (Date.now() - t0 > limiteMs) { resultado.pendente = true; break; }
    const { driveId, itemId: pastaId, nome: nomePasta } = conta.onedrive;
    const nomeConta = conta.nome || conta.usuario || "conta";
    const est: Payload = estadoDe.get(pastaId) || null;
    resultado.pastas++;
    try {
      const primeira = !est?.delta_link;
      const { itens, proximo } = await lerDelta(driveId, pastaId, est?.delta_link || null);
      // 1ª leitura da pasta: só marca o ponto de partida (não importa o que já existia), salvo pedido explícito
      if (primeira && !est?.importar_existentes) {
        await db.from("onedrive_pastas").upsert({ pasta_id: pastaId, drive_id: driveId, conta_id: conta.id, delta_link: proximo, ultimo_erro: "", atualizado_em: new Date().toISOString() });
        continue;
      }
      const vivos = itens.filter((x) => !x.deleted);
      const imagens = vivos.filter(ehImagem);
      const mudouLegenda = vivos.some((x) => ehPlanilha(x) || ehTexto(x));
      const { data: ja } = imagens.length
        ? await db.from("onedrive_importados").select("item_id").in("item_id", imagens.map((x) => String(x.id)))
        : { data: [] };
      const jaFeitos = new Set((ja || []).map((x: Payload) => x.item_id));
      const novas = imagens.filter((x) => !jaFeitos.has(String(x.id)));
      const lote = novas.slice(0, MAX_POR_RODADA);
      const sobrou = novas.length > lote.length;

      if (!lote.length && !mudouLegenda) {
        await db.from("onedrive_pastas").upsert({ pasta_id: pastaId, drive_id: driveId, conta_id: conta.id, delta_link: proximo, importar_existentes: false, ultimo_erro: "", atualizado_em: new Date().toISOString() });
        continue;
      }
      const { mapa, linhas, nomesNaPasta, nomesSub } = await legendasDaPasta(driveId, pastaId, resultado.avisos);
      vivos.filter((x) => x.folder).forEach((x) => nomesSub.set(String(x.id), String(x.name)));

      // importa (reserva → baixa → guarda); agrupa por subpasta (carrossel)
      const grupos = new Map<string, { chave: string; ehSubpasta: boolean; nomeGrupo: string; midias: Payload[]; ids: string[] }>();
      const reservados: string[] = [];
      for (const it of lote.sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR", { numeric: true }))) {
        if (Date.now() - t0 > limiteMs) { resultado.pendente = true; break; }
        const id = String(it.id);
        if (!(await reservar(id, conta.id, it.name))) continue; // outra rodada pegou
        reservados.push(id);
        try {
          const m = await importarImagem(driveId, it, resultado.avisos);
          const pai = String(it.parentReference?.id || pastaId), ehSub = pai !== pastaId;
          const chave = ehSub ? "sub:" + pai : "img:" + id;
          if (ehSub && !nomesSub.has(pai)) { // subpasta mais funda: pergunta o nome uma vez
            const info = await graph(`/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(pai)}?$select=name`).catch(() => null);
            nomesSub.set(pai, String(info?.name || it.parentReference?.name || "subpasta"));
          }
          const nomeGrupo = ehSub ? nomesSub.get(pai)! : String(it.name);
          if (!grupos.has(chave)) grupos.set(chave, { chave, ehSubpasta: ehSub, nomeGrupo, midias: [], ids: [] });
          grupos.get(chave)!.midias.push(m); grupos.get(chave)!.ids.push(id);
        } catch (e) {
          await liberar([id]); reservados.splice(reservados.indexOf(id), 1);
          resultado.avisos.push(`${nomeConta}: ${(e as Error).message}`);
        }
      }

      // grava os posts (e as legendas tardias) numa só gravação
      const nomesPorItem = new Map<string, string>(vivos.map((x) => [String(x.id), String(x.name)]));
      const criados: { postId: string; ids: string[] }[] = [];
      try {
        let atualizados = 0;
        await gravarMarketing((d) => {
          criados.length = 0;
          const c = d.contas.find((x: Payload) => x.id === conta.id) || conta;
          let posts = d.posts;
          for (const g of grupos.values()) {
            const leg = (g.ehSubpasta ? mapa.get(chaveNome(g.nomeGrupo)) : undefined) || mapa.get(chaveNome(g.midias[0].nome));
            const r = aplicarImportacao(posts, c, g, g.midias, leg);
            posts = r.posts;
            criados.push({ postId: r.postId, ids: g.ids });
          }
          if (mudouLegenda) { const r2 = atualizarLegendasTardias(posts, c, mapa, nomesPorItem); posts = r2.posts; atualizados = r2.atualizados; }
          return { ...d, posts };
        });
        resultado.atualizados += atualizados;
      } catch (e) {
        await liberar(reservados); // nada foi gravado: libera para tentar de novo na próxima rodada
        throw e;
      }
      for (const c of criados) await db.from("onedrive_importados").update({ post_id: c.postId }).in("item_id", c.ids);
      resultado.importados += criados.reduce((n, c) => n + c.ids.length, 0);

      // avisos úteis: linha da planilha sem imagem com aquele nome
      const semImagem = linhas.map((l) => String(l.imagem)).filter((nm) => !nomesNaPasta.has(chaveNome(nm)));
      if (semImagem.length) resultado.avisos.push(`${nomeConta}: planilha cita imagem que não está na pasta — ${semImagem.slice(0, 5).join(", ")}${semImagem.length > 5 ? "…" : ""}`);

      // só avança o "ponto de leitura" quando tudo deste lote foi processado
      const tudo = !sobrou && !resultado.pendente;
      await db.from("onedrive_pastas").upsert({
        pasta_id: pastaId, drive_id: driveId, conta_id: conta.id, ...(tudo ? { delta_link: proximo, importar_existentes: false } : {}),
        ultimo_erro: "", atualizado_em: new Date().toISOString(),
      });
      if (!tudo) resultado.pendente = true;
    } catch (e) {
      const msg = `${nomeConta} (${nomePasta || "pasta"}): ${(e as Error).message}`;
      resultado.erros.push(msg);
      await db.from("onedrive_pastas").upsert({ pasta_id: pastaId, drive_id: driveId, conta_id: conta.id, ultimo_erro: (e as Error).message, atualizado_em: new Date().toISOString() });
    }
  }
  await salvarConexao({ ultima_rodada: resultado.quando, ultimo_resultado: resultado }).catch(() => {});
  return resultado;
}

// ════════════════════════════════════════════════════════════════════
//  PARTE 4 — login do usuário do sistema, conexão e rotas
// ════════════════════════════════════════════════════════════════════
/** Só login seguro (Supabase Auth). Administrador = dono (sem cadastro de colaborador) ou colaborador com nível admin. */
async function usuarioDe(req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt || jwt === env("SUPABASE_ANON_KEY")) return null;
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data?.user) return null;
  const u = data.user;
  const { data: row } = await db.from("app_data").select("collaborators:payload->collaborators").eq("id", 1).maybeSingle();
  const lista: Payload[] = Array.isArray(row?.collaborators) ? row.collaborators : [];
  const meu = lista.find((c) => c.email && u.email && String(c.email).toLowerCase() === String(u.email).toLowerCase());
  const ehColab = !!u.user_metadata?.collabId;
  const admin = ehColab ? meu?.accessLevel === "admin" : (!meu || meu.accessLevel === "admin");
  return { id: u.id, nome: meu?.name || u.user_metadata?.name || (u.email || "").split("@")[0], admin };
}

function voltarParaApp(q: Record<string, string>) {
  const destino = (APP_URL || "/") + "/?" + new URLSearchParams(q).toString();
  return new Response(null, { status: 302, headers: { Location: destino } });
}

async function linkConexao(userId: string) {
  const st = b64url(JSON.stringify({ u: userId, e: Date.now() + 10 * 60000, n: crypto.randomUUID().slice(0, 8) }));
  const state = st + "." + (await assinar("od:" + st));
  const q = new URLSearchParams({ client_id: MS_CLIENT_ID, response_type: "code", redirect_uri: REDIRECT_URI, response_mode: "query", scope: ESCOPOS, state, prompt: "select_account" });
  return LOGIN + "/authorize?" + q.toString();
}

async function callback(url: URL) {
  const erro = url.searchParams.get("error");
  if (erro) return voltarParaApp({ od_conexao: erro === "access_denied" ? "negado" : "erro", m: (url.searchParams.get("error_description") || "").split("\r\n")[0].slice(0, 200) });
  const code = url.searchParams.get("code") || "", state = url.searchParams.get("state") || "";
  const [st, sig] = state.split(".");
  if (!st || !sig || !iguais(sig, await assinar("od:" + st))) return voltarParaApp({ od_conexao: "erro", m: "Link de conexão inválido." });
  let dados: Payload;
  try { dados = JSON.parse(deb64url(st)); } catch { return voltarParaApp({ od_conexao: "erro", m: "Link de conexão inválido." }); }
  if (Date.now() > dados.e) return voltarParaApp({ od_conexao: "erro", m: "Este link de conexão expirou. Clique em Conectar de novo." });
  try {
    const j = await trocarToken({ grant_type: "authorization_code", code, redirect_uri: REDIRECT_URI });
    if (!j.refresh_token) throw new Error("A Microsoft não liberou o acesso contínuo (offline_access). Tente conectar de novo.");
    const eu = await (await fetch(GRAPH + "/me?$select=displayName,userPrincipalName,mail", { headers: { Authorization: "Bearer " + j.access_token } })).json().catch(() => ({}));
    await salvarConexao({
      refresh_token: j.refresh_token, access_token: j.access_token, expira_em: new Date(Date.now() + (Number(j.expires_in) || 3600) * 1000).toISOString(),
      conta_email: eu.mail || eu.userPrincipalName || "", conta_nome: eu.displayName || "", conectado_em: new Date().toISOString(), conectado_por: dados.u, erro: "",
    });
    _tokenMem = null;
    return voltarParaApp({ od_conexao: "ok", u: eu.mail || eu.userPrincipalName || "" });
  } catch (e) {
    return voltarParaApp({ od_conexao: "erro", m: (e as Error).message.slice(0, 200) });
  }
}

async function api(req: Request) {
  const user = await usuarioDe(req);
  if (!user) return json({ ok: false, erro: "Faça login no sistema novamente (o robô do OneDrive exige o login seguro)." }, 401);
  const body = await req.json().catch(() => ({}));
  const acao = String(body.acao || "");
  const configurado = !!(MS_CLIENT_ID && MS_CLIENT_SECRET);

  if (acao === "estado") {
    let c: Payload = null, tabela = true;
    try { c = await lerConexao(); } catch { tabela = false; }
    const { data: pastas } = tabela ? await db.from("onedrive_pastas").select("pasta_id,conta_id,ultimo_erro,atualizado_em,importar_existentes") : { data: [] };
    const diasSegredo = MS_SECRET_EXPIRA ? Math.floor((Date.parse(MS_SECRET_EXPIRA + "T00:00:00Z") - Date.now()) / 86400000) : null;
    return json({
      ok: true, versao: 1, configurado, tabela, cronSecret: !!CRON_SECRET, redirectUri: REDIRECT_URI, admin: user.admin, diasSegredo,
      conectado: !!c?.refresh_token, email: c?.conta_email || "", nome: c?.conta_nome || "", erro: c?.erro || "",
      ultimaRodada: c?.ultima_rodada || null, ultimoResultado: c?.ultimo_resultado || null, pastas: pastas || [],
    });
  }
  if (!configurado) return json({ ok: false, erro: "Faltam os segredos MS_CLIENT_ID e MS_CLIENT_SECRET na função do robô do OneDrive." });

  if (acao === "link-conexao") {
    if (!user.admin) return json({ ok: false, erro: "Só o administrador conecta o OneDrive." }, 403);
    return json({ ok: true, url: await linkConexao(user.id) });
  }
  if (acao === "desconectar") {
    if (!user.admin) return json({ ok: false, erro: "Só o administrador desconecta o OneDrive." }, 403);
    await salvarConexao({ refresh_token: null, access_token: null, expira_em: null, conta_email: "", conta_nome: "", erro: "" });
    _tokenMem = null;
    return json({ ok: true });
  }
  if (acao === "verificar-pasta") {
    if (!user.admin) return json({ ok: false, erro: "Só o administrador cadastra a pasta do OneDrive." }, 403);
    let p: { driveId: string; itemId: string; nome: string }, proximo: string;
    try {
      p = await resolverPasta(String(body.link || ""));
      // marca o ponto de partida já agora: só entra o que for colocado na pasta daqui em diante
      ({ proximo } = await lerDelta(p.driveId, p.itemId, null));
    } catch (e) { return json({ ok: false, erro: (e as Error).message }); }
    await db.from("onedrive_pastas").upsert({ pasta_id: p.itemId, drive_id: p.driveId, conta_id: String(body.contaId || ""), delta_link: proximo, importar_existentes: false, ultimo_erro: "", atualizado_em: new Date().toISOString() });
    return json({ ok: true, pasta: p });
  }
  if (acao === "importar-existentes") {
    if (!user.admin) return json({ ok: false, erro: "Só o administrador pode importar as imagens antigas." }, 403);
    const { error } = await db.from("onedrive_pastas").update({ delta_link: null, importar_existentes: true }).eq("pasta_id", String(body.pastaId || ""));
    if (error) return json({ ok: false, erro: error.message });
    return json({ ok: true });
  }
  if (acao === "buscar") return json({ ok: true, resultado: await rodada("manual: " + user.nome, 110000) });
  return json({ ok: false, erro: "Ação desconhecida." }, 400);
}

export async function rotear(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const rota = url.pathname.replace(/^.*\/onedrive/, "") || "/";
  try {
    if (req.method === "GET" && rota.startsWith("/callback")) return await callback(url);
    if (req.method === "POST" && rota.startsWith("/cron")) {
      if (!CRON_SECRET || !iguais(req.headers.get("x-cron-secret") || "", CRON_SECRET)) return json({ ok: false, erro: "não autorizado" }, 401);
      return json({ ok: true, ...(await rodada("automático")) });
    }
    if (req.method === "POST" && (rota.startsWith("/api") || rota === "/")) return await api(req);
    return json({ ok: false, erro: "rota não encontrada" }, 404);
  } catch (e) {
    console.error(e);
    return json({ ok: false, erro: (e as Error)?.message || "erro interno" }, 500);
  }
}

if (!Deno.env.get("ONEDRIVE_TESTE")) Deno.serve(rotear);
