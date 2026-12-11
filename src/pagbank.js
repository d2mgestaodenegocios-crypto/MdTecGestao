// PagBank (PagSeguro): Checkout PagBank, a página segura onde o cliente escolhe PIX ou cartão.
// Usa o checkout (e não a criação direta de pedido) porque assim o PagBank pede o CPF e os dados do pagador
// na página dele, e o cardápio continua sem pedir documento ao cliente.
// Cada loja recebe na conta dela (token colado na aba Pagamento online). O aviso do PagBank nunca é confiado
// sozinho: o servidor consulta o pedido no PagBank com o token da loja e confere a referência e o valor.

import { isoMP } from "./mercadopago.js";

const base = (teste) => (teste ? "https://sandbox.api.pagseguro.com" : "https://api.pagseguro.com");
const cent = (v) => Math.round(Number(v) * 100);
export const tokenPBOk = (t) => /^[\w-]{30,}$/.test(String(t || ""));

function explicar(j, status) {
  const e = j && Array.isArray(j.error_messages) && j.error_messages[0];
  const msg = e ? String(e.description || e.code || "") + (e.parameter_name ? ` (${e.parameter_name})` : "") : String((j && (j.message || j.error)) || "");
  if (status === 401 || /unauthorized|invalid.*token/i.test(msg)) return "Token do PagBank inválido. Gere um token novo no PagBank e cole de novo (confira também se marcou o ambiente certo: teste ou produção).";
  if (status === 403) return "O PagBank recusou o acesso. Confira se a conta está liberada para vender (cadastro e documentos em dia).";
  if (status === 429) return "Muitas tentativas seguidas no PagBank. Espere um minuto e tente de novo.";
  return `O PagBank recusou (${status}): ${(msg || "erro sem detalhe").slice(0, 160)}`;
}

export async function chamarPB(cfg, metodo, caminho, corpo, idem) {
  const h = { authorization: "Bearer " + cfg.token, "content-type": "application/json", accept: "application/json" };
  if (idem) h["x-idempotency-key"] = idem;
  let r;
  try {
    r = await fetch(base(cfg.teste) + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    return { ok: false, status: 0, erro: "O PagBank não respondeu. Tente de novo em instantes." };
  }
  const j = await r.json().catch(() => null);
  return r.ok ? { ok: true, status: r.status, j } : { ok: false, status: r.status, j, erro: explicar(j, r.status) };
}

// O PagBank não tem uma consulta "quem sou eu": consultar um pedido que não existe responde 401 com token
// inválido e 404/400 com token válido.
export async function contaPB(cfg) {
  if (!tokenPBOk(cfg.token)) return { ok: false, erro: "Cole o token do PagBank (uma sequência longa de letras, números e traços)." };
  const r = await chamarPB(cfg, "GET", "/orders/ORDE_00000000-0000-0000-0000-000000000000");
  if (r.status === 401 || r.status === 403) return { ok: false, erro: explicar(r.j, r.status) };
  if (r.status === 0) return r;
  return { ok: true };
}

const avisoOk = (u) => { try { const x = new URL(u); return x.protocol === "https:" && !/^(localhost|127\.)/.test(x.hostname); } catch { return false; } };

export async function criarCheckoutPB(cfg, { valor, titulo, ref, aviso, voltar, minutos = 60, parcelas = 1 }) {
  const corpo = {
    reference_id: ref, expiration_date: isoMP(Date.now() + minutos * 60000), customer_modifiable: true,
    items: [{ reference_id: ref.slice(0, 64), name: String(titulo).slice(0, 64), quantity: 1, unit_amount: cent(valor) }],
    payment_methods: [{ type: "PIX" }, { type: "CREDIT_CARD" }, { type: "DEBIT_CARD" }],
    payment_methods_configs: [{ type: "CREDIT_CARD", config_options: [{ option: "INSTALLMENTS_LIMIT", value: String(Math.max(1, Math.min(12, parcelas | 0))) }] }],
  };
  if (avisoOk(voltar)) { corpo.redirect_url = voltar; corpo.return_url = voltar; }
  if (avisoOk(aviso)) { corpo.notification_urls = [aviso]; corpo.payment_notification_urls = [aviso]; }
  const r = await chamarPB(cfg, "POST", "/checkouts", corpo, ref + ":chk");
  if (!r.ok) return r;
  const pay = (r.j.links || []).find((l) => l.rel === "PAY");
  if (!pay || !pay.href) return { ok: false, erro: "O PagBank não devolveu o link de pagamento." };
  return { ok: true, id: String(r.j.id), link: pay.href };
}

// Resume um pedido do PagBank no mesmo formato usado para o Mercado Pago
function resumo(o) {
  const cs = Array.isArray(o.charges) ? o.charges : [];
  const paga = cs.find((c) => c.status === "PAID");
  const c = paga || cs[cs.length - 1] || {};
  const st = paga ? "approved" : ["DECLINED", "CANCELED"].includes(c.status) ? "cancelled" : "pending";
  return { id: String(o.id), charge: c.id ? String(c.id) : null, status: st, valor: paga ? (Number(paga.amount && paga.amount.value) || 0) / 100 : 0,
    ref: o.reference_id || "", metodo: (c.payment_method && c.payment_method.type) || "", pago_em: (paga && paga.paid_at) || null };
}
export async function pedidoPB(cfg, id) {
  if (!/^ORDE_[\w-]{10,60}$/.test(String(id || ""))) return { ok: false, status: 400, erro: "Pedido do PagBank inválido." };
  const r = await chamarPB(cfg, "GET", "/orders/" + id);
  return r.ok ? { ok: true, p: resumo(r.j) } : r;
}
// Quando o aviso não chegou: o checkout guarda os pedidos criados nele
export async function buscarCheckoutPB(cfg, chk) {
  const r = await chamarPB(cfg, "GET", "/checkouts/" + encodeURIComponent(chk));
  if (!r.ok) return r;
  const ids = (r.j.orders || []).map((o) => o && o.id).filter(Boolean);
  let melhor = null;
  for (const id of ids.slice(-5)) {
    const x = await pedidoPB(cfg, id);
    if (x.ok && (!melhor || x.p.status === "approved")) melhor = x.p;
    if (melhor && melhor.status === "approved") break;
  }
  return { ok: true, p: melhor };
}
export async function estornarPB(cfg, charge, valor, idem) {
  const r = await chamarPB(cfg, "POST", "/charges/" + encodeURIComponent(charge) + "/cancel", { amount: { value: cent(valor) } }, idem);
  return r.ok ? { ok: true } : r;
}
export async function inativarPB(cfg, chk) {
  const r = await chamarPB(cfg, "POST", "/checkouts/" + encodeURIComponent(chk) + "/inactivate");
  return r.ok ? { ok: true } : r;
}
