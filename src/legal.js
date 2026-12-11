// Páginas legais da plataforma: Política de Privacidade, Termos de Uso (com o Acordo de Tratamento de Dados),
// Política de Reembolso, Cookies, Suboperadores, Licenças e o canal do titular de dados.
// Os dados da empresa vêm do Painel geral → Configurações. Nada aqui é inventado: campo vazio aparece como "em atualização".

export const VERSAO_TERMOS = "2026-11-10";
export const VERSAO_PRIVACIDADE = "2026-11-10";

// Limites de retenção, em dias (aplicados todo dia por aplicarRetencao no worker)
export const RETENCAO = {
  pedidos_dados_pessoais: 90, // nome, WhatsApp, endereço, troco e observação do cliente final
  pedidos_total: 730, // o pedido já sem dados pessoais (itens, valores, data)
  wa_log: 90, // histórico de avisos de WhatsApp
  acessos: 183, // registros de acesso: 6 meses (Marco Civil, art. 15)
  solicitacoes: 1826, // pedidos de titulares e reembolsos já respondidos: 5 anos
  registros_apos_fim: 1826, // aceites e consentimentos: 5 anos após o encerramento da conta
  pagamentos: 1826, // pagamentos: 5 anos (obrigação fiscal)
  contas_paradas: 180, // teste que nunca pagou e conta cancelada: 180 dias após o fim do teste ou do período pago
};
export const ROTAS_LEGAIS = ["privacidade", "termos", "reembolso", "cookies", "suboperadores", "licencas", "dados"];

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (n) => "R$ " + Number(n || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const dataBR = (iso) => iso.split("-").reverse().join("/");
export const empresaCompleta = (e) => !!(e && e.razao && e.doc && e.endereco && e.email);

function contato(plat, curto = false) {
  const e = plat.empresa || {}, falta = '<span class="falta">em atualização</span>';
  const zap = plat.whatsapp ? `<a href="https://wa.me/${esc(String(plat.whatsapp).replace(/\D/g, ""))}" rel="noopener">WhatsApp ${esc(plat.whatsapp)}</a>` : "";
  if (curto) return `${esc(e.razao || plat.nome)}${e.doc ? ` · ${esc(e.doc)}` : ""}${e.endereco ? ` · ${esc(e.endereco)}` : ""}${e.email ? ` · <a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : ""}${zap ? " · " + zap : ""}`;
  return `<dl class="dados">
    <dt>Empresa responsável</dt><dd>${e.razao ? esc(e.razao) : falta}</dd>
    <dt>CNPJ/CPF</dt><dd>${e.doc ? esc(e.doc) : falta}</dd>
    <dt>Endereço</dt><dd>${e.endereco ? esc(e.endereco) : falta}</dd>
    <dt>E-mail</dt><dd>${e.email ? `<a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : falta}</dd>
    ${zap ? `<dt>Atendimento</dt><dd>${zap}</dd>` : ""}
    <dt>Encarregado de dados (LGPD)</dt><dd>${e.encarregado ? esc(e.encarregado) : falta}${e.encarregado_email ? ` · <a href="mailto:${esc(e.encarregado_email)}">${esc(e.encarregado_email)}</a>` : ""}</dd>
  </dl>`;
}

const CSS = `
:root{--azul:#12406a;--tinta:#0f2238;--suave:#4a5a6e;--linha:#d6dee8;--fundo:#f4f7fb;--laranja:#b4530a;color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--fundo);color:var(--tinta);font:17px/1.65 "Instrument Sans",system-ui,sans-serif}
a{color:var(--azul);text-underline-offset:2px}a:hover{color:#0b2a47}
:focus-visible{outline:3px solid #f07a1f;outline-offset:2px}
.pular{position:absolute;left:-999px;top:8px;background:#fff;padding:10px 14px;border-radius:8px;z-index:9}.pular:focus{left:8px}
header{background:#fff;border-bottom:1px solid var(--linha)}header .in{max-width:900px;margin:0 auto;padding:14px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header img{height:30px;width:auto}header .nome{font:600 16px "Lexend",system-ui,sans-serif;color:var(--azul);text-decoration:none}
nav.leg{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:15px;margin-left:auto}nav.leg a{text-decoration:none;color:var(--suave)}nav.leg a[aria-current]{color:var(--azul);font-weight:700;text-decoration:underline}
main{max-width:900px;margin:0 auto;padding:32px 16px 56px}
h1{font:700 clamp(30px,5vw,42px)/1.1 "Lexend",system-ui,sans-serif;color:var(--azul);margin:0 0 8px;letter-spacing:-.02em}
h2{font:700 23px/1.25 "Lexend",system-ui,sans-serif;color:var(--azul);margin:36px 0 10px}h3{font:700 18px/1.3 "Lexend",system-ui,sans-serif;margin:22px 0 6px}
.versao{color:var(--suave);font-size:15px;margin:0 0 20px}
.resumo{background:#fff;border:1px solid var(--linha);border-left:5px solid #f07a1f;border-radius:12px;padding:16px 20px;margin:18px 0}
.resumo ul{margin:6px 0 0;padding-left:20px}
.tab{overflow-x:auto;border:1px solid var(--linha);border-radius:12px;background:#fff;margin:12px 0}
table{border-collapse:collapse;width:100%;font-size:15px;min-width:560px}th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--linha)}th{background:#eef3f8}
tr:last-child td{border-bottom:0}
.dados{display:grid;grid-template-columns:minmax(150px,auto) 1fr;gap:6px 18px;background:#fff;border:1px solid var(--linha);border-radius:12px;padding:16px 20px;margin:12px 0}
.dados dt{font-weight:700}.dados dd{margin:0}@media (max-width:560px){.dados{grid-template-columns:1fr}.dados dd{margin-bottom:8px}}
.falta{color:#8a3b12;font-style:italic}
form.sol{background:#fff;border:1px solid var(--linha);border-radius:14px;padding:20px;display:grid;gap:14px;margin-top:16px}
form.sol label{display:grid;gap:6px;font-weight:600}form.sol input,form.sol select,form.sol textarea{font:16px inherit;font-family:inherit;padding:11px 12px;border:1.5px solid #8796a8;border-radius:10px;width:100%;background:#fff;color:var(--tinta)}
form.sol button{font:700 16px inherit;font-family:inherit;min-height:48px;border:0;border-radius:12px;background:var(--azul);color:#fff;cursor:pointer;padding:0 22px;justify-self:start}
form.sol button:disabled{opacity:.6}.ok{color:#14532d;font-weight:700}.erro{color:#9b1c1c;font-weight:700}
footer{border-top:1px solid var(--linha);background:#fff}footer .in{max-width:900px;margin:0 auto;padding:22px 16px;color:var(--suave);font-size:14px;display:grid;gap:8px}
footer nav{display:flex;flex-wrap:wrap;gap:6px 16px}
`;

const NAV = [["privacidade", "Privacidade"], ["termos", "Termos de Uso"], ["reembolso", "Reembolso"], ["cookies", "Cookies"], ["suboperadores", "Suboperadores"], ["licencas", "Licenças"], ["dados", "Seus dados"]];
export function rodapeLegal(plat) {
  return `<nav aria-label="Documentos legais">${NAV.map(([r, t]) => `<a href="/${r}">${t}</a>`).join("")}<a href="#" data-cookies>Preferências de cookies</a></nav>
    <div>${contato(plat, true)}</div>`;
}

function casca(rota, titulo, plat, corpo, extraHead = "") {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)} · ${esc(plat.nome)}</title><meta name="description" content="${esc(titulo)} da plataforma ${esc(plat.nome)}.">
<link rel="icon" href="/s/icone-app-192.png"><link rel="stylesheet" href="/gf/css2?family=Lexend:wght@600;700&family=Instrument+Sans:wght@400;600;700&display=swap">
<style>${CSS}</style>${extraHead}</head><body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header><div class="in"><a class="nome" href="/"><img src="/s/mw7.png" alt="${esc(plat.nome)}, página inicial" width="80" height="30"></a>
<nav class="leg" aria-label="Documentos legais">${NAV.map(([r, t]) => `<a href="/${r}"${r === rota ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div></header>
<main id="conteudo">${corpo}</main>
<footer><div class="in">${rodapeLegal(plat)}</div></footer>
<script src="/s/consentimento.js" defer></script></body></html>`;
}
const V = (v) => `<p class="versao">Versão de ${dataBR(v)}. Em vigor desde essa data.</p>`;
const tabela = (cab, linhas) => `<div class="tab" tabindex="0" role="region" aria-label="Tabela: ${cab.join(", ")}"><table><thead><tr>${cab.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

function privacidade(plat) {
  const n = esc(plat.nome), R = RETENCAO;
  return `<h1>Política de Privacidade</h1>${V(VERSAO_PRIVACIDADE)}
<div class="resumo"><b>Resumo em linguagem simples</b><ul>
<li>Coletamos só o necessário para a sua página funcionar e para cobrar a assinatura.</li>
<li>Não vendemos dados, não usamos rastreadores de publicidade e não usamos dados para treinar inteligência artificial.</li>
<li>Os dados dos clientes que fazem pedidos são da loja. Nós só guardamos e entregamos em nome dela.</li>
<li>Nome, telefone e endereço dos pedidos são apagados em ${R.pedidos_dados_pessoais} dias.</li>
<li>Você pode baixar ou apagar os seus dados a qualquer momento, sozinho, na sua área.</li></ul></div>

<h2 id="quem">1. Quem somos e como falar conosco</h2>
<p>A plataforma <b>${n}</b> (cardápios, catálogos e pedidos pelo WhatsApp) é operada pela empresa abaixo. Ela é a <b>controladora</b> dos dados das contas das lojas e dos visitantes deste site, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).</p>
${contato(plat)}
<p>Para qualquer assunto de privacidade, use a página <a href="/dados">Seus dados</a> ou o e-mail acima.</p>

