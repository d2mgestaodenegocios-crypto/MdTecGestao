// Mercado Pago: PIX com QR code na hora e cartão (Checkout Pro, na página segura do Mercado Pago).
// Cada loja recebe na conta dela (Access Token de produção colado na área do dono).
// A assinatura da plataforma recebe na conta da Mar7ins (token colado no painel geral).
// Segurança: o aviso (webhook) que chega do Mercado Pago nunca é confiado sozinho. O servidor sempre consulta
// o pagamento no Mercado Pago com o token da conta certa e confere a referência e o valor antes de confirmar.

const API = "https://api.mercadopago.com";
const FUSO_MS = 3 * 3600000; // Brasília (UTC-3, sem horário de verão)

// Data no formato que o Mercado Pago pede: 2026-12-07T15:30:00.000-03:00
export const isoMP = (ms) => new Date(ms - FUSO_MS).toISOString().replace("Z", "-03:00");
export const tokenOk = (t) => /^(APP_USR|TEST)-[\w-]{20,}$/.test(String(t || ""));
export const tokenTeste = (t) => String(t || "").startsWith("TEST-");

function explicar(j, status) {
  const msg = String((j && (j.message || j.error)) || "");
  const causa = j && Array.isArray(j.cause) && j.cause[0] ? String(j.cause[0].description || j.cause[0].code || "") : "";
  const tudo = msg + " " + causa;
  if (status === 401 || /invalid.?(access)?.?token|unauthorized/i.test(tudo))
    return "Access Token do Mercado Pago inválido. Copie de novo o token de produção (começa com APP_USR-).";
  if (/key enabled|without key|qr render|financial identity/i.test(tudo))
    return "A conta do Mercado Pago ainda não tem chave PIX. Cadastre uma chave PIX no app do Mercado Pago e tente de novo.";
  if (/payer.*collector|collector.*payer|same.*user|yourself/i.test(tudo))
    return "Não dá para pagar para a própria conta do Mercado Pago. Teste com outra conta ou outro cartão.";
  if (status === 403) return "O Mercado Pago recusou o acesso. Confira se a conta está liberada para receber (cadastro e documentos em dia).";
  if (status === 429) return "Muitas tentativas seguidas no Mercado Pago. Espere um minuto e tente de novo.";
  return `O Mercado Pago recusou (${status}): ${(causa || msg || "erro sem detalhe").slice(0, 160)}`;
}

