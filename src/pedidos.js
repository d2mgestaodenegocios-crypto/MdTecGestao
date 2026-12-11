// Formas de pedido de cada loja (mesa, balcão, retirada, entrega, WhatsApp) e variações de produto.
// Fica salvo junto do cardápio, em dados.pedidos. Sem essa configuração, vale o jeito antigo: "Comer aqui" e "Para viagem".

export const TIPOS = {
  local: "Comer aqui", viagem: "Para viagem", mesa: "Na mesa",
  retirada: "Retirar na loja", entrega: "Entrega", combinar: "Combinar pelo WhatsApp",
};
// Tipos em que o cliente está fora da loja: pede telefone e, se a loja tiver WhatsApp, o pedido vai pronto para lá
export const TIPOS_FORA = ["retirada", "entrega", "combinar"];
export const PAGAMENTOS = { pix: "PIX", dinheiro: "Dinheiro", credito: "Cartão de crédito", debito: "Cartão de débito" };
// Pagamento online pelo Mercado Pago ou PagBank (só aparece quando a loja liga a conta dela na aba Pagamento online)
export const PAG_ONLINE = { mp_pix: "PIX online", mp_cartao: "Cartão online", pb: "PagBank online" };
export const nomePag = (k) => PAGAMENTOS[k] || PAG_ONLINE[k] || k;
// Formas online ligadas neste pedido. online = { pix, cartao, local, pb, pbLocal, obrig } (configuração da loja, sem tokens).
// "local" e "pbLocal": oferecer também nos pedidos feitos na loja (mesa, balcão e totem).
// "obrig": a loja só aceita pedido pago online, então o online vale em todas as formas de pedido.
export const onlineLigados = (o, fora) => (!o ? [] : [
  ...(fora || o.local || o.obrig ? [o.pix && "mp_pix", o.cartao && "mp_cartao"] : []),
  ...(fora || o.pbLocal || o.obrig ? [o.pb && "pb"] : []),
].filter(Boolean));
export const TERMOS = ["cardapio", "catalogo", "servicos"];
const LEGADO = { "Comer aqui": "local", "Para viagem": "viagem" };

const txt = (t, max) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const dig = (t) => String(t ?? "").replace(/\D/g, "");
const dinheiro = (v, max = 100000) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0; };

export function cfgPedidos(D) {
  const c = (D && typeof D.pedidos === "object" && D.pedidos) || {};
  const temTipos = c.tipos && typeof c.tipos === "object";
  const tipos = {};
  for (const id of Object.keys(TIPOS)) {
    const t = (temTipos && c.tipos[id]) || {};
    tipos[id] = { on: temTipos ? !!t.on : id === "local" || id === "viagem", rot: txt(t.rot, 30) || TIPOS[id] };
  }
  if (!Object.values(tipos).some((t) => t.on)) tipos.local.on = true;
  const pag = {};
  for (const k of Object.keys(PAGAMENTOS)) pag[k] = !!(c.pag && c.pag[k]);
  let whats = dig(c.whats); if (whats.length === 10 || whats.length === 11) whats = "55" + whats;
  return {
    termo: TERMOS.includes(c.termo) ? c.termo : "cardapio", tipos,
    whats: whats.length >= 12 && whats.length <= 13 ? whats : "",
    taxa: dinheiro(c.taxa, 1000), minimo: dinheiro(c.minimo, 100000), pag, pix: txt(c.pix, 100),
    mesaNome: txt(c.mesaNome, 20) || "Mesa",
  };
}