<h2 id="papeis">2. Para quem vale esta política</h2>
<ul>
<li><b>Lojas (nossos clientes):</b> empresas e profissionais que criam uma página na plataforma. Para esses dados, somos <b>controladores</b>.</li>
<li><b>Clientes das lojas:</b> pessoas que fazem pedidos na página de uma loja. A <b>loja é a controladora</b> desses dados e decide para que eles servem. Nós somos <b>operadores</b>: guardamos e entregamos os pedidos à loja, seguindo as instruções dela e o <a href="/termos#dpa">Acordo de Tratamento de Dados</a>. Dúvidas sobre o uso dos seus dados por uma loja devem ir primeiro a ela. Se não conseguir falar com a loja, nós encaminhamos o seu pedido (item 10).</li>
<li><b>Visitantes</b> deste site.</li></ul>

<h2 id="dados">3. Quais dados tratamos, para quê e com qual base legal</h2>
${tabela(["Dados", "Para quê", "Base legal (LGPD)"], [
    ["Conta da loja: nome do negócio, endereço da página, e-mail, WhatsApp (opcional) e senha. A senha é guardada só como código irreversível (PBKDF2-SHA-256 com sal).", "Criar e manter a conta, entrar no sistema, dar suporte.", "Execução de contrato (art. 7º, V)."],
    ["Assinatura: plano, valores, datas de pagamento e, se você informar, CPF ou CNPJ.", "Cobrar, emitir comprovantes, cumprir obrigações fiscais.", "Execução de contrato e obrigação legal (art. 7º, II e V)."],
    ["Registros de acesso: endereço IP, data e hora, navegador e o que foi feito (entrada, cadastro, exportação, exclusão, entrada do suporte na conta).", "Cumprir o Marco Civil da Internet e proteger contas contra invasões e fraudes.", "Obrigação legal (art. 7º, II; Lei 12.965/2014, art. 15) e legítimo interesse em segurança (art. 7º, IX)."],
    ["Aceite dos termos e consentimentos: versão aceita, data, hora, IP e navegador.", "Provar o que foi aceito e quando.", "Exercício regular de direitos (art. 7º, VI)."],
    ["E-mail para novidades e ofertas da plataforma. Só se você marcar a caixa, que vem desmarcada.", "Enviar novidades e ofertas da plataforma.", "Consentimento (art. 7º, I). Você pode retirar quando quiser."],
    ["Conteúdo da loja: produtos, preços, fotos, logo, textos, horários e configuração do WhatsApp.", "Mostrar a página da loja e receber pedidos.", "Execução de contrato (art. 7º, V)."],
    ["Pedidos (em nome da loja): nome do cliente, WhatsApp, mesa ou quarto, endereço de entrega, forma de pagamento, troco, observação e itens.", "Entregar o pedido à loja para que ela prepare e entregue.", "Definida pela loja, normalmente execução de contrato com o cliente (art. 7º, V)."],
    ["Verificação anti-robô (Cloudflare Turnstile) nos formulários de cadastro, pedido e solicitação.", "Impedir robôs e abuso.", "Legítimo interesse em segurança (art. 7º, IX)."],
  ])}
