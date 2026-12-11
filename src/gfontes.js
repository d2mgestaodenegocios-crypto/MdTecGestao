// Fontes do Google Fonts servidas pela própria plataforma.
// O navegador do visitante só fala com este site: quem busca o arquivo no Google é o servidor (Cloudflare),
// então o endereço IP de quem visita a loja nunca chega ao Google. As fontes são de licença livre (SIL OFL / Apache 2.0).
import { FONTES } from "./fontes.js";
import { MODELOS } from "./modelos.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const FIXAS = ["Lexend", "Instrument Sans", "Kaushan Script", "Figtree"];
let PERMITIDAS = null;
function permitidas() {
  if (PERMITIDAS) return PERMITIDAS;
  PERMITIDAS = new Set([...FIXAS, ...FONTES.map((f) => f.nome)]);
  for (const m of MODELOS) {
    PERMITIDAS.add(m.fontes.titulo); PERMITIDAS.add(m.fontes.texto);
    for (const x of String(m.fontes.gf || "").split("&family=")) PERMITIDAS.add(decodeURIComponent(x.split(":")[0].replace(/\+/g, " ")));
  }
  return PERMITIDAS;
}
const memoria = new Map(); // cache rápido dentro do mesmo processo
async function guardado(env, chave, buscar, ttl) {
  if (memoria.has(chave)) return memoria.get(chave);
  let v = null;
  if (env.FOTOS) { try { const r = await env.FOTOS.getWithMetadata(chave, { type: "arrayBuffer" }); if (r.value) v = { corpo: r.value, tipo: (r.metadata && r.metadata.tipo) || "" }; } catch {} }
  if (!v) {
    v = await buscar();
    if (!v) return null;
    if (env.FOTOS) { try { await env.FOTOS.put(chave, v.corpo, { metadata: { tipo: v.tipo }, ...(ttl ? { expirationTtl: ttl } : {}) }); } catch {} }
  }
  if (memoria.size > 300) memoria.clear();
  memoria.set(chave, v);
  return v;
}
async function sha(t) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40); }
const nao = (t, s = 404) => new Response(t, { status: s, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function rotaFontes(req, env, ctx, url) {
  const p = url.pathname;
  if (p === "/gf/css2") {
    // Só famílias da lista da plataforma: não é um proxy aberto
    const q = url.searchParams, fams = q.getAll("family");
    if (!fams.length || fams.length > 120) return nao("Fonte inválida", 400);
    const lista = permitidas();
    for (const f of fams) if (!lista.has(f.split(":")[0])) return nao("Fonte não permitida", 400);
    for (const k of q.keys()) if (!["family", "display", "text"].includes(k)) return nao("Parâmetro inválido", 400);
    const busca = new URLSearchParams();
    for (const f of fams) busca.append("family", f);
    busca.set("display", q.get("display") || "swap");
    if (q.get("text")) busca.set("text", q.get("text").slice(0, 400));
    const qs = busca.toString();
    const v = await guardado(env, "gf:css:" + (await sha(qs)), async () => {
      let r; try { r = await fetch("https://fonts.googleapis.com/css2?" + qs, { headers: { "user-agent": UA } }); } catch { return null; }
      if (!r.ok) return null;
      const css = (await r.text()).replace(/https:\/\/fonts\.gstatic\.com\//g, "/gf/");
      return { corpo: new TextEncoder().encode(css).buffer, tipo: "text/css; charset=utf-8" };
    }, 7 * 86400);
    if (!v) return nao("Fonte indisponível", 502);
    return new Response(v.corpo, { headers: { "content-type": "text/css; charset=utf-8", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  }
  // Arquivos das fontes: só os caminhos que o Google usa
  const resto = p.slice(4) + url.search;
  if (!/^s\/[a-z0-9]+\/v\d+\/[A-Za-z0-9_-]+\.(woff2|woff|ttf)$/.test(resto) && !/^l\/font\?[A-Za-z0-9_=&.%-]{1,600}$/.test(resto)) return nao("Não encontrado");
  const v = await guardado(env, "gf:f:" + resto, async () => {
    let r; try { r = await fetch("https://fonts.gstatic.com/" + resto, { headers: { "user-agent": UA } }); } catch { return null; }
    if (!r.ok) return null;
    return { corpo: await r.arrayBuffer(), tipo: r.headers.get("content-type") || "font/woff2" };
  }, 0);
  if (!v) return nao("Fonte indisponível", 502);
  return new Response(v.corpo, { headers: { "content-type": v.tipo, "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*", "x-content-type-options": "nosniff" } });
}