// Confere o tipo e os dados do cliente. Devolve { erro } ou { codigo, rot, extra, taxa }.
export function validarEntrega(cfg, b, online = null) {
  const codigo = LEGADO[b.tipo] || b.tipo;
  const t = cfg.tipos[codigo];
  if (!t || !t.on) return { erro: "Essa forma de pedido não está disponível. Escolha outra." };
  const extra = { codigo };
  if (codigo === "mesa") {
    const mesa = txt(b.mesa, 6);
    if (!/^[0-9A-Za-z-]{1,6}$/.test(mesa)) return { erro: "Digite o número da mesa." };
    extra.mesa = mesa; if (cfg.mesaNome !== "Mesa") extra.mesaNome = cfg.mesaNome;
  }
  const fora = TIPOS_FORA.includes(codigo);
  let tel = dig(b.tel);
  if (tel) {
    if (tel.length === 10 || tel.length === 11) tel = "55" + tel;
    if (tel.length < 12 || tel.length > 13) return { erro: "Telefone inválido. Use DDD + número." };
    extra.tel = tel;
  } else if (fora) return { erro: "Digite seu telefone com DDD para a loja falar com você." };
  if (codigo === "entrega") {
    const e = b.end || {};
    const rua = txt(e.rua, 120), bairro = txt(e.bairro, 60), comp = txt(e.comp, 120);
    if (rua.length < 3) return { erro: "Digite a rua e o número para a entrega." };
    if (bairro.length < 2) return { erro: "Digite o bairro para a entrega." };
    extra.end = { rua, bairro, comp };
  }
  const opcoesPag = Object.keys(PAGAMENTOS).filter((k) => cfg.pag[k]);
  // Online vale para os pedidos de fora da loja e, se a loja ligar "também na loja", para mesa, balcão e totem
  const onl = onlineLigados(online, fora);
  if (onl.includes(b.pag)) { extra.pag = b.pag; extra.online = true; }
  else if (online && online.obrig && onl.length) return { erro: "Esta loja só aceita pedidos pagos online. Escolha PIX ou cartão para continuar." };
  else if (fora && (opcoesPag.length || onl.length)) {
    if (!opcoesPag.includes(b.pag)) return { erro: "Escolha a forma de pagamento." };
    extra.pag = b.pag;
    if (b.pag === "dinheiro") { const tr = dinheiro(b.troco); if (tr) extra.troco = tr; }
  }
  return { codigo, rot: t.rot, extra, taxa: codigo === "entrega" ? cfg.taxa : 0 };
}

// ----- variações (tamanho, cor, sabor, adicionais) -----
export function normalizarOpcoes(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 8).map((g) => ({
    nome: txt(g && g.nome, 40), tipo: g && g.tipo === "varias" ? "varias" : "uma", obrig: !!(g && g.obrig),
    max: Math.max(0, Math.min(20, parseInt(g && g.max, 10) || 0)),
    itens: (Array.isArray(g && g.itens) ? g.itens : []).slice(0, 30).map((o) => ({ nome: txt(o && o.nome, 40), preco: Math.round((Number(o && o.preco) || 0) * 100) / 100 }))
      .filter((o) => o.nome && o.preco > -100000 && o.preco < 100000),
  })).filter((g) => g.nome && g.itens.length);
}
// escolha = { "Tamanho": ["M"], "Adicionais": ["Bacon", "Ovo"] }. Devolve { erro } ou { acrescimo, rotulo, sel }.
export function aplicarOpcoes(opcoes, escolha) {
  const gs = normalizarOpcoes(opcoes), e = escolha && typeof escolha === "object" ? escolha : {};
  let acrescimo = 0; const partes = [], sel = {};
  for (const k of Object.keys(e)) if (!gs.some((g) => g.nome === k)) return { erro: "Uma opção escolhida não existe mais. Escolha de novo." };
  for (const g of gs) {
    const nomes = [...new Set((Array.isArray(e[g.nome]) ? e[g.nome] : []).map(String))];
    const ops = nomes.map((n) => g.itens.find((o) => o.nome === n));
    if (ops.some((o) => !o)) return { erro: "Uma opção escolhida não existe mais. Escolha de novo." };
    if (g.tipo === "uma" && ops.length > 1) return { erro: `Escolha só uma opção em ${g.nome}.` };
    if (g.tipo === "varias" && g.max && ops.length > g.max) return { erro: `Escolha até ${g.max} em ${g.nome}.` };
    if (g.obrig && !ops.length) return { erro: `Escolha ${g.nome.toLowerCase()}.` };
    if (ops.length) { sel[g.nome] = ops.map((o) => o.nome); partes.push(ops.map((o) => o.nome).join(" + ")); acrescimo += ops.reduce((a, o) => a + o.preco, 0); }
  }
  return { acrescimo: Math.round(acrescimo * 100) / 100, rotulo: partes.join(", "), sel };
}

const brl = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
// Linhas de texto com os dados do cliente (para WhatsApp e avisos)
export function linhasCliente(ped) {
  const x = ped.extra || {}, l = [];
  const fone = x.tel ? x.tel.replace(/^55/, "").replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : "";
  if (x.mesa) l.push(`🪑 ${x.mesaNome || "Mesa"} ${x.mesa}`);
  if (fone) l.push(`📱 ${fone}`);
  if (x.end) l.push(`📍 ${x.end.rua} · ${x.end.bairro}${x.end.comp ? " · " + x.end.comp : ""}`);
  if (x.pag) l.push(`💳 ${nomePag(x.pag)}${x.pg && x.pg.st === "pago" ? " · PAGO" : ""}${x.troco ? " · troco para " + brl(x.troco) : ""}`);
  return l;
}
export { brl };