<p>Não tratamos dados sensíveis, não pedimos CPF dos clientes das lojas, não fazemos perfil de comportamento e não tomamos decisões automatizadas sobre ninguém. Não vendemos nem alugamos dados.</p>

<h2 id="compartilhamento">4. Com quem compartilhamos</h2>
<p>Só com os fornecedores necessários para o serviço funcionar, listados em <a href="/suboperadores">Suboperadores</a>, e com autoridades quando a lei ou uma ordem judicial exigir. Quando a loja escolhe uma integração de WhatsApp de outra empresa (como Z-API ou CallMeBot), enviamos o aviso do pedido a esse serviço por ordem da loja, que é quem contrata esse serviço.</p>
<p>O botão "Enviar pelo WhatsApp" na tela final do pedido apenas abre o WhatsApp do próprio cliente com a mensagem pronta. Quem envia é o cliente.</p>

<h2 id="internacional">5. Transferência internacional</h2>
<p>Os servidores do nosso provedor de hospedagem e banco de dados, a Cloudflare, Inc., ficam fora do Brasil (o banco de dados fica na América do Norte e a rede de entrega é mundial). O aviso automático pelo WhatsApp oficial passa pela Meta Platforms, Inc. Essas transferências seguem o art. 33 da LGPD, com base nas garantias contratuais de proteção de dados oferecidas por esses fornecedores.</p>

<h2 id="retencao">6. Por quanto tempo guardamos</h2>
${tabela(["Dado", "Prazo", "Depois"], [
    ["Nome, WhatsApp, endereço, troco e observação dos pedidos", `${R.pedidos_dados_pessoais} dias após o pedido`, "Apagados automaticamente. O pedido fica só com itens e valores."],
    ["Pedido sem dados pessoais (itens, valores, data)", "2 anos", "Apagado automaticamente."],
    ["Histórico de avisos de WhatsApp", `${R.wa_log} dias`, "Apagado automaticamente."],
    ["Registros de acesso (IP, data e hora)", "6 meses, como exige o Marco Civil da Internet", "Apagados automaticamente."],
    ["Conta, página, produtos e fotos", "Enquanto a conta existir", "Ao excluir a conta, apagados na hora."],
    ["Conta em teste grátis que nunca pagou", `${R.contas_paradas} dias após o fim do teste`, "Apagada automaticamente com tudo o que tem."],
    ["Conta cancelada pelo dono", `${R.contas_paradas} dias após o fim do período pago (para você poder voltar)`, "Apagada automaticamente com tudo o que tem."],
    ["Pagamentos da assinatura", "5 anos (obrigação fiscal)", "Apagados automaticamente."],
    ["Aceites dos termos e consentimentos", "Enquanto a conta existir e 5 anos depois do encerramento (prova)", "Apagados automaticamente."],
    ["Pedidos de titulares, reembolsos e denúncias respondidos", "5 anos", "Apagados automaticamente."],
    ["Dados salvos no seu aparelho (preferências e, se você pedir, os seus dados de pedido)", "Até você apagar", "Apague nas preferências de cookies ou limpando os dados do navegador."],
    ["Cópias de segurança automáticas do banco de dados (Cloudflare)", "Até 30 dias", "Um dado apagado some também das cópias quando esse prazo termina."],
  ])}

<h2 id="cookies">7. Cookies e armazenamento no aparelho</h2>
<p>Usamos só o necessário para o site funcionar, sem publicidade e sem rastreadores de terceiros. Detalhes em <a href="/cookies">Cookies</a>.</p>

<h2 id="ia">8. Inteligência artificial</h2>
<p>Não usamos dados das lojas nem dos clientes delas para treinar modelos de inteligência artificial, e não enviamos esses dados a serviços de IA. Pedimos a robôs de coleta para IA que não acessem o site (arquivo <a href="/robots.txt">robots.txt</a>, sinal <code>noai</code>). Os produtos, nomes e preços de exemplo dos modelos e parte dos materiais de divulgação foram criados com auxílio de IA e são fictícios.</p>

<h2 id="seguranca">9. Segurança</h2>
<p>Conexão sempre criptografada (HTTPS), senhas guardadas só como código irreversível, cookies de sessão protegidos (HttpOnly, Secure, SameSite), limite de tentativas de login, chaves de integração que nunca vão para o navegador do público, e registro de cada entrada do nosso suporte em uma conta. Nenhum sistema é 100% seguro. Se houver um incidente que possa trazer risco ou dano relevante, comunicamos a Autoridade Nacional de Proteção de Dados (ANPD) e as pessoas afetadas, nos prazos da regulamentação da ANPD, e avisamos as lojas afetadas sem demora.</p>

