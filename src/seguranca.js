// Chaves derivadas do segredo CHAVE_SEGURANCA (Cloudflare → Worker → Configurações → Variáveis e segredos).
// Sem o segredo, o sistema continua funcionando como antes (chave de sessão no banco e tokens sem cifra).
const enc = new TextEncoder();
const PREFIXO = "enc1:";
const cache = new Map();

export const temChaveSeguranca = (env) => typeof env.CHAVE_SEGURANCA === "string" && env.CHAVE_SEGURANCA.length >= 32;

// HKDF: uma chave diferente para cada uso, todas vindas do mesmo segredo
async function derivar(env, uso, alg, usos) {
  const id = uso + "|" + env.CHAVE_SEGURANCA;
  if (cache.has(id)) return cache.get(id);
  const base = await crypto.subtle.importKey("raw", enc.encode(env.CHAVE_SEGURANCA), "HKDF", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("menu-digital"), info: enc.encode(uso) }, base, alg, false, usos);
  cache.set(id, k);
  return k;
}

export const chaveSessaoSegredo = (env) => derivar(env, "sessao", { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign"]);
const chaveDados = (env) => derivar(env, "dados", { name: "AES-GCM", length: 256 }, ["encrypt", "decrypt"]);

const b64 = (u8) => btoa(String.fromCharCode(...u8));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const cifrado = (v) => typeof v === "string" && v.startsWith(PREFIXO);

// Cifra um texto (AES-GCM, IV aleatório). Sem o segredo, devolve o texto como está.
export async function cifrar(env, texto) {
  if (!texto || cifrado(texto) || !temChaveSeguranca(env)) return texto || "";
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveDados(env), enc.encode(texto)));
  return PREFIXO + b64(iv) + ":" + b64(ct);
}

// Decifra. Texto antigo (sem cifra) passa direto. Se o segredo mudou ou sumiu, devolve "" (a loja cola o token de novo).
export async function decifrar(env, valor) {
  if (!cifrado(valor)) return valor || "";
  if (!temChaveSeguranca(env)) { console.error("seguranca: token cifrado, mas o segredo CHAVE_SEGURANCA não está configurado"); return ""; }
  try {
    const [iv, ct] = valor.slice(PREFIXO.length).split(":");
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(iv) }, await chaveDados(env), deB64(ct)));
  } catch {
    console.error("seguranca: não foi possível decifrar um token (o segredo CHAVE_SEGURANCA mudou?)");
    return "";
  }
}