export async function chamarMP(token, metodo, caminho, corpo, idem) {
  const h = { authorization: "Bearer " + token, "content-type": "application/json" };
  if (idem) h["x-idempotency-key"] = idem;
  let r;
  try {
    r = await fetch(API + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    return { ok: false, status: 0, erro: "O Mercado Pago não respondeu. Tente de novo em instantes." };
  }
  const j = await r.json().catch(() => null);
  return r.ok ? { ok: true, status: r.status, j } : { ok: false, status: r.status, j, erro: explicar(j, r.status) };
}

// Confere o token e devolve o apelido da conta (aparece para o dono saber em qual conta o dinheiro cai)
export async function contaMP(token) {
  if (!tokenOk(token)) return { ok: false, erro: "Cole o Access Token de produção do Mercado Pago (começa com APP_USR-)." };
  const r = await chamarMP(token, "GET", "/users/me");
  if (!r.ok) return r;
  if (r.j.site_id && r.j.site_id !== "MLB") return { ok: false, erro: "Essa conta do Mercado Pago não é do Brasil. Use uma conta brasileira para receber em reais." };
  return { ok: true, conta: { id: String(r.j.id), apelido: String(r.j.nickname || ""), email: String(r.j.email || ""), teste: tokenTeste(token) } };
}

// Só manda o endereço de aviso quando ele é público (o Mercado Pago recusa localhost)
const avisoOk = (u) => { try { const x = new URL(u); return x.protocol === "https:" && !/^(localhost|127\.)/.test(x.hostname); } catch { return false; } };

// PIX: devolve o "copia e cola" e o QR code em imagem (PNG em base64)
export async function criarPix(token, { valor, descricao, ref, aviso, email, nome, minutos = 30, idem }) {
  const expira = Date.now() + minutos * 60000;
  const corpo = {
    transaction_amount: Math.round(valor * 100) / 100, description: String(descricao).slice(0, 200), payment_method_id: "pix",
    external_reference: ref, date_of_expiration: isoMP(expira),
    payer: { email, first_name: String(nome || "Cliente").slice(0, 60) },
  };
  if (avisoOk(aviso)) corpo.notification_url = aviso;
  const r = await chamarMP(token, "POST", "/v1/payments", corpo, idem);
  if (!r.ok) return r;
  const t = (r.j.point_of_interaction && r.j.point_of_interaction.transaction_data) || {};
  if (!t.qr_code) return { ok: false, erro: "O Mercado Pago não gerou o QR code do PIX. Confira se a conta tem chave PIX cadastrada." };
  return { ok: true, id: String(r.j.id), status: r.j.status, copia: t.qr_code, qr64: t.qr_code_base64 || "", expira: new Date(expira).toISOString() };
}

// Cartão: cria uma "preferência" do Checkout Pro e devolve o link da página de pagamento do Mercado Pago
export async function criarCheckout(token, { valor, titulo, ref, aviso, voltar, minutos = 60, parcelas = 1, email }) {
  const agora = Date.now();
  const corpo = {
    items: [{ id: ref.slice(0, 60), title: String(titulo).slice(0, 250), quantity: 1, unit_price: Math.round(valor * 100) / 100, currency_id: "BRL" }],
    external_reference: ref,
    back_urls: { success: voltar, failure: voltar, pending: voltar },
    // Boleto e lotérica demoram dias: ficam de fora. PIX continua disponível na página do Mercado Pago.
    payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }], installments: Math.max(1, Math.min(12, parcelas | 0)) },
    expires: true, expiration_date_from: isoMP(agora - 60000), expiration_date_to: isoMP(agora + minutos * 60000),
  };
  if (email) corpo.payer = { email };
  if (avisoOk(voltar)) corpo.auto_return = "approved";
  if (avisoOk(aviso)) corpo.notification_url = aviso;
  const r = await chamarMP(token, "POST", "/checkout/preferences", corpo, ref + ":pref");
  if (!r.ok) return r;
  const link = tokenTeste(token) ? r.j.sandbox_init_point || r.j.init_point : r.j.init_point;
  if (!link) return { ok: false, erro: "O Mercado Pago não devolveu o link de pagamento." };
  return { ok: true, id: String(r.j.id), link };
}

const resumo = (p) => ({ id: String(p.id), status: p.status, detalhe: p.status_detail || "", valor: Number(p.transaction_amount) || 0,
  ref: p.external_reference || "", metodo: p.payment_type_id || p.payment_method_id || "", pago_em: p.date_approved || null });

export async function pagamentoMP(token, id) {
  const r = await chamarMP(token, "GET", "/v1/payments/" + encodeURIComponent(id));
  return r.ok ? { ok: true, p: resumo(r.j) } : r;
}

// Procura pela referência (usado quando o aviso não chegou, ou no retorno do cartão). Prefere o aprovado.
export async function buscarPorRef(token, ref) {
  const r = await chamarMP(token, "GET", "/v1/payments/search?sort=date_created&criteria=desc&limit=20&external_reference=" + encodeURIComponent(ref));
  if (!r.ok) return r;
  const l = (r.j.results || []).map(resumo).filter((p) => p.ref === ref);
  return { ok: true, p: l.find((p) => p.status === "approved") || l.find((p) => ["pending", "in_process", "authorized"].includes(p.status)) || l[0] || null };
}

// Estorno total (usado quando a loja cancela um pedido já pago online)
export async function estornarMP(token, id, idem) {
  const r = await chamarMP(token, "POST", "/v1/payments/" + encodeURIComponent(id) + "/refunds", {}, idem);
  return r.ok ? { ok: true, valor: Number(r.j && r.j.amount) || 0 } : r;
}
// Cancela um PIX ainda não pago (o QR para de funcionar)
export async function cancelarMP(token, id) {
  const r = await chamarMP(token, "PUT", "/v1/payments/" + encodeURIComponent(id), { status: "cancelled" });
  return r.ok ? { ok: true } : r;
}