<h2 id="direitos">10. Seus direitos e como exercer</h2>
<p>Pela LGPD (art. 18) você pode: confirmar se tratamos seus dados; acessar; corrigir; pedir anonimização, bloqueio ou eliminação de dados desnecessários; pedir portabilidade; eliminar dados tratados com consentimento; saber com quem compartilhamos; ser informado sobre a possibilidade de não consentir; retirar o consentimento; e se opor a um tratamento.</p>
<ul>
<li><b>Lojas:</b> na Área do dono, aba <b>Assinatura e conta</b>, você mesmo baixa todos os seus dados (arquivo completo), corrige o cadastro, liga ou desliga as novidades por e-mail, cancela a assinatura e exclui a conta, na hora.</li>
<li><b>Clientes das lojas e qualquer pessoa:</b> use o formulário em <a href="/dados">Seus dados</a> ou o e-mail do item 1. Se o pedido for sobre os dados de uma loja, encaminhamos à loja em até 5 dias úteis e ajudamos a responder.</li></ul>
<p>Respondemos na hora a confirmações simples e em até 15 dias a pedidos completos (art. 19 da LGPD). Para proteger você, podemos pedir uma confirmação de identidade. Você também pode reclamar à ANPD em <a href="https://www.gov.br/anpd" rel="noopener">gov.br/anpd</a>.</p>

<h2 id="menores">11. Menores de idade</h2>
<p>Contas de loja só podem ser criadas por maiores de 18 anos ou por empresas. As páginas das lojas não são feitas para coletar dados de crianças. Se você souber de algum caso, avise em <a href="/dados">Seus dados</a>.</p>

<h2 id="mudancas">12. Mudanças nesta política</h2>
<p>Quando mudarmos algo importante, avisamos na Área do dono com pelo menos 30 dias de antecedência e pedimos um novo aceite. A data da versão fica no topo desta página.</p>`;
}

// "Essencial R$ 29,90/mês ou R$ 304,98/ano; Profissional …"
const NOMES_PLANOS = { essencial: "Essencial", profissional: "Profissional", alta: "Alta Performance" };
const planosTxt = (plat) => Object.keys(NOMES_PLANOS).filter((n) => plat.niveis && plat.niveis[n])
  .map((n) => `${NOMES_PLANOS[n]} ${brl(plat.niveis[n].mensal)} por mês ou ${brl(plat.niveis[n].anual)} por ano`).join("; ") + ", pagos por PIX ou pelo Mercado Pago";
function termos(plat) {
  const n = esc(plat.nome), R = RETENCAO;
  return `<h1>Termos de Uso</h1>${V(VERSAO_TERMOS)}
<div class="resumo"><b>Resumo em linguagem simples</b><ul>
<li>${esc(plat.teste_dias)} dias grátis, sem cartão. Depois, o plano escolhido: ${planosTxt(plat)}.</li>
<li><b>Não há renovação nem cobrança automática.</b> Você paga cada período só se quiser continuar.</li>
<li>Sem taxa de adesão e sem taxa por pedido.</li>
<li>Cancele em um clique na sua área. Reembolso integral em até 7 dias do pagamento.</li>
<li>Meta de disponibilidade de 99,5% ao mês, com dias grátis se não cumprirmos.</li></ul></div>

<h2 id="partes">1. Quem somos e aceite</h2>
<p>Estes termos regem o uso da plataforma <b>${n}</b>, oferecida pela empresa indicada abaixo. Ao criar a conta, você marca a caixa de aceite. Registramos a versão aceita, a data, a hora e o IP. Se você usa a plataforma em nome de uma empresa, declara ter poderes para aceitar por ela.</p>
${contato(plat)}

<h2 id="servico">2. O que a plataforma faz</h2>
<p>A plataforma cria a página de cardápio ou catálogo da sua loja, com pedido na mesa, no balcão, para retirada, entrega ou agendamento, e entrega os pedidos na sua tela de pedidos e, se você ligar, no seu WhatsApp. <b>Não somos parte da venda</b> entre a loja e o cliente dela: preços, produtos, entrega, pagamento, trocas e nota fiscal são da loja. A plataforma não recebe nem processa o pagamento dos pedidos.</p>

<h2 id="conta">3. Conta</h2>
<p>Para criar uma conta é preciso ter 18 anos ou mais ou ser uma empresa, e informar dados verdadeiros. A senha é pessoal. Você responde pelo que for feito com a sua conta. Avise-nos logo se suspeitar de uso indevido. O nosso suporte só entra na sua conta para ajudar quando necessário, e cada entrada fica registrada e aparece nos dados que você pode baixar.</p>

<h2 id="precos">4. Teste grátis, preços e pagamento</h2>
<ul>
<li><b>Teste grátis:</b> ${esc(plat.teste_dias)} dias, sem cartão de crédito. Nada é cobrado ao fim do teste.</li>
<li><b>Planos:</b> ${planosTxt(plat)}. O <b>Essencial</b> inclui cardápio digital, pedidos na mesa, no balcão e para viagem e a tela de pedidos; o <b>Profissional</b> soma retirada, entrega, pagamento online (com a opção de só aceitar pedido pago), aviso no WhatsApp, envio para o sistema de caixa e comanda do garçom; o <b>Alta Performance</b> soma o totem de autoatendimento. Todos incluem todos os modelos, inclusive os marcados como "Premium". Lojas que já usavam a plataforma antes dos planos continuam com todos os recursos e o valor de ${brl(plat.preco_mensal)} por mês ou ${brl(plat.preco_anual)} por ano até escolherem um plano. Esses são os valores padrão; se combinarmos outro valor com você, ele aparece na sua área antes de pagar.</li>
<li><b>Sem taxas escondidas:</b> não há taxa de adesão, taxa por pedido nem cobrança extra pelo WhatsApp oficial da plataforma. Serviços de outras empresas que a loja escolher contratar (como Z-API) são cobrados por essas empresas, e avisamos isso na tela antes de você escolher.</li>
<li><b>Pagamento:</b> por PIX, com a chave e o valor mostrados na aba Assinatura e conta. O período só começa a contar depois que conferimos o PIX.</li>
<li><b>Reajuste:</b> avisamos na sua área com pelo menos 30 dias de antecedência. O novo valor só vale no próximo pagamento que você decidir fazer.</li></ul>

