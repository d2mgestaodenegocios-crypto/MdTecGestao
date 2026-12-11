// Planos da plataforma: o que cada um libera e quanto custa.
// clientes.nivel = "essencial" | "profissional" | "alta" | NULL.
// NULL = loja que já existia antes dos planos e ainda não teve o plano escolhido no painel:
// continua com tudo liberado e com o preço antigo até o administrador escolher.

// Recursos (cada um é conferido no servidor, não só escondido na tela):
// delivery  = pedidos de fora da loja (retirada, entrega, combinar pelo WhatsApp)
// online    = pagamento online (Mercado Pago e PagBank)
// whatsapp  = aviso automático de pedido no WhatsApp da loja
// caixa     = envio dos pedidos para o sistema de caixa (PDV)
// totem     = modo totem / balcão no aparelho da loja
// so_pago   = "Só aceitar pedido pago"
// garcom    = comanda do garçom no celular (mesas, contas e fechamento)
const ESSENCIAL = ["cardapio", "mesa", "cozinha"];
// "Só aceitar pedido pago" acompanha o pagamento online: toda loja que recebe online pode ligar ou desligar
const PROFISSIONAL = [...ESSENCIAL, "delivery", "online", "so_pago", "whatsapp", "caixa", "garcom"];
const ALTA = [...PROFISSIONAL, "totem"];

export const NIVEIS = {
  essencial: { nome: "Essencial", rec: ESSENCIAL },
  profissional: { nome: "Profissional", rec: PROFISSIONAL },
  alta: { nome: "Alta Performance", rec: ALTA },
};
export const ORDEM_NIVEIS = ["essencial", "profissional", "alta"];
export const nivelOk = (n) => Object.prototype.hasOwnProperty.call(NIVEIS, n);

// Preços padrão (o painel pode mudar). Anual = 12 meses com 15% de desconto.
const anual = (m) => Math.round(m * 12 * 0.85 * 100) / 100;
export const PRECOS_PADRAO = {
  essencial: { mensal: 29.9, anual: anual(29.9) },
  profissional: { mensal: 99.9, anual: anual(99.9) },
  alta: { mensal: 199, anual: anual(199) },
};

// Recursos liberados para a loja (sem plano escolhido = tudo, para não tirar nada de quem já usava)
export const recursosDe = (k) => (k && nivelOk(k.nivel) ? NIVEIS[k.nivel].rec : ALTA);
export const temRecurso = (k, r) => recursosDe(k).includes(r);
// Qual é o plano mais barato que libera um recurso (para a mensagem "disponível a partir do plano …")
export const planoMinimo = (r) => ORDEM_NIVEIS.find((n) => NIVEIS[n].rec.includes(r)) || "alta";
export const msgPlano = (r) => `Este recurso faz parte do plano ${NIVEIS[planoMinimo(r)].nome}. Mude de plano na aba Assinatura e conta.`;

// Preço de um plano para uma loja: o valor especial da loja (painel) vale para o plano atual dela.
// Loja sem plano escolhido continua no preço antigo da plataforma (preco_mensal / preco_anual).
export function precoPlano(plat, k, nivel, periodo) {
  const per = periodo === "anual" ? "anual" : "mensal";
  const n = nivelOk(nivel) ? nivel : k && nivelOk(k.nivel) ? k.nivel : null;
  const especial = k && (!nivel || nivel === k.nivel) ? k["preco_" + per] : null;
  if (especial != null) return especial;
  if (!n) return per === "anual" ? plat.preco_anual : plat.preco_mensal;
  const tab = (plat.niveis && plat.niveis[n]) || PRECOS_PADRAO[n];
  return Number(tab[per]) || PRECOS_PADRAO[n][per];
}
// Tabela completa para as telas
export function tabelaPrecos(plat, k) {
  const t = {};
  for (const n of ORDEM_NIVEIS) t[n] = { nome: NIVEIS[n].nome, mensal: precoPlano(plat, k, n, "mensal"), anual: precoPlano(plat, k, n, "anual"), rec: NIVEIS[n].rec };
  return t;
}