<h2 id="renovacao">5. Sem renovação automática</h2>
<p>Não guardamos cartão e <b>nunca cobramos automaticamente</b>. A sua área mostra quantos dias faltam para vencer. Se você não pagar, a página continua no ar por mais ${esc(plat.carencia)} dias de tolerância e depois fica pausada para o público. Nada é apagado nesse momento. Se a conta ficar sem pagamento, ela segue os prazos da <a href="/privacidade#retencao">tabela de retenção</a>.</p>

<h2 id="cancelamento">6. Cancelamento</h2>
<p>Você cancela quando quiser, sozinho e em um clique: Área do dono → <b>Assinatura e conta</b> → <b>Cancelar assinatura</b>. Não precisa falar com ninguém nem justificar. A página continua no ar até o fim do período já pago. Os dados ficam guardados por mais ${R.contas_paradas} dias, para você poder voltar, e depois são apagados. Se preferir, use <b>Excluir minha conta</b> para apagar tudo na hora. Nós podemos suspender ou encerrar uma conta que descumpra estes termos (item 9), avisando o motivo, salvo quando a lei ou a segurança não permitirem.</p>

<h2 id="reembolso">7. Reembolso</h2>
<p>As regras estão na <a href="/reembolso">Política de Reembolso</a>: devolução integral em até 7 dias do pagamento e, no plano anual, devolução dos meses inteiros que faltam.</p>

<h2 id="loja">8. Responsabilidades da loja</h2>
<ul>
<li>Manter preços, produtos, fotos e informações corretos e de acordo com o Código de Defesa do Consumidor.</li>
<li>Atender os pedidos e as reclamações dos seus clientes.</li>
<li>Ter o direito de usar as fotos, logos, marcas e textos que envia.</li>
<li>Como controladora dos dados dos seus clientes: usar esses dados só para atender os pedidos, informar seus clientes sobre isso e responder aos pedidos deles sobre os dados (item 13).</li>
<li>Não vender produtos ou serviços proibidos por lei.</li></ul>

<h2 id="proibido">9. Uso proibido</h2>
<p>É proibido usar a plataforma para conteúdo ilegal, enganoso, discriminatório ou que viole direitos de terceiros; venda de produtos proibidos; spam; tentar invadir, sobrecarregar ou copiar o sistema; ou coletar dados de outras pessoas sem base legal.</p>

<h2 id="propriedade">10. Conteúdo, marcas e propriedade intelectual</h2>
<p>O conteúdo da loja continua sendo dela. A loja nos dá uma licença limitada, gratuita e revogável para guardar e mostrar esse conteúdo enquanto usar a plataforma. O software, os modelos de página e a marca ${n} são nossos. Fontes, bibliotecas e ícones de terceiros seguem as licenças listadas em <a href="/licencas">Licenças</a>.</p>
<p><b>Não usamos o nome, a logo nem a página de nenhuma loja na nossa divulgação sem autorização expressa e por escrito</b>, que pode ser retirada a qualquer momento. Os exemplos das nossas demonstrações e vídeos usam lojas fictícias.</p>

<h2 id="denuncias">11. Denúncias de conteúdo e direitos autorais</h2>
<p>Se algum conteúdo de uma loja viola os seus direitos autorais, a sua marca, a sua imagem ou a lei, envie uma notificação pela página <a href="/dados">Seus dados</a> (opção "Denunciar conteúdo") com: o endereço da página, a descrição do conteúdo, o direito violado e o seu contato. Analisamos em até 5 dias úteis, avisamos a loja e retiramos o conteúdo quando for o caso, seguindo o Marco Civil da Internet (arts. 19 e 21) e a Lei de Direitos Autorais (Lei 9.610/1998). Conteúdo íntimo divulgado sem autorização é retirado assim que recebemos o aviso.</p>

<h2 id="disponibilidade">12. Disponibilidade (SLA) e suporte</h2>
<ul>
<li><b>Meta:</b> páginas das lojas e envio de pedidos no ar em pelo menos <b>99,5% do tempo de cada mês</b> (no máximo cerca de 3 horas e 36 minutos fora do ar por mês).</li>
<li><b>Não contam:</b> manutenções avisadas na sua área com pelo menos 48 horas de antecedência (até 4 horas por mês, de preferência de madrugada); falta de internet ou problema no aparelho da loja ou do cliente; atraso ou bloqueio de mensagens pelo próprio WhatsApp; e caso fortuito ou força maior.</li>
<li><b>Se não cumprirmos:</b> você ganha <b>1 dia grátis para cada hora (ou fração) fora do ar além do limite</b>, até 30 dias por mês. Basta pedir pelo atendimento em até 30 dias depois do mês afetado. O crédito é somado ao seu vencimento.</li>
<li><b>Cópias de segurança:</b> o banco de dados tem cópias automáticas do provedor (Cloudflare), que permitem restaurar dados recentes em caso de falha.</li>
<li><b>Suporte:</b> pelo WhatsApp e pelo e-mail da página, em dias úteis.</li></ul>

<h2 id="dpa">13. Acordo de Tratamento de Dados (lojas)</h2>
<p>Este item vale como contrato entre a loja (controladora) e nós (operadora) para os dados dos clientes da loja, conforme os arts. 37 a 40 da LGPD.</p>
<ol>
<li><b>Objeto:</b> guardar, mostrar e entregar à loja os pedidos e dados dos clientes dela, só para atender os pedidos.</li>
<li><b>Instruções:</b> tratamos esses dados só conforme as configurações e instruções da loja na plataforma e estes termos. Não usamos para nenhuma finalidade nossa, não vendemos e não usamos para treinar IA.</li>
<li><b>Confidencialidade:</b> só acessam esses dados as pessoas da nossa equipe que precisam, para suporte, e esse acesso fica registrado.</li>
<li><b>Segurança:</b> aplicamos as medidas do item 9 da Política de Privacidade.</li>
<li><b>Suboperadores:</b> a loja autoriza os fornecedores listados em <a href="/suboperadores">Suboperadores</a>. Avisamos novos suboperadores na sua área com pelo menos 30 dias de antecedência. Se não concordar, você pode cancelar e receber de volta os meses inteiros que faltam.</li>
<li><b>Direitos dos titulares:</b> encaminhamos à loja, em até 5 dias úteis, os pedidos que recebermos sobre os dados dela, e damos as ferramentas para atender (exportação e exclusão).</li>
<li><b>Incidentes:</b> avisamos a loja sem demora indevida, em até 2 dias úteis depois de confirmarmos um incidente que afete os dados dela, com as informações que tivermos para ela avaliar e, se for o caso, comunicar a ANPD.</li>
<li><b>Retenção e fim do contrato:</b> seguimos a <a href="/privacidade#retencao">tabela de retenção</a>. No fim, a loja pode baixar tudo e os dados são apagados.</li>
<li><b>Transferência internacional:</b> conforme o item 5 da Política de Privacidade.</li>
<li><b>Comprovação:</b> fornecemos, mediante pedido razoável, as informações necessárias para demonstrar o cumprimento deste acordo.</li></ol>

<h2 id="responsabilidade">14. Responsabilidade</h2>
<p>Respondemos pelos danos que causarmos por descumprimento destes termos ou da lei. Não respondemos pela relação de venda entre a loja e os clientes dela, pelo conteúdo enviado pela loja, por serviços de outras empresas que a loja escolher (como Z-API, CallMeBot, Evolution API ou webhooks) nem por falhas do próprio WhatsApp. Exceto quando a lei não permitir limitação (como em dolo, culpa grave ou nas relações de consumo em que a limitação é proibida), a nossa responsabilidade total fica limitada ao valor pago por você nos 12 meses anteriores ao fato.</p>

<h2 id="seguranca">15. Segurança e falhas encontradas</h2>
<p>Se encontrar uma falha de segurança, avise pelo e-mail do item 1 antes de divulgar. Não use a falha para acessar dados de outras pessoas. Respondemos e corrigimos o mais rápido possível.</p>

<h2 id="ia">16. Conteúdo gerado por inteligência artificial</h2>
<p>Os produtos, nomes e preços de exemplo dos modelos e parte dos nossos materiais de divulgação foram criados com auxílio de IA, são fictícios e estão identificados como exemplo. Não usamos dados de lojas ou clientes para treinar IA.</p>

<h2 id="comunicacoes">17. Comunicações</h2>
<p>Avisos sobre a sua conta (vencimento, cobrança, segurança e mudanças nestes termos) são necessários e aparecem na sua área. Novidades e ofertas só são enviadas se você marcar essa opção, que vem desmarcada e pode ser desligada a qualquer momento na sua área ou pelo link "descadastrar" de cada mensagem.</p>

<h2 id="mudancas">18. Mudanças nestes termos</h2>
<p>Avisamos mudanças importantes na sua área com pelo menos 30 dias de antecedência e pedimos um novo aceite. Se não concordar, você pode cancelar e pedir o reembolso dos meses inteiros que faltam.</p>

<h2 id="lei">19. Lei e foro</h2>
<p>Vale a lei brasileira. Quando houver relação de consumo, o foro é o do domicílio do consumidor. Nos demais casos, o foro é o da sede da empresa indicada no item 1.</p>`;
}

function reembolso(plat) {
  return `<h1>Política de Reembolso</h1>${V(VERSAO_TERMOS)}
<div class="resumo"><b>Resumo:</b> desistiu em até 7 dias do pagamento, devolvemos tudo. No plano anual, depois disso, devolvemos os meses inteiros que faltam. O pedido é feito em um clique na sua área.</div>
${tabela(["Situação", "O que acontece"], [
    ["Teste grátis", "Nada é cobrado. Não há o que reembolsar."],
    ["Até 7 dias corridos depois do pagamento (qualquer plano)", "<b>Devolução integral</b>. É o direito de arrependimento do art. 49 do Código de Defesa do Consumidor."],
    ["Plano mensal, depois de 7 dias", "Não há devolução do mês em curso. Você pode cancelar e a página fica no ar até o fim do mês pago."],
    ["Plano anual, depois de 7 dias", "<b>Devolvemos os meses inteiros que faltam</b>: valor pago ÷ 12 × número de meses inteiros até o vencimento."],
    ["Cobrança errada ou em dobro", "Devolvemos o valor cobrado a mais e, quando a lei garantir, em dobro (art. 42 do CDC)."],
    ["Mudança dos termos ou de suboperador com a qual você não concorde", "Devolução dos meses inteiros que faltam."],
  ])}
<h2>Como pedir</h2>
<ol><li>Entre na sua área e abra a aba <b>Assinatura e conta</b>.</li>
<li>Toque em <b>Pedir reembolso</b>. O valor é calculado na hora pelas regras acima e aparece antes de você confirmar.</li>
<li>Informe a chave PIX para a devolução.</li></ol>
<p>Também dá para pedir pelo atendimento (dados abaixo). Pagamos por PIX em até 7 dias corridos depois do pedido. Quando o reembolso é pago, o período devolvido deixa de valer e a página é pausada.</p>
${contato(plat)}`;
}

function cookies(plat) {
  return `<h1>Cookies e armazenamento</h1>${V(VERSAO_PRIVACIDADE)}
<div class="resumo"><b>Resumo:</b> só usamos o necessário para o site funcionar. Não há cookies de publicidade, de estatística nem rastreadores de terceiros. Se um dia passarmos a usar algum, ele só vai carregar depois que você permitir.</div>
<h2>O que gravamos</h2>
${tabela(["Nome", "Tipo", "Para quê", "Duração"], [
    ["<code>sessao</code>", "Cookie essencial (HttpOnly)", "Manter o dono da loja conectado na Área do dono.", "30 dias ou até sair"],
    ["<code>painel</code>", "Cookie essencial (HttpOnly)", "Manter a equipe da plataforma conectada no painel.", "7 dias ou até sair"],
    ["<code>mw7-consentimento</code>", "Armazenamento local, essencial", "Lembrar a sua escolha sobre cookies.", "Até você mudar ou apagar"],
    ["<code>modoTotem</code> e <code>senha</code>", "Armazenamento local, essencial", "Fazer o tablet da loja funcionar como totem e numerar as senhas.", "Até a loja desligar"],
    ["<code>cliente</code>", "Armazenamento local, <b>opcional</b>", "Lembrar o seu nome, WhatsApp e endereço para o próximo pedido nesta loja. Só grava se você marcar \"Lembrar meus dados neste aparelho\".", "Até você desmarcar ou apagar"],
    ["Cloudflare Turnstile", "Essencial de segurança, de terceiro", "Verificar que é uma pessoa, e não um robô, nos formulários de cadastro, pedido e solicitação. Só carrega nesses formulários. Os dados técnicos que ele usa no navegador são definidos pela Cloudflare (veja a política de privacidade do Turnstile, da Cloudflare).", "Definida pela Cloudflare"],
  ])}
<p>As fontes de letra são entregues pelo nosso próprio servidor. O seu navegador não se conecta ao Google para carregá-las.</p>
<h2>Como mudar a sua escolha</h2>
<p>Use o link <a href="#" data-cookies>Preferências de cookies</a>, que fica no rodapé de todas as páginas. Lá você também apaga os dados de pedido lembrados neste aparelho. Também dá para apagar tudo nas configurações do seu navegador.</p>`;
}

function suboperadores(plat) {
  return `<h1>Suboperadores e fornecedores</h1>${V(VERSAO_PRIVACIDADE)}
<p>Estas são as empresas que tratam dados pessoais para a plataforma funcionar. Avisamos novos suboperadores na Área do dono com pelo menos 30 dias de antecedência.</p>
<h2>Suboperadores</h2>
${tabela(["Empresa", "Para quê", "Quais dados", "Onde"], [
    ["Cloudflare, Inc.", "Hospedagem do site, banco de dados (D1), armazenamento de fotos (KV), rede de entrega, agendamento das limpezas automáticas e verificação anti-robô (Turnstile).", "Todos os dados da plataforma.", "Estados Unidos (banco de dados na América do Norte) e rede mundial"],
    ["Meta Platforms, Inc. (WhatsApp Business Cloud API)", "Avisar a loja de cada pedido novo, só quando a loja liga o \"WhatsApp oficial\".", "Nome da loja, número do pedido, nome do cliente, forma de pedido, telefone e endereço de entrega, itens, total e observação.", "Estados Unidos e rede mundial"],
  ])}
<h2>Integrações escolhidas pela loja</h2>
<p>Se a loja configurar uma destas opções na aba WhatsApp, enviamos o aviso de cada pedido ao serviço escolhido, por ordem dela. A loja contrata esse serviço diretamente e responde por ele.</p>
${tabela(["Serviço", "Quem é", "Quais dados"], [
    ["CallMeBot", "Serviço de terceiros, gratuito", "Texto do aviso do pedido"],
    ["Z-API", "Serviço de terceiros, pago pela loja", "Texto do aviso do pedido"],
    ["Evolution API", "Servidor próprio da loja", "Texto do aviso do pedido"],
    ["Webhook (n8n, Make e outros)", "Endereço indicado pela loja", "Dados completos do pedido"],
  ])}
<h2>Fornecedores sem acesso a dados pessoais</h2>
${tabela(["Empresa", "Para quê"], [
    ["Google (Google Fonts)", "Arquivos das fontes de letra. Quem baixa é o nosso servidor, então o Google não recebe o IP nem dados dos visitantes."],
    ["GitHub, Inc.", "Guarda o código-fonte do sistema. Não contém dados de lojas nem de clientes."],
  ])}`;
}

function licencas(plat) {
  return `<h1>Licenças e créditos</h1>${V(VERSAO_TERMOS)}
<p>O software da plataforma ${esc(plat.nome)} é de nossa propriedade. Ele usa os componentes de terceiros abaixo, cada um sob a sua licença, que permite uso comercial. Os textos completos das licenças das bibliotecas estão em <a href="/s/lib/LICENCAS-TERCEIROS.txt">LICENCAS-TERCEIROS.txt</a>.</p>
<h2>Bibliotecas</h2>
${tabela(["Componente", "Uso", "Licença"], [
    ["read-excel-file 5.8.8", "Ler a planilha de produtos enviada pela loja", "MIT"],
    ["write-excel-file 4.1.1", "Gerar a planilha de produtos para baixar", "MIT"],
    ["fflate (dentro das duas acima)", "Compactação dos arquivos .xlsx", "MIT"],
    ["qrcode-generator 1.4.4 (Kazuhiko Arase)", "Gerar os QR codes. \"QR Code\" é marca registrada da DENSO WAVE INCORPORATED.", "MIT"],
    ["Cloudflare Turnstile", "Verificação anti-robô, carregada do servidor da Cloudflare", "Termos de serviço da Cloudflare"],
  ])}
<h2>Fontes de letra</h2>
<p>Todas as fontes dos modelos e da plataforma vêm do catálogo Google Fonts e são distribuídas sob licenças livres que permitem uso comercial em sites: SIL Open Font License 1.1, Apache License 2.0 ou Ubuntu Font Licence 1.0, conforme a família. A licença de cada uma pode ser conferida em fonts.google.com.</p>
<h2>Imagens, ícones e emojis</h2>
<ul><li>Os ícones e ilustrações dos modelos foram desenhados para a plataforma.</li>
<li>Os emojis aparecem com o conjunto de emojis do próprio aparelho de quem visita. A plataforma não distribui arquivos de emoji.</li>
<li>Não usamos fotos de bancos de imagens nos modelos. As fotos e logos de cada página são enviadas pela própria loja, que declara ter o direito de usá-las.</li>
<li>Os produtos, nomes e preços dos modelos são fictícios e foram criados com auxílio de inteligência artificial.</li></ul>
<h2>Marcas</h2>
<p>WhatsApp é marca da Meta Platforms, Inc. Excel é marca da Microsoft Corporation. Google Planilhas é marca da Google LLC. PIX é marca do Banco Central do Brasil. A citação dessas marcas serve só para explicar a compatibilidade e não indica parceria.</p>`;
}

function dados(plat, sitekey) {
  return `<h1>Seus dados</h1>${V(VERSAO_PRIVACIDADE)}
<p>Use esta página para exercer os seus direitos da LGPD ou para denunciar um conteúdo. Respondemos em até 15 dias. Pedidos sobre os dados de uma loja são encaminhados a ela em até 5 dias úteis.</p>
<div class="resumo"><b>É dono de uma loja?</b> Você resolve sozinho, na hora: entre na sua área, aba <b>Assinatura e conta</b>, e use <b>Baixar meus dados</b>, <b>Cancelar assinatura</b> ou <b>Excluir minha conta</b>.</div>
<form class="sol" id="f-sol" novalidate>
  <label>O que você precisa?<select id="s-tipo" required>
    <option value="">Escolha uma opção</option>
    <option value="acesso">Saber quais dados vocês têm sobre mim</option>
    <option value="correcao">Corrigir um dado</option>
    <option value="exclusao">Apagar os meus dados</option>
    <option value="portabilidade">Receber uma cópia dos meus dados (portabilidade)</option>
    <option value="revogacao">Retirar um consentimento</option>
    <option value="oposicao">Me opor a um uso dos meus dados</option>
    <option value="informacao">Saber com quem meus dados são compartilhados</option>
    <option value="conteudo">Denunciar conteúdo (direitos autorais, marca, imagem ou conteúdo ilegal)</option>
    <option value="outro">Outro assunto de privacidade</option></select></label>
  <label>Seu nome<input id="s-nome" autocomplete="name" maxlength="80" required></label>
  <label>E-mail ou WhatsApp para a resposta<input id="s-cont" autocomplete="email" maxlength="120" required></label>
  <label>Endereço da loja, se for sobre uma loja (opcional)<input id="s-loja" maxlength="60" placeholder="Ex.: pizzaria-do-ze" autocapitalize="none"></label>
  <label>Detalhes<textarea id="s-det" rows="5" maxlength="2000" aria-describedby="s-dica"></textarea></label>
  <small id="s-dica">Para denúncia de conteúdo, informe o endereço da página, o que é o conteúdo e qual direito ele viola. Não envie senhas nem documentos por aqui.</small>
  <div id="s-ts"></div>
  <p id="s-msg" role="status" aria-live="polite"></p>
  <button type="submit" id="s-ok">Enviar pedido</button>
</form>
<h2>Outras formas de contato</h2>${contato(plat)}
<script>
(function(){ const $=id=>document.getElementById(id); let ts=null, tk=null; const SK=${JSON.stringify(sitekey || null)};
  if(SK){ window.tsPronto=()=>{ ts=turnstile.render("#s-ts",{sitekey:SK,action:"solicitacao",language:"pt-br",callback:t=>tk=t,"expired-callback":()=>tk=null}); };
    const s=document.createElement("script"); s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=tsPronto"; s.async=true; document.head.appendChild(s); }
  $("f-sol").onsubmit=async e=>{ e.preventDefault(); const m=$("s-msg"), b=$("s-ok"); m.className=""; m.textContent="";
    const d={tipo:$("s-tipo").value,nome:$("s-nome").value.trim(),contato:$("s-cont").value.trim(),loja:$("s-loja").value.trim(),detalhe:$("s-det").value.trim(),turnstile:tk};
    if(!d.tipo){ m.className="erro"; m.textContent="Escolha o que você precisa."; $("s-tipo").focus(); return; }
    if(d.nome.length<2){ m.className="erro"; m.textContent="Digite o seu nome."; $("s-nome").focus(); return; }
    if(d.contato.length<6){ m.className="erro"; m.textContent="Informe um e-mail ou WhatsApp."; $("s-cont").focus(); return; }
    b.disabled=true; b.textContent="Enviando…";
    try{ const r=await fetch("/api/solicitacao",{method:"POST",headers:{"content-type":"application/json","x-yasmin":"1"},body:JSON.stringify(d)}); const j=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(j.erro||"Não foi possível enviar agora.");
      $("f-sol").reset(); m.className="ok"; m.textContent="Pedido recebido. Protocolo: "+j.protocolo+". Guarde este número.";
    }catch(err){ m.className="erro"; m.textContent=err.message; }
    b.disabled=false; b.textContent="Enviar pedido"; tk=null; if(ts!==null&&window.turnstile){ try{turnstile.reset(ts);}catch(_){} } };
})();
</script>`;
}

const PAGINAS = { privacidade: ["Política de Privacidade", privacidade], termos: ["Termos de Uso", termos], reembolso: ["Política de Reembolso", reembolso],
  cookies: ["Cookies e armazenamento", cookies], suboperadores: ["Suboperadores", suboperadores], licencas: ["Licenças e créditos", licencas], dados: ["Seus dados", dados] };
export function paginaLegal(rota, plat, origem, sitekey) {
  const [titulo, f] = PAGINAS[rota];
  return casca(rota, titulo, plat, f(plat, sitekey));
}
