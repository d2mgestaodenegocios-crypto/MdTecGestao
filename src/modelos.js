// 20 modelos de cardápio. Cada um: cores, fontes, layout e um cardápio inicial do tipo de negócio.
// layout: "grade" (cartões com foto) · "lista" (foto ao lado) · "quadro" (quadro de menu, sem foto) · "destaque" (fotos grandes)

const c = (id, nome, frase = "") => ({ id, nome, frase });
const p = (id, cat, nome, preco, desc = "", opcoes) => ({ id, nome, desc, cat, preco, disp: true, img: "", sempre: true, ...(opcoes ? { opcoes } : {}) });
// Variações em texto curto: "Tamanho: P / M / G +5; Adicionais (várias, opcional): Bacon +4 / Ovo +2"
function V(txt) {
  return txt.split(";").map((x) => x.trim()).filter(Boolean).map((parte) => {
    const m = /^(.+?)\s*(?:\(([^)]*)\))?\s*:\s*(.+)$/.exec(parte); const fl = (m[2] || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const mx = /ate\s*(\d+)/.exec(fl);
    const itens = m[3].split("/").map((o) => o.trim()).filter(Boolean).map((o) => { const pm = /^(.*?)\s*([+-])\s*([\d.,]+)$/.exec(o); return pm ? { nome: pm[1].trim(), preco: (pm[2] === "-" ? -1 : 1) * parseFloat(pm[3].replace(",", ".")) } : { nome: o, preco: 0 }; });
    return { nome: m[1].trim(), tipo: /varias|ate/.test(fl) ? "varias" : "uma", obrig: !/opcional/.test(fl), max: mx ? +mx[1] : 0, itens };
  });
}
// Formas de pedido prontas para cada ramo (a loja ajusta na aba Formas de pedido)
const PAG_TODOS = { pix: true, dinheiro: true, credito: true, debito: true };
const PED = {
  loja: { termo: "catalogo", tipos: { retirada: { on: true }, entrega: { on: true } }, pag: PAG_TODOS, taxa: 8 },
  servico: { termo: "servicos", tipos: { combinar: { on: true, rot: "Agendar pelo WhatsApp" }, local: { on: false } }, pag: PAG_TODOS },
  pet: { termo: "servicos", tipos: { combinar: { on: true, rot: "Agendar banho e tosa" }, retirada: { on: true }, entrega: { on: true } }, pag: PAG_TODOS, taxa: 6 },
  orcamento: { termo: "catalogo", tipos: { combinar: { on: true, rot: "Pedir orçamento no WhatsApp" }, retirada: { on: true } }, pag: PAG_TODOS },
  flores: { termo: "catalogo", tipos: { entrega: { on: true }, retirada: { on: true } }, pag: PAG_TODOS, taxa: 12 },
  farmacia: { termo: "catalogo", tipos: { entrega: { on: true }, retirada: { on: true } }, pag: PAG_TODOS, taxa: 5, minimo: 20 },
  delivery: { termo: "cardapio", tipos: { local: { on: true }, viagem: { on: true }, entrega: { on: true } }, pag: PAG_TODOS, taxa: 7 },
  hotel: { termo: "cardapio", tipos: { mesa: { on: true, rot: "No quarto" }, viagem: { on: true, rot: "Retirar no restaurante" } }, mesaNome: "Quarto" },
  cowork: { termo: "cardapio", tipos: { mesa: { on: true, rot: "Na minha estação" }, viagem: { on: true, rot: "Retirar no balcão" } }, mesaNome: "Estação" },
  lavanderia: { termo: "servicos", tipos: { retirada: { on: true, rot: "Deixar e buscar na loja" }, entrega: { on: true, rot: "Coleta e entrega em casa" } }, pag: PAG_TODOS, taxa: 10 },
  consulta: { termo: "servicos", tipos: { combinar: { on: true, rot: "Agendar pelo WhatsApp" } }, pag: PAG_TODOS },
  orcamentoServ: { termo: "servicos", tipos: { combinar: { on: true, rot: "Pedir orçamento no WhatsApp" } }, pag: PAG_TODOS },
};


// Atalho para os modelos da linha premium: categorias e pratos em formato curto
function M(id, nome, negocio, layout, estilo, [ft, fx], cores, premium, destaque, titulo, slogan, grupos, extra = {}) {
  const g = (f) => { const [fam, ax] = f.split(":"); return fam.replace(/ /g, "+") + (ax ? ":" + ax : ""); };
  const corpo = /:/.test(fx) ? g(fx) : g(fx) + (/(Lato|Mali|Patrick Hand|Pangolin)/.test(fx) ? "" : ":wght@400;600;700");
  const categorias = [], produtos = []; let n = 0;
  grupos.forEach(([cat, ...itens], i) => { const cid = "c" + (i + 1); categorias.push(c(cid, cat)); itens.forEach(([nm, pr, ds, op]) => produtos.push(p("p" + ++n, cid, nm, pr, ds || "", op ? V(op) : undefined))); });
  const escuro = ["neon", "vidro"].includes(estilo) || parseInt(cores.bg.replace("#", "").slice(0, 2), 16) < 60;
  return { id, nome, negocio, layout, estilo, premium, destaque, escuro, fontes: { titulo: ft.split(":")[0], texto: fx.split(":")[0], gf: g(ft) + "&family=" + corpo }, cores, titulo, slogan, categorias, produtos, ramo: extra.ramo || "comida", pedidos: extra.pedidos, intl: !!extra.intl };
}
export const MODELOS = [
  {
    destaque: true, id: "lanchonete", nome: "Lanchonete Clássica", negocio: "Lanchonete e almoço",
    layout: "grade", fontes: { titulo: "Kaushan Script", texto: "Figtree", gf: "Kaushan+Script&family=Figtree:wght@400;500;600;700;800" },
    cores: { p: "#5e0b17", pe: "#3a0610", a: "#c9963e", ac: "#ecc983", af: "#f6e7c6", bg: "#f8f0e1", card: "#ffffff", papel: "#fffbf3", tx: "#2c1913", sv: "#7a6253", ln: "#e8d8b8", promo: "#b5361f", so: "#f8f0e1" },
    titulo: "Cardápio do Almoço", slogan: "Toque no prato para adicionar",
    categorias: [c("c1", "Pratos", "Comida caseira feita na hora"), c("c2", "Lanches"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Prato Feito", 22, "Arroz, feijão, salada e carne do dia"), p("p2", "c1", "Frango Grelhado", 24), p("p3", "c1", "Bife Acebolado", 26),
      p("p4", "c2", "X-Burguer", 16), p("p5", "c2", "Misto Quente", 9), p("p6", "c2", "Pastel de Carne", 8),
      p("p7", "c3", "Refrigerante Lata", 6), p("p8", "c3", "Suco Natural", 8, "Copo 400 ml")],
  },
  {
    id: "marmitaria", nome: "Marmitaria Caseira", negocio: "Marmitaria e self-service",
    layout: "lista", fontes: { titulo: "Caveat Brush", texto: "Nunito", gf: "Caveat+Brush&family=Nunito:wght@400;600;700;800" },
    cores: { p: "#3f5a2a", pe: "#2b3f1c", a: "#e0a234", ac: "#f6d488", af: "#f3ead2", bg: "#f7f3ea", card: "#ffffff", papel: "#fdfbf5", tx: "#26301c", sv: "#6b705c", ln: "#e2dcc6", promo: "#c0472b", so: "#f7f3ea" },
    titulo: "Marmitas do Dia", slogan: "Comida de casa, feita com carinho",
    categorias: [c("c1", "Marmitas", "Escolha o tamanho"), c("c2", "Mistura extra"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Marmita Pequena", 18, "Arroz, feijão, salada e 1 mistura"), p("p2", "c1", "Marmita Média", 22, "Arroz, feijão, salada e 2 misturas"), p("p3", "c1", "Marmita Grande", 27, "Arroz, feijão, salada e 3 misturas"),
      p("p4", "c2", "Frango Assado", 8), p("p5", "c2", "Carne de Panela", 10), p("p6", "c2", "Ovo Frito", 3),
      p("p7", "c3", "Suco de Laranja", 7), p("p8", "c3", "Água Mineral", 3)],
  },
  {
    destaque: true, id: "pizzaria", nome: "Pizzaria Napolitana", negocio: "Pizzaria",
    layout: "destaque", fontes: { titulo: "Abril Fatface", texto: "Karla", gf: "Abril+Fatface&family=Karla:wght@400;500;600;700;800" },
    cores: { p: "#a3241b", pe: "#6e140e", a: "#2f6b3a", ac: "#fbe8c8", af: "#f6e2d6", bg: "#fbf6ef", card: "#ffffff", papel: "#fffaf3", tx: "#2a1714", sv: "#7d625a", ln: "#ecd9cc", promo: "#2f6b3a", so: "#fff7ec" },
    titulo: "Nossas Pizzas", slogan: "Massa de longa fermentação, forno a lenha",
    categorias: [c("c1", "Pizzas Tradicionais"), c("c2", "Pizzas Especiais"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Margherita", 45, "Molho de tomate, muçarela e manjericão"), p("p2", "c1", "Calabresa", 44, "Calabresa fatiada e cebola"), p("p3", "c1", "Portuguesa", 48),
      p("p4", "c2", "Quatro Queijos", 52), p("p5", "c2", "Frango com Catupiry", 50), p("p6", "c2", "Pepperoni", 54),
      p("p7", "c3", "Refrigerante 2 L", 14), p("p8", "c3", "Suco 1 L", 12)],
  },
  {
    destaque: true, id: "hamburgueria", nome: "Hamburgueria Artesanal", negocio: "Hamburgueria",
    layout: "grade", escuro: true, fontes: { titulo: "Bebas Neue", texto: "Barlow", gf: "Bebas+Neue&family=Barlow:wght@400;500;600;700;800" },
    cores: { p: "#121212", pe: "#000000", a: "#f2b705", ac: "#f2b705", af: "#2b2513", bg: "#1b1a18", card: "#252421", papel: "#211f1c", tx: "#f4efe6", sv: "#b3aa99", ln: "#3a3732", promo: "#f25c05", so: "#f4efe6" },
    titulo: "Burgers", slogan: "Blend da casa, pão brioche, chapa quente",
    categorias: [c("c1", "Burgers"), c("c2", "Acompanhamentos"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Clássico", 29, "Blend 160 g, cheddar, picles e molho da casa"), p("p2", "c1", "Bacon Duplo", 39, "2 blends, bacon e cheddar"), p("p3", "c1", "Smash Salada", 27),
      p("p4", "c2", "Batata Rústica", 16), p("p5", "c2", "Onion Rings", 18), p("p6", "c3", "Milkshake", 19, "Chocolate, morango ou baunilha"),
      p("p7", "c3", "Refrigerante Lata", 7), p("p8", "c3", "Chá Gelado", 8)],
  },
  {
    destaque: true, id: "acaiteria", nome: "Açaiteria Tropical", negocio: "Açaí e sorvetes",
    layout: "destaque", fontes: { titulo: "Fredoka", texto: "Nunito Sans", gf: "Fredoka:wght@500;600;700&family=Nunito+Sans:wght@400;600;700;800" },
    cores: { p: "#4b1d5c", pe: "#2f1039", a: "#8bc34a", ac: "#d7f5a8", af: "#efe3f3", bg: "#f8f3fa", card: "#ffffff", papel: "#fdf9fe", tx: "#2a1631", sv: "#6f5a78", ln: "#e6d7ec", promo: "#d9366b", so: "#f8f3fa" },
    titulo: "Monte seu Açaí", slogan: "Cremoso, gelado e do seu jeito",
    categorias: [c("c1", "Açaí no copo"), c("c2", "Adicionais"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Açaí 300 ml", 14), p("p2", "c1", "Açaí 500 ml", 19), p("p3", "c1", "Açaí 700 ml", 25),
      p("p4", "c2", "Leite Ninho", 3), p("p5", "c2", "Granola", 2), p("p6", "c2", "Morango", 4), p("p7", "c2", "Paçoca", 2),
      p("p8", "c3", "Água de Coco", 7)],
  },
  {
    id: "cafeteria", nome: "Cafeteria", negocio: "Café e confeitaria",
    layout: "lista", fontes: { titulo: "DM Serif Display", texto: "Work Sans", gf: "DM+Serif+Display&family=Work+Sans:wght@400;500;600;700" },
    cores: { p: "#3b2a20", pe: "#24180f", a: "#c08b5c", ac: "#ecd2b4", af: "#f1e6da", bg: "#f6f1ea", card: "#fffdfa", papel: "#fbf7f1", tx: "#2b211b", sv: "#776657", ln: "#e5dacd", promo: "#9c4a2f", so: "#f6f1ea" },
    titulo: "Cafés & Doces", slogan: "Grãos especiais, moídos na hora",
    categorias: [c("c1", "Cafés"), c("c2", "Para acompanhar"), c("c3", "Gelados")],
    produtos: [p("p1", "c1", "Espresso", 6), p("p2", "c1", "Cappuccino", 11), p("p3", "c1", "Latte", 12), p("p4", "c1", "Mocha", 13),
      p("p5", "c2", "Pão de Queijo", 6), p("p6", "c2", "Croissant", 12), p("p7", "c2", "Bolo do Dia", 10, "Fatia"),
      p("p8", "c3", "Café Gelado", 14)],
  },
  {
    id: "padaria", nome: "Padaria do Bairro", negocio: "Padaria",
    layout: "grade", fontes: { titulo: "Yeseva One", texto: "Mulish", gf: "Yeseva+One&family=Mulish:wght@400;600;700;800" },
    cores: { p: "#8a5a1f", pe: "#5f3c12", a: "#d9a441", ac: "#fbe3ad", af: "#f7ecd6", bg: "#fbf6ec", card: "#ffffff", papel: "#fffbf2", tx: "#33240f", sv: "#806a4c", ln: "#eadcc0", promo: "#b8452b", so: "#fff8ea" },
    titulo: "Fornadas do Dia", slogan: "Pão quentinho toda hora",
    categorias: [c("c1", "Pães"), c("c2", "Salgados"), c("c3", "Café da manhã")],
    produtos: [p("p1", "c1", "Pão Francês", 0.9, "Unidade"), p("p2", "c1", "Pão de Forma Caseiro", 12), p("p3", "c1", "Pão Doce", 5),
      p("p4", "c2", "Coxinha", 7), p("p5", "c2", "Esfirra", 6), p("p6", "c2", "Enroladinho", 6),
      p("p7", "c3", "Pão na Chapa", 6), p("p8", "c3", "Café com Leite", 6)],
  },
  {
    destaque: true, id: "sushi", nome: "Sushi & Japonês", negocio: "Culinária japonesa",
    layout: "lista", escuro: true, fontes: { titulo: "Zen Antique", texto: "Zen Kaku Gothic New", gf: "Zen+Antique&family=Zen+Kaku+Gothic+New:wght@400;500;700" },
    cores: { p: "#0f0f10", pe: "#000000", a: "#c8102e", ac: "#f3ece0", af: "#2a1d1e", bg: "#151516", card: "#1e1e20", papel: "#19191b", tx: "#f3ece0", sv: "#a9a296", ln: "#2f2e30", promo: "#e2384f", so: "#f3ece0" },
    titulo: "Menu Japonês", slogan: "Peixe fresco, corte na hora",
    categorias: [c("c1", "Combinados"), c("c2", "Sushis e Sashimis"), c("c3", "Quentes")],
    produtos: [p("p1", "c1", "Combinado 20 peças", 69), p("p2", "c1", "Combinado 40 peças", 129), p("p3", "c2", "Sashimi de Salmão", 39, "10 fatias"),
      p("p4", "c2", "Uramaki Filadélfia", 32, "8 peças"), p("p5", "c2", "Hot Roll", 28, "10 peças"), p("p6", "c3", "Yakisoba", 42),
      p("p7", "c3", "Guioza", 26, "6 unidades"), p("p8", "c3", "Missoshiru", 12)],
  },
  {
    id: "sorveteria", nome: "Sorveteria Candy", negocio: "Sorveteria",
    layout: "destaque", fontes: { titulo: "Chewy", texto: "Quicksand", gf: "Chewy&family=Quicksand:wght@500;600;700" },
    cores: { p: "#ef7aa6", pe: "#c95683", a: "#46c2b0", ac: "#ffffff", af: "#fde8f0", bg: "#fff6fa", card: "#ffffff", papel: "#fffafc", tx: "#3d2433", sv: "#8a6a7c", ln: "#f6d9e5", promo: "#1f9e8c", so: "#ffffff" },
    titulo: "Sorvetes", slogan: "Escolha seus sabores favoritos",
    categorias: [c("c1", "Casquinhas e copos"), c("c2", "Sundaes"), c("c3", "Picolés")],
    produtos: [p("p1", "c1", "1 Bola", 8), p("p2", "c1", "2 Bolas", 13), p("p3", "c1", "3 Bolas", 17),
      p("p4", "c2", "Sundae de Chocolate", 18), p("p5", "c2", "Banana Split", 22), p("p6", "c3", "Picolé de Fruta", 5), p("p7", "c3", "Picolé Cremoso", 7),
      p("p8", "c2", "Milkshake", 18)],
  },
  {
    id: "doceria", nome: "Doceria Fina", negocio: "Doceria e confeitaria",
    layout: "destaque", fontes: { titulo: "Pacifico", texto: "Poppins", gf: "Pacifico&family=Poppins:wght@400;500;600;700" },
    cores: { p: "#5a2e2a", pe: "#3c1d1a", a: "#e8a0a6", ac: "#f9d6d9", af: "#f8e7e6", bg: "#fcf5f3", card: "#ffffff", papel: "#fffaf9", tx: "#3a211e", sv: "#87655f", ln: "#f0dcd8", promo: "#c0485a", so: "#fbeae8" },
    titulo: "Doces & Bolos", slogan: "Feitos à mão, com ingredientes selecionados",
    categorias: [c("c1", "Bolos"), c("c2", "Doces finos"), c("c3", "Tortas")],
    produtos: [p("p1", "c1", "Bolo de Pote", 14), p("p2", "c1", "Fatia de Red Velvet", 16), p("p3", "c1", "Bolo de Cenoura", 12),
      p("p4", "c2", "Brigadeiro Gourmet", 4.5), p("p5", "c2", "Bem-casado", 6), p("p6", "c2", "Caixa com 6 Doces", 25),
      p("p7", "c3", "Torta de Limão", 15, "Fatia"), p("p8", "c3", "Banoffee", 17, "Fatia")],
  },
  {
    id: "boteco", nome: "Boteco", negocio: "Bar e petiscos",
    layout: "quadro", escuro: true, fontes: { titulo: "Alfa Slab One", texto: "Roboto Condensed", gf: "Alfa+Slab+One&family=Roboto+Condensed:wght@400;500;700" },
    cores: { p: "#173b2b", pe: "#0d2419", a: "#f2c230", ac: "#f2c230", af: "#25402f", bg: "#132a20", card: "#183528", papel: "#163023", tx: "#f3eedd", sv: "#b7c3b0", ln: "#2c4c3b", promo: "#ff7b4a", so: "#f3eedd" },
    titulo: "Petiscos & Bebidas", slogan: "Cerveja gelada e porção caprichada",
    categorias: [c("c1", "Porções"), c("c2", "Cervejas"), c("c3", "Drinks")],
    produtos: [p("p1", "c1", "Batata Frita", 28), p("p2", "c1", "Calabresa Acebolada", 34), p("p3", "c1", "Frango a Passarinho", 38), p("p4", "c1", "Torresmo", 32),
      p("p5", "c2", "Long Neck", 10), p("p6", "c2", "Cerveja 600 ml", 15), p("p7", "c3", "Caipirinha", 18), p("p8", "c3", "Gin Tônica", 25)],
  },
  {
    id: "churrascaria", nome: "Churrascaria", negocio: "Churrasco e carnes",
    layout: "lista", escuro: true, fontes: { titulo: "Oswald", texto: "Libre Franklin", gf: "Oswald:wght@500;600;700&family=Libre+Franklin:wght@400;500;600;700" },
    cores: { p: "#1a1412", pe: "#0c0908", a: "#e2621b", ac: "#f5b37a", af: "#33221a", bg: "#1d1715", card: "#27201d", papel: "#221b18", tx: "#f5ece4", sv: "#b9a89b", ln: "#3a2f2a", promo: "#ff8a3d", so: "#f5ece4" },
    titulo: "Na Brasa", slogan: "Carnes nobres, ponto do seu jeito",
    categorias: [c("c1", "Cortes"), c("c2", "Acompanhamentos"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Picanha 400 g", 79), p("p2", "c1", "Fraldinha 400 g", 59), p("p3", "c1", "Costela no Bafo", 64),
      p("p4", "c2", "Arroz Biro-biro", 18), p("p5", "c2", "Farofa da Casa", 12), p("p6", "c2", "Vinagrete", 10),
      p("p7", "c3", "Refrigerante 600 ml", 9), p("p8", "c3", "Cerveja 600 ml", 16)],
  },
  {
    id: "fit", nome: "Comida Saudável", negocio: "Saudável e fit",
    layout: "grade", fontes: { titulo: "Lexend", texto: "Lexend", gf: "Lexend:wght@400;500;600;700" },
    cores: { p: "#1f6f4a", pe: "#124a30", a: "#9ad06b", ac: "#e3f6cf", af: "#e7f3ea", bg: "#f4f8f3", card: "#ffffff", papel: "#fbfdfa", tx: "#18291f", sv: "#5d7166", ln: "#d8e6dc", promo: "#d65a31", so: "#f4f8f3" },
    titulo: "Leve & Nutritivo", slogan: "Refeições equilibradas, sabor de verdade",
    categorias: [c("c1", "Pratos"), c("c2", "Saladas e bowls"), c("c3", "Sucos")],
    produtos: [p("p1", "c1", "Frango com Batata-doce", 29, "450 kcal"), p("p2", "c1", "Tilápia com Legumes", 33), p("p3", "c1", "Escondidinho Fit", 28),
      p("p4", "c2", "Bowl de Quinoa", 31), p("p5", "c2", "Salada Caesar Leve", 26), p("p6", "c3", "Suco Verde", 12),
      p("p7", "c3", "Detox de Abacaxi", 12), p("p8", "c3", "Água de Coco", 8)],
  },
  {
    id: "pastelaria", nome: "Pastelaria", negocio: "Pastel e caldo de cana",
    layout: "grade", fontes: { titulo: "Bowlby One", texto: "Nunito", gf: "Bowlby+One&family=Nunito:wght@400;600;700;800" },
    cores: { p: "#e8591a", pe: "#b23f0c", a: "#ffd23f", ac: "#ffe58a", af: "#fff0d6", bg: "#fff8ec", card: "#ffffff", papel: "#fffcf5", tx: "#3a2111", sv: "#87674e", ln: "#f3dfc2", promo: "#c1121f", so: "#fff8ec" },
    titulo: "Pastéis", slogan: "Sequinho, crocante e recheado",
    categorias: [c("c1", "Pastéis salgados"), c("c2", "Pastéis doces"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Carne", 9), p("p2", "c1", "Queijo", 9), p("p3", "c1", "Frango com Catupiry", 10), p("p4", "c1", "Pizza", 10),
      p("p5", "c2", "Chocolate", 10), p("p6", "c2", "Banana com Canela", 9), p("p7", "c3", "Caldo de Cana 500 ml", 8), p("p8", "c3", "Refrigerante Lata", 6)],
  },
  {
    id: "foodtruck", nome: "Food Truck", negocio: "Food truck e lanches de rua",
    layout: "grade", fontes: { titulo: "Bungee", texto: "Rubik", gf: "Bungee&family=Rubik:wght@400;500;600;700" },
    cores: { p: "#0f4c5c", pe: "#08323d", a: "#ffb703", ac: "#ffd166", af: "#e3eef0", bg: "#f2f6f6", card: "#ffffff", papel: "#fafcfc", tx: "#13262b", sv: "#5a6f74", ln: "#d5e2e4", promo: "#e63946", so: "#f2f6f6" },
    titulo: "Na Rua", slogan: "Sabor de rua, qualidade de restaurante",
    categorias: [c("c1", "Lanches"), c("c2", "Porções"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Cachorro-quente Completo", 15), p("p2", "c1", "Wrap de Frango", 22), p("p3", "c1", "Sanduíche de Pernil", 24),
      p("p4", "c2", "Batata com Cheddar e Bacon", 22), p("p5", "c2", "Nuggets", 18), p("p6", "c3", "Limonada Suíça", 10),
      p("p7", "c3", "Refrigerante Lata", 6), p("p8", "c3", "Água", 4)],
  },
  {
    id: "mexicano", nome: "Mexicano", negocio: "Comida mexicana",
    layout: "lista", fontes: { titulo: "Rye", texto: "Cabin", gf: "Rye&family=Cabin:wght@400;500;600;700" },
    cores: { p: "#1d6f6a", pe: "#124b47", a: "#f2a541", ac: "#ffd9a0", af: "#fbeee0", bg: "#fdf6ee", card: "#ffffff", papel: "#fffbf6", tx: "#2a1f17", sv: "#7c6a5b", ln: "#efdfcd", promo: "#d64933", so: "#fdf6ee" },
    titulo: "¡Hola, Sabor!", slogan: "Tacos, burritos e nachos de verdade",
    categorias: [c("c1", "Tacos e burritos"), c("c2", "Para compartilhar"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Taco de Carne", 14, "Unidade"), p("p2", "c1", "Burrito de Frango", 32), p("p3", "c1", "Quesadilla", 28),
      p("p4", "c2", "Nachos com Guacamole", 34), p("p5", "c2", "Chili com Carne", 30), p("p6", "c3", "Limonada de Hibisco", 11),
      p("p7", "c3", "Horchata", 12), p("p8", "c3", "Refrigerante Lata", 7)],
  },
  {
    id: "nordestino", nome: "Sabor Nordestino", negocio: "Culinária nordestina",
    layout: "grade", fontes: { titulo: "Alegreya SC", texto: "Alegreya Sans", gf: "Alegreya+SC:wght@700;800&family=Alegreya+Sans:wght@400;500;700;800" },
    cores: { p: "#1e4e8c", pe: "#123563", a: "#f29e1d", ac: "#ffd08a", af: "#fbeeda", bg: "#fdf7ec", card: "#ffffff", papel: "#fffbf3", tx: "#2a2117", sv: "#7c6b57", ln: "#efe0c7", promo: "#c8361b", so: "#fdf7ec" },
    titulo: "Comida do Sertão", slogan: "Tempero de vó, porção de nordestino",
    categorias: [c("c1", "Pratos"), c("c2", "Petiscos"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Baião de Dois", 32), p("p2", "c1", "Carne de Sol com Macaxeira", 42), p("p3", "c1", "Galinha Caipira", 38),
      p("p4", "c2", "Tapioca de Queijo Coalho", 14), p("p5", "c2", "Escondidinho de Charque", 29), p("p6", "c2", "Cuscuz Recheado", 16),
      p("p7", "c3", "Suco de Cajá", 9), p("p8", "c3", "Caldo de Cana", 8)],
  },
  {
    id: "cantina", nome: "Cantina Italiana", negocio: "Massas e cantina",
    layout: "lista", fontes: { titulo: "Cormorant Garamond", texto: "Mulish", gf: "Cormorant+Garamond:wght@600;700&family=Mulish:wght@400;600;700" },
    cores: { p: "#244a3a", pe: "#162f25", a: "#b8892d", ac: "#ecd9a7", af: "#f2ece0", bg: "#f8f5ef", card: "#ffffff", papel: "#fcfaf6", tx: "#22201b", sv: "#6f6a5e", ln: "#e4ddcf", promo: "#9e2a2b", so: "#f8f5ef" },
    titulo: "Massas da Casa", slogan: "Massa fresca feita todos os dias",
    categorias: [c("c1", "Massas"), c("c2", "Entradas"), c("c3", "Sobremesas")],
    produtos: [p("p1", "c1", "Espaguete à Bolonhesa", 42), p("p2", "c1", "Fettuccine Alfredo", 46), p("p3", "c1", "Lasanha da Nonna", 49), p("p4", "c1", "Nhoque ao Sugo", 39),
      p("p5", "c2", "Bruschetta", 24), p("p6", "c2", "Carpaccio", 36), p("p7", "c3", "Tiramisù", 22), p("p8", "c3", "Panna Cotta", 19)],
  },
  {
    id: "espetinho", nome: "Espetinho", negocio: "Espetinho e churrasquinho",
    layout: "quadro", escuro: true, fontes: { titulo: "Anton", texto: "Archivo", gf: "Anton&family=Archivo:wght@400;500;600;700" },
    cores: { p: "#2a1a14", pe: "#170e0a", a: "#ff6b35", ac: "#ffb38a", af: "#3a241b", bg: "#21150f", card: "#2b1d16", papel: "#251912", tx: "#fbeee4", sv: "#c2ab9c", ln: "#432c21", promo: "#ffd23f", so: "#fbeee4" },
    titulo: "Espetinhos", slogan: "Na brasa, na hora",
    categorias: [c("c1", "Espetos"), c("c2", "Acompanhamentos"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Carne", 9), p("p2", "c1", "Frango com Bacon", 9), p("p3", "c1", "Linguiça", 8), p("p4", "c1", "Queijo Coalho", 8), p("p5", "c1", "Coração", 9),
      p("p6", "c2", "Mandioca Frita", 15), p("p7", "c2", "Farofa", 6), p("p8", "c3", "Cerveja Lata", 7)],
  },
  {
    id: "delivery", nome: "Delivery Moderno", negocio: "Qualquer negócio",
    layout: "lista", fontes: { titulo: "Manrope", texto: "Manrope", gf: "Manrope:wght@400;500;600;700;800" },
    cores: { p: "#1f2a44", pe: "#121a2e", a: "#3b82f6", ac: "#cfe0ff", af: "#e8eefb", bg: "#f5f7fb", card: "#ffffff", papel: "#fbfcfe", tx: "#151b2b", sv: "#5f6b85", ln: "#dfe5f0", promo: "#e4572e", so: "#f5f7fb" },
    titulo: "Cardápio", slogan: "Escolha, peça e retire",
    categorias: [c("c1", "Mais pedidos"), c("c2", "Pratos"), c("c3", "Bebidas")],
    produtos: [p("p1", "c1", "Combo da Casa", 35), p("p2", "c1", "Promo do Dia", 25), p("p3", "c2", "Prato Executivo", 29), p("p4", "c2", "Massa ao Molho", 32),
      p("p5", "c2", "Salada Completa", 27), p("p6", "c3", "Suco Natural", 9), p("p7", "c3", "Refrigerante Lata", 6), p("p8", "c3", "Água", 4)],
  },

  // ======== Linha Premium: estilos profissionais e tecnológicos ========
  M("tech-neon", "Tech Neon", "Dark kitchen e delivery", "grade", "neon", ["Orbitron:wght@500;700", "Exo 2"], { p: "#07070d", pe: "#000000", a: "#22e4ff", ac: "#22e4ff", af: "#101a2a", bg: "#0b0b14", card: "#12121e", papel: "#0e0e18", tx: "#e9f3ff", sv: "#8fa3c0", ln: "#1f2a40", promo: "#ff3dbb", so: "#e9f3ff" }, true, true,
    "Menu Digital", "Peça no totem, retire no balcão", [["Combos", ["Combo Byte", 39, "Burger, fritas e refri"], ["Combo Duplo", 52]], ["Burgers", ["Neon Burger", 32], ["Chicken Crispy", 29]], ["Bebidas", ["Soda Italiana", 12], ["Energético", 14]]]),
  M("cyber-burger", "Cyber Burger", "Hamburgueria moderna", "lista", "neon", ["Russo One", "Chakra Petch"], { p: "#0d0f0a", pe: "#000000", a: "#b6ff2e", ac: "#b6ff2e", af: "#1a2210", bg: "#101309", card: "#171b0f", papel: "#13170c", tx: "#f1f7e6", sv: "#a3b18a", ln: "#2a331b", promo: "#ff5a36", so: "#f1f7e6" }, true, false,
    "Burgers 2.0", "Smash na chapa, sem fila", [["Smash", ["Smash Simples", 22], ["Smash Duplo", 30], ["Smash Triplo", 38]], ["Extras", ["Fritas Cajun", 16], ["Molho da Casa", 4]], ["Bebidas", ["Milkshake", 18], ["Refri Lata", 7]]]),
  M("glass-lounge", "Glass Lounge", "Bar e lounge", "grade", "vidro", ["Syne:wght@600;800", "DM Sans"], { p: "#2a1250", pe: "#160830", a: "#ff7ad9", ac: "#ffd1f3", af: "rgba(255,255,255,.12)", bg: "#2b1458", card: "rgba(255,255,255,.10)", papel: "rgba(255,255,255,.06)", tx: "#fbf3ff", sv: "#cdb8e8", ln: "rgba(255,255,255,.18)", promo: "#ffd166", so: "#fbf3ff" }, true, true,
    "Lounge Menu", "Drinks autorais e petiscos", [["Drinks", ["Negroni", 34], ["Spritz", 32], ["Moscow Mule", 30]], ["Petiscos", ["Bruschettas", 28], ["Tábua de Frios", 69]], ["Sem álcool", ["Mocktail de Frutas", 22]]]),
  M("nordico", "Minimal Nórdico", "Café e bistrô", "lista", "minimal", ["Space Grotesk:wght@500;700", "Space Grotesk"], { p: "#ffffff", pe: "#f2f2f0", a: "#111111", ac: "#111111", af: "#f2f2ef", bg: "#fafaf8", card: "#ffffff", papel: "#ffffff", tx: "#111111", sv: "#6b6b66", ln: "#e4e4df", promo: "#c2410c", so: "#111111" }, true, false,
    "Menu", "Simples, fresco, bem feito", [["Café", ["Filtrado", 9], ["Flat White", 13]], ["Comida", ["Toast de Abacate", 24], ["Bowl de Iogurte", 19]], ["Doces", ["Cookie", 9], ["Cinnamon Roll", 14]]]),
  M("bistro", "Bistrô Francês", "Bistrô e restaurante", "lista", "luxo", ["Playfair Display:wght@500;700", "Lato:wght@400;700"], { p: "#14213d", pe: "#0b1426", a: "#c9a24a", ac: "#e8d3a0", af: "#f3eee3", bg: "#f7f4ee", card: "#ffffff", papel: "#fbf9f5", tx: "#1b1f2a", sv: "#6c6a64", ln: "#e2dccd", promo: "#8c2f39", so: "#f7f4ee" }, true, true,
    "La Carte", "Cozinha clássica, toque contemporâneo", [["Entradas", ["Sopa de Cebola", 32], ["Terrine", 38]], ["Pratos", ["Confit de Pato", 89], ["Boeuf Bourguignon", 92], ["Ratatouille", 64]], ["Sobremesas", ["Crème Brûlée", 29], ["Tarte Tatin", 31]]]),
  M("steakhouse", "Steakhouse Black", "Carnes premium", "lista", "luxo", ["Cinzel:wght@600;700", "Montserrat"], { p: "#0c0c0c", pe: "#000000", a: "#c8a25b", ac: "#e6c98f", af: "#1d1a14", bg: "#111111", card: "#191816", papel: "#151413", tx: "#f3eee5", sv: "#a89f90", ln: "#2c2924", promo: "#d9534f", so: "#f3eee5" }, true, true,
    "Cortes Nobres", "Dry aged, brasa e tempo", [["Cortes", ["Ancho 400 g", 119], ["Tomahawk 1 kg", 289], ["Bife de Chorizo", 109]], ["Acompanhamentos", ["Batata Rústica", 24], ["Legumes na Brasa", 26]], ["Vinhos", ["Malbec Taça", 38], ["Cabernet Garrafa", 189]]]),
  M("omakase", "Omakase", "Japonês premium", "quadro", "minimal", ["Noto Serif JP:wght@500;700", "Noto Sans JP"], { p: "#121212", pe: "#000000", a: "#d4af37", ac: "#e9dcc0", af: "#1b1b1b", bg: "#141414", card: "#1a1a1a", papel: "#171717", tx: "#efe9dc", sv: "#a39d90", ln: "#2c2c2c", promo: "#d64545", so: "#efe9dc" }, true, false,
    "Omakase", "Escolha do chef, peça por peça", [["Menus", ["Omakase 12 tempos", 290], ["Omakase 18 tempos", 390]], ["Nigiri", ["Otoro", 32, "Unidade"], ["Hamachi", 22, "Unidade"]], ["Bebidas", ["Saquê Junmai", 45], ["Chá Verde", 12]]]),
  M("wine-bar", "Wine Bar", "Vinhos e tábuas", "lista", "luxo", ["Cormorant:wght@600;700", "Raleway"], { p: "#4a0e1c", pe: "#2e0812", a: "#d9b26b", ac: "#f0dcb0", af: "#f4e9e6", bg: "#faf6f3", card: "#ffffff", papel: "#fdfaf8", tx: "#2b1418", sv: "#7c6266", ln: "#ead9d6", promo: "#4a0e1c", so: "#faf6f3" }, true, false,
    "Carta de Vinhos", "Taças, garrafas e harmonizações", [["Taças", ["Tinto da Casa", 28], ["Branco da Casa", 26], ["Espumante", 32]], ["Garrafas", ["Pinot Noir", 159], ["Chardonnay", 139]], ["Tábuas", ["Queijos", 79], ["Frios", 89]]]),
  M("gelato", "Gelato Pastel", "Gelateria", "destaque", "suave", ["Baloo 2:wght@600;800", "Nunito"], { p: "#8fd3c7", pe: "#2f7f73", a: "#ff8fab", ac: "#ffffff", af: "#e9f7f4", bg: "#f6fbfa", card: "#ffffff", papel: "#fbfefd", tx: "#23413c", sv: "#5f7c77", ln: "#d6ece8", promo: "#ff5d8f", so: "#ffffff" }, true, false,
    "Gelato", "Feito todos os dias, com fruta de verdade", [["Copinhos", ["Pequeno 2 sabores", 14], ["Médio 3 sabores", 18]], ["Casquinhas", ["Casquinha Simples", 12], ["Casquinha Coberta", 15]], ["Especiais", ["Affogato", 19], ["Sanduíche de Gelato", 16]]]),
  M("poke", "Poke Havaiano", "Poke e bowls", "destaque", "suave", ["Righteous", "Nunito Sans"], { p: "#0f766e", pe: "#0b524d", a: "#ff7f50", ac: "#ffe1d6", af: "#e6f4f2", bg: "#f4faf9", card: "#ffffff", papel: "#fafdfd", tx: "#123331", sv: "#55716e", ln: "#d3e8e5", promo: "#e8590c", so: "#f4faf9" }, true, false,
    "Monte seu Poke", "Base, proteína, toppings e molho", [["Pokes", ["Salmão Clássico", 42], ["Atum Picante", 45], ["Tofu Vegano", 36]], ["Extras", ["Abacate", 6], ["Edamame", 5]], ["Bebidas", ["Chá Gelado", 9], ["Kombucha", 14]]]),
  M("vegano", "Vegano Verde", "Vegano e natural", "grade", "minimal", ["Fraunces:wght@600;700", "Karla"], { p: "#2f5d3a", pe: "#1f4028", a: "#e9b949", ac: "#f6e3a8", af: "#edf3ec", bg: "#f6f8f4", card: "#ffffff", papel: "#fbfcfa", tx: "#1d2b20", sv: "#5c6d5f", ln: "#dbe4d9", promo: "#c8553d", so: "#f6f8f4" }, true, false,
    "100% Vegetal", "Comida de planta com sabor de verdade", [["Pratos", ["Moqueca de Banana", 38], ["Lasanha de Berinjela", 36]], ["Lanches", ["Burger de Grão-de-bico", 29], ["Wrap de Falafel", 26]], ["Sucos", ["Verde Detox", 12], ["Laranja com Gengibre", 11]]]),
  M("emporio", "Empório Gourmet", "Empório e delicatessen", "grade", "luxo", ["Libre Baskerville:wght@400;700", "Source Sans 3"], { p: "#3d2b1f", pe: "#241910", a: "#b08d57", ac: "#e3cfa6", af: "#f3ede3", bg: "#f8f5ef", card: "#ffffff", papel: "#fcfaf6", tx: "#2a1f17", sv: "#76695b", ln: "#e5dccd", promo: "#9b2c2c", so: "#f8f5ef" }, false, false,
    "Empório", "Seleção especial para levar para casa", [["Frios", ["Presunto Parma 100 g", 32], ["Salame Italiano 100 g", 22]], ["Queijos", ["Brie 150 g", 29], ["Parmesão 200 g", 34]], ["Mercearia", ["Azeite Extravirgem", 59], ["Geleia Artesanal", 24]]]),
  M("brunch", "Brunch", "Brunch e café da manhã", "destaque", "suave", ["Gloock", "Figtree"], { p: "#f2c14e", pe: "#d9a62b", a: "#2f4858", ac: "#2f4858", af: "#fdf3d8", bg: "#fffaf0", card: "#ffffff", papel: "#fffdf7", tx: "#2a2a24", sv: "#6f6a5c", ln: "#f0e4c4", promo: "#d1495b", so: "#2f4858" }, false, false,
    "Brunch", "Servido o dia todo", [["Pratos", ["Ovos Benedict", 36], ["Panqueca Americana", 29], ["Shakshuka", 34]], ["Pães", ["Croissant Recheado", 18], ["Toast de Ricota", 22]], ["Bebidas", ["Suco Verde", 12], ["Mimosa", 26]]]),
  M("coffee-lab", "Coffee Lab", "Cafés especiais", "quadro", "minimal", ["IBM Plex Mono:wght@500;700", "IBM Plex Sans"], { p: "#1b1b1b", pe: "#000000", a: "#e07a2e", ac: "#f5c79f", af: "#f1ece6", bg: "#f6f3ef", card: "#ffffff", papel: "#fbf9f6", tx: "#1d1b19", sv: "#6e6862", ln: "#e1dbd3", promo: "#b33c1a", so: "#f6f3ef" }, true, false,
    "COFFEE_LAB", "Métodos, origens e torra da casa", [["Espresso", ["Espresso", 7], ["Cortado", 9], ["Cappuccino", 12]], ["Filtrados", ["V60 Origem Única", 16], ["Aeropress", 15], ["Cold Brew", 16]], ["Grãos", ["Pacote 250 g", 59]]]),
  M("pizza-neon", "Pizza Neon", "Pizzaria delivery", "grade", "neon", ["Audiowide", "Rubik"], { p: "#0e0a12", pe: "#000000", a: "#ff2e4d", ac: "#ff6b81", af: "#22121a", bg: "#120d16", card: "#1b1420", papel: "#16101b", tx: "#fdf0f3", sv: "#b89aa5", ln: "#30222c", promo: "#ffd23f", so: "#fdf0f3" }, true, false,
    "Pizza Night", "Forno quente até tarde", [["Pizzas", ["Margherita", 49], ["Pepperoni", 56], ["Quatro Queijos", 54]], ["Doces", ["Chocolate com Morango", 52]], ["Bebidas", ["Refri 2 L", 14], ["Água com Gás", 5]]]),
  M("taco-fiesta", "Taco Fiesta", "Comida mexicana", "grade", "padrao", ["Lilita One", "Nunito"], { p: "#e63946", pe: "#b5232f", a: "#ffbe0b", ac: "#ffe08a", af: "#fff1e6", bg: "#fffaf3", card: "#ffffff", papel: "#fffdf9", tx: "#2b1d16", sv: "#7d6656", ln: "#f5e1cf", promo: "#2a9d8f", so: "#fffaf3" }, false, false,
    "Tacos & Cia", "Picante na medida", [["Tacos", ["Al Pastor", 16], ["Carnitas", 16], ["Pescado", 18]], ["Para dividir", ["Nachos Supremos", 38], ["Guacamole", 22]], ["Bebidas", ["Margarita", 28], ["Jarritos", 12]]]),
  M("arabe", "Esfiharia Árabe", "Culinária árabe", "lista", "luxo", ["Amiri:wght@400;700", "Cairo"], { p: "#0f4c5c", pe: "#0a3540", a: "#d4a017", ac: "#f2d98b", af: "#eef4f3", bg: "#f7f5ef", card: "#ffffff", papel: "#fbfaf6", tx: "#1f2a2c", sv: "#5f6b6b", ln: "#dfe2da", promo: "#b23a48", so: "#f7f5ef" }, false, false,
    "Sabores Árabes", "Receitas de família", [["Esfihas", ["Carne", 6], ["Queijo", 6], ["Zaatar", 6]], ["Pratos", ["Kibe Assado", 34], ["Charutinho", 32], ["Homus com Pão", 24]], ["Doces", ["Baklava", 9], ["Ataif", 8]]]),
  M("wok", "Wok Oriental", "Comida chinesa", "lista", "padrao", ["Teko:wght@500;600", "Noto Sans"], { p: "#a4161a", pe: "#660708", a: "#f6bd60", ac: "#fde4b3", af: "#fbeee6", bg: "#fdf7f2", card: "#ffffff", papel: "#fffbf8", tx: "#2b1b18", sv: "#7a625c", ln: "#f0ddd2", promo: "#2d6a4f", so: "#fdf7f2" }, false, false,
    "Wok", "Salteado na hora, fogo alto", [["Yakisoba", ["Tradicional", 39], ["Frutos do Mar", 52]], ["Pratos", ["Frango Xadrez", 38], ["Carne com Brócolis", 42]], ["Entradas", ["Rolinho Primavera", 16], ["Guioza", 24]]]),
  M("tailandes", "Thai Street", "Culinária tailandesa", "lista", "padrao", ["Mali:wght@600;700", "Mali"], { p: "#2b9348", pe: "#1b6b33", a: "#f77f00", ac: "#ffd7a3", af: "#eef7ef", bg: "#f7fbf6", card: "#ffffff", papel: "#fbfdfb", tx: "#1e2b20", sv: "#5c6c5e", ln: "#d9e8db", promo: "#d62828", so: "#f7fbf6" }, false, false,
    "Thai Street", "Agridoce, picante e perfumado", [["Pratos", ["Pad Thai", 46], ["Curry Verde", 48], ["Arroz Frito", 39]], ["Entradas", ["Satay de Frango", 28], ["Tom Yum", 32]], ["Bebidas", ["Chá Tailandês", 14]]]),
  M("hotdog-retro", "Hot Dog Retrô", "Cachorro-quente", "grade", "padrao", ["Shrikhand", "Work Sans"], { p: "#d62839", pe: "#a1192a", a: "#4ecdc4", ac: "#fff3b0", af: "#fff3e6", bg: "#fff9f0", card: "#ffffff", papel: "#fffdf8", tx: "#2a1c1c", sv: "#7a6262", ln: "#f3dfd2", promo: "#1a936f", so: "#fff9f0" }, false, false,
    "Hot Dogs", "Estilo diner americano", [["Dogs", ["Clássico", 14], ["Prensado", 16], ["Completo Paulista", 18]], ["Porções", ["Batata Palha Extra", 5], ["Onion Rings", 16]], ["Bebidas", ["Milkshake", 17], ["Refri Lata", 6]]]),
  M("crepe", "Crepe & Waffle", "Crepes e waffles", "destaque", "suave", ["Sniglet:wght@400;800", "Nunito"], { p: "#7b4b94", pe: "#583570", a: "#ffc857", ac: "#ffe7ad", af: "#f4ecf7", bg: "#fbf8fc", card: "#ffffff", papel: "#fdfcfe", tx: "#2e2233", sv: "#6f6175", ln: "#e8dded", promo: "#e4572e", so: "#fbf8fc" }, false, false,
    "Crepes & Waffles", "Doce ou salgado, feito na hora", [["Crepes", ["Frango com Catupiry", 26], ["Nutella com Morango", 28]], ["Waffles", ["Clássico com Mel", 22], ["Com Sorvete", 27]], ["Bebidas", ["Chocolate Quente", 14]]]),
  M("tapiocaria", "Tapiocaria", "Tapiocas e cuscuz", "grade", "padrao", ["Rozha One", "Hind"], { p: "#d35400", pe: "#a04000", a: "#16a085", ac: "#ffe0b8", af: "#fdf0e5", bg: "#fffaf4", card: "#ffffff", papel: "#fffdf9", tx: "#2e2015", sv: "#7c6650", ln: "#f3e0cc", promo: "#16a085", so: "#fffaf4" }, false, false,
    "Tapiocas", "Massa fresquinha, recheio generoso", [["Salgadas", ["Carne de Sol com Queijo", 18], ["Frango com Catupiry", 16]], ["Doces", ["Coco com Leite Condensado", 14], ["Banana com Canela", 13]], ["Cuscuz", ["Cuscuz com Ovo", 12]]]),
  M("praia", "Quiosque de Praia", "Praia e quiosque", "grade", "suave", ["Grandstander:wght@600;800", "Nunito"], { p: "#00a6a6", pe: "#007a7a", a: "#ffcb77", ac: "#fff4dc", af: "#e6f7f7", bg: "#fdfaf3", card: "#ffffff", papel: "#fffdf8", tx: "#183b3b", sv: "#5a7676", ln: "#d6eded", promo: "#fe6d73", so: "#ffffff" }, false, false,
    "Pé na Areia", "Gelado, rápido e sem sair do sol", [["Porções", ["Isca de Peixe", 49], ["Camarão Alho e Óleo", 69]], ["Bebidas", ["Água de Coco", 10], ["Caipirinha", 22], ["Cerveja Lata", 9]], ["Sobremesas", ["Picolé de Fruta", 7]]]),
  M("cervejaria", "Cervejaria Artesanal", "Cervejaria e brewpub", "quadro", "luxo", ["Holtwood One SC", "Barlow Condensed"], { p: "#1f1a14", pe: "#0f0c09", a: "#e3a72f", ac: "#f3cf7a", af: "#2a221a", bg: "#18140f", card: "#211b15", papel: "#1c1712", tx: "#f5ecd9", sv: "#b8a888", ln: "#3a3024", promo: "#e8590c", so: "#f5ecd9" }, true, false,
    "Torneiras", "Cervejas da casa, servidas frescas", [["Chopes", ["Pilsen 400 ml", 16], ["IPA 400 ml", 22], ["Stout 400 ml", 24]], ["Para petiscar", ["Pretzel com Mostarda", 24], ["Bolinho de Costela", 34]], ["Growler", ["Growler 1 L", 45]]]),
  M("coquetelaria", "Coquetelaria", "Bar de drinks", "lista", "vidro", ["Poiret One", "Josefin Sans"], { p: "#0b1d3a", pe: "#06112a", a: "#f4c95d", ac: "#fbe6a8", af: "rgba(255,255,255,.10)", bg: "#0f2347", card: "rgba(255,255,255,.08)", papel: "rgba(255,255,255,.05)", tx: "#f2f5fb", sv: "#b9c4da", ln: "rgba(255,255,255,.16)", promo: "#ff7b9c", so: "#f2f5fb" }, true, false,
    "Cocktails", "Clássicos e autorais", [["Clássicos", ["Old Fashioned", 38], ["Dry Martini", 36]], ["Autorais", ["Maracujá Defumado", 34], ["Gin Tropical", 32]], ["Sem álcool", ["Tônica de Frutas", 19]]]),
  M("cantina-escolar", "Cantina Escolar", "Cantina e lanchonete escolar", "grade", "suave", ["Patrick Hand", "Nunito"], { p: "#3a86ff", pe: "#2563c9", a: "#ffbe0b", ac: "#fff2c2", af: "#eaf2ff", bg: "#f7faff", card: "#ffffff", papel: "#fbfdff", tx: "#1b2a44", sv: "#5c6b85", ln: "#dbe6f7", promo: "#fb5607", so: "#ffffff" }, false, false,
    "Cantina", "Lanche gostoso para o intervalo", [["Lanches", ["Pão de Queijo", 5], ["Misto Quente", 8], ["Salgado Assado", 7]], ["Bebidas", ["Suco de Caixinha", 4], ["Achocolatado", 5]], ["Frutas", ["Salada de Frutas", 7]]]),
  M("executivo", "Restaurante Executivo", "Almoço corporativo", "lista", "minimal", ["Public Sans:wght@600;800", "Public Sans"], { p: "#1d3557", pe: "#13243c", a: "#457b9d", ac: "#cfe3f0", af: "#edf2f7", bg: "#f6f8fb", card: "#ffffff", papel: "#fbfcfe", tx: "#16202e", sv: "#5b6878", ln: "#dde4ed", promo: "#e63946", so: "#f6f8fb" }, true, false,
    "Executivo do Dia", "Entrada, prato e sobremesa", [["Executivos", ["Executivo de Frango", 34], ["Executivo de Carne", 38], ["Executivo de Peixe", 40]], ["Saladas", ["Salada Caesar", 29]], ["Bebidas", ["Suco do Dia", 9], ["Água", 4]]]),
  M("food-hall", "Food Hall", "Praça de alimentação", "grade", "neon", ["Unbounded:wght@600;800", "Manrope"], { p: "#111827", pe: "#030712", a: "#a78bfa", ac: "#ddd6fe", af: "#1f2337", bg: "#0f172a", card: "#151e33", papel: "#121a2e", tx: "#f1f5f9", sv: "#94a3b8", ln: "#26324a", promo: "#f472b6", so: "#f1f5f9" }, true, true,
    "Food Hall", "Vários sabores, um só pedido", [["Bowls", ["Bowl Teriyaki", 36], ["Bowl Mexicano", 34]], ["Sanduíches", ["Pastrami", 39], ["Frango Grelhado", 29]], ["Bebidas", ["Kombucha", 14], ["Limonada", 10]]]),
  M("rotisseria", "Rotisseria", "Rotisseria e comida para levar", "grade", "padrao", ["Bitter:wght@600;800", "Open Sans"], { p: "#7f4f24", pe: "#583518", a: "#ddb892", ac: "#f3e1cc", af: "#f6ede4", bg: "#fbf7f2", card: "#ffffff", papel: "#fdfbf8", tx: "#2e2015", sv: "#7a6655", ln: "#ecdfd1", promo: "#bc4749", so: "#fbf7f2" }, false, false,
    "Rotisseria", "Leve para casa, quentinho", [["Assados", ["Frango Assado Inteiro", 45], ["Lombo Recheado (kg)", 69]], ["Massas", ["Lasanha 1 kg", 59], ["Canelone 1 kg", 55]], ["Acompanhamentos", ["Maionese 500 g", 18], ["Farofa 500 g", 14]]]),
  M("frutos-do-mar", "Frutos do Mar", "Peixaria e frutos do mar", "lista", "luxo", ["Marcellus", "Nunito Sans"], { p: "#0a3d62", pe: "#062b46", a: "#f08a5d", ac: "#fde0d0", af: "#eaf2f8", bg: "#f6f9fb", card: "#ffffff", papel: "#fbfcfd", tx: "#132433", sv: "#566a7a", ln: "#d9e4ec", promo: "#e55039", so: "#f6f9fb" }, false, false,
    "Do Mar", "Pescado do dia", [["Pratos", ["Moqueca de Camarão", 89], ["Peixe Grelhado", 69], ["Paella", 119]], ["Entradas", ["Casquinha de Siri", 29], ["Lula à Dorê", 49]], ["Bebidas", ["Vinho Branco Taça", 29]]]),
  M("galeteria", "Galeteria", "Galeto e frango", "lista", "padrao", ["Arvo:wght@400;700", "Cabin"], { p: "#9c2c13", pe: "#6e1e0c", a: "#f4a259", ac: "#ffe1c2", af: "#fbefe6", bg: "#fdf8f3", card: "#ffffff", papel: "#fffcf9", tx: "#2e1b14", sv: "#7c645a", ln: "#f0dccd", promo: "#5b8e7d", so: "#fdf8f3" }, false, false,
    "Galeto", "Assado na brasa, temperado com alecrim", [["Galeto", ["Galeto Inteiro", 49], ["Meio Galeto", 29]], ["Acompanhamentos", ["Polenta Frita", 18], ["Maionese", 14]], ["Bebidas", ["Refri 2 L", 14]]]),
  M("salgaderia", "Salgaderia & Festas", "Salgados e encomendas", "destaque", "suave", ["Pangolin", "Nunito"], { p: "#ff6f59", pe: "#d4503c", a: "#43aa8b", ac: "#fff1e8", af: "#fff0eb", bg: "#fffaf7", card: "#ffffff", papel: "#fffdfb", tx: "#32201b", sv: "#7d6660", ln: "#f5e0d9", promo: "#43aa8b", so: "#ffffff" }, false, false,
    "Salgados", "Para o lanche ou para a festa", [["Unidade", ["Coxinha", 7], ["Kibe", 7], ["Risole", 7]], ["Cento", ["Cento de Mini Salgados", 85], ["Cento de Docinhos", 95]], ["Bolos", ["Bolo de Festa (kg)", 75]]]),
  M("chocolateria", "Chocolateria", "Chocolates finos", "destaque", "luxo", ["Italiana", "Raleway"], { p: "#3b2219", pe: "#24140e", a: "#c79a5b", ac: "#efd9b4", af: "#f3ebe4", bg: "#faf6f2", card: "#ffffff", papel: "#fdfbf9", tx: "#2a1a14", sv: "#7a665c", ln: "#eadfd5", promo: "#9d0208", so: "#faf6f2" }, true, false,
    "Chocolates", "Cacau de origem, feitos à mão", [["Bombons", ["Caixa 9 Bombons", 69], ["Trufa Unidade", 8]], ["Tabletes", ["70% Cacau", 29], ["Ao Leite com Avelã", 32]], ["Bebidas", ["Chocolate Quente Belga", 19]]]),
  M("smash", "Smash Bold", "Hamburgueria", "grade", "padrao", ["Titan One", "Rubik"], { p: "#ffd60a", pe: "#e0b800", a: "#d00000", ac: "#d00000", af: "#fff7cc", bg: "#fffbea", card: "#ffffff", papel: "#fffdf4", tx: "#1e1b0f", sv: "#6b6450", ln: "#f2e7b5", promo: "#d00000", so: "#1e1b0f" }, false, false,
    "SMASH!", "Fino, crocante e suculento", [["Burgers", ["Smash Cheddar", 24], ["Smash Bacon", 28], ["Smash Duplo", 32]], ["Fritas", ["Fritas Média", 12], ["Fritas Grande", 16]], ["Bebidas", ["Refri Lata", 7], ["Milkshake", 18]]]),
  M("sucos", "Sucos & Smoothies", "Sucos naturais", "grade", "suave", ["Comfortaa:wght@600;700", "Comfortaa"], { p: "#06d6a0", pe: "#04795b", a: "#ff9f1c", ac: "#ffffff", af: "#e6fbf5", bg: "#f7fffc", card: "#ffffff", papel: "#fbfffd", tx: "#103a30", sv: "#4f7369", ln: "#cdf0e6", promo: "#ef476f", so: "#ffffff" }, false, false,
    "Sucos", "Fruta de verdade, sem conservantes", [["Sucos", ["Laranja 500 ml", 10], ["Abacaxi com Hortelã", 11], ["Verde Detox", 13]], ["Smoothies", ["Morango com Banana", 16], ["Açaí com Guaraná", 17]], ["Lanches", ["Sanduíche Natural", 15]]]),
  M("padaria-gourmet", "Padaria Gourmet", "Padaria artesanal", "lista", "luxo", ["Prata", "Lato:wght@400;700"], { p: "#2f2a24", pe: "#1c1915", a: "#c19a6b", ac: "#ead6b8", af: "#f2ece4", bg: "#f9f6f1", card: "#ffffff", papel: "#fcfaf7", tx: "#26211b", sv: "#73695d", ln: "#e6ddd1", promo: "#a23e48", so: "#f9f6f1" }, true, false,
    "Fermentação Natural", "Pães de longa fermentação", [["Pães", ["Sourdough Rústico", 29], ["Baguete", 14], ["Brioche", 22]], ["Viennoiserie", ["Croissant de Manteiga", 14], ["Pain au Chocolat", 16]], ["Café", ["Espresso", 7], ["Latte", 12]]]),

  // ======== Além da comida: lojas, serviços, farmácia, papelaria, floricultura e gráfica ========
  M("moda", "Boutique Moda", "Loja de roupas", "destaque", "minimal", ["Playfair Display:wght@600;700", "Jost"], { p: "#1c1c1c", pe: "#000000", a: "#c8a27a", ac: "#ecd9c3", af: "#f4efe9", bg: "#faf8f5", card: "#ffffff", papel: "#fdfcfa", tx: "#1c1c1c", sv: "#6f6a64", ln: "#e7e1d9", promo: "#b23a48", so: "#faf8f5" }, true, true,
    "Nova Coleção", "Peça pelo WhatsApp, retire ou receba em casa", [["Novidades", ["Vestido Midi Linho", 189.9, "Linho com viscose, forrado", "Tamanho: P / M / G / GG; Cor: Areia / Preto / Verde-oliva"], ["Camisa Oversized", 129.9, "Algodão egípcio", "Tamanho: P / M / G / GG; Cor: Branco / Azul-claro"]],
      ["Básicos", ["Camiseta Básica", 59.9, "100% algodão", "Tamanho: P / M / G / GG; Cor: Preto / Branco / Off-white / Marinho"], ["Calça Wide Leg", 159.9, "Cintura alta", "Tamanho: 36 / 38 / 40 / 42 / 44 +10"]],
      ["Acessórios", ["Bolsa Tiracolo", 149.9, "Couro sintético", "Cor: Caramelo / Preto"], ["Lenço de Seda", 69.9, "", "Estampa: Floral / Geométrico"]]], { ramo: "loja", pedidos: PED.loja }),
  M("cosmeticos", "Beleza & Cosméticos", "Loja de cosméticos", "grade", "suave", ["Cormorant Garamond:wght@600;700", "Nunito Sans"], { p: "#b5838d", pe: "#8a5a66", a: "#e5989b", ac: "#ffffff", af: "#fbeff0", bg: "#fffaf9", card: "#ffffff", papel: "#fffdfc", tx: "#3d2b2f", sv: "#7c666b", ln: "#f1dfe1", promo: "#c0392b", so: "#ffffff" }, false, false,
    "Beleza", "Maquiagem, pele e cabelo", [["Maquiagem", ["Base Matte", 79.9, "30 ml, alta cobertura", "Tom: Claro / Médio / Médio-escuro / Escuro"], ["Batom Cremoso", 39.9, "", "Cor: Nude / Rosa / Vermelho / Vinho"]],
      ["Skincare", ["Sérum Vitamina C", 89.9, "30 ml"], ["Protetor Solar FPS 50", 69.9, "Toque seco", "Versão: Sem cor / Com cor"]], ["Cabelos", ["Kit Shampoo e Condicionador", 99.9, "", "Tipo: Lisos / Cacheados / Danificados"], ["Máscara Capilar", 54.9]]], { ramo: "loja", pedidos: PED.loja }),
  M("presentes", "Presentes & Variedades", "Loja de presentes", "grade", "suave", ["Fredoka:wght@500;600;700", "Nunito"], { p: "#ff6b6b", pe: "#e14c4c", a: "#ffd166", ac: "#fff3d1", af: "#fff1f1", bg: "#fffafa", card: "#ffffff", papel: "#fffdfd", tx: "#3a2626", sv: "#7d6262", ln: "#f7dede", promo: "#118ab2", so: "#ffffff" }, false, false,
    "Presentes", "Para cada ocasião, embrulhado com carinho", [["Mais vendidos", ["Caneca Personalizada", 49.9, "Com nome ou frase", "Cor: Branca / Preta / Mágica +15"], ["Cesta Café da Manhã", 169.9, "Para 2 pessoas", "Cartão (opcional): Com cartão +5"]],
      ["Decoração", ["Vela Aromática", 59.9, "", "Aroma: Lavanda / Baunilha / Erva-doce"], ["Porta-retrato", 39.9, "", "Tamanho: 10x15 / 15x21 +10"]], ["Embalagens", ["Embrulho para Presente", 8, "Papel e laço"]]], { ramo: "loja", pedidos: PED.loja }),
  M("calcados", "Calçados", "Loja de calçados", "grade", "padrao", ["Archivo Black", "Archivo"], { p: "#264653", pe: "#1b333c", a: "#e76f51", ac: "#ffd8cc", af: "#eef4f5", bg: "#f7fafa", card: "#ffffff", papel: "#fbfcfc", tx: "#1c2b30", sv: "#5c6e74", ln: "#dbe6e8", promo: "#e76f51", so: "#ffffff" }, false, false,
    "Calçados", "Conforto do trabalho ao fim de semana", [["Tênis", ["Tênis Casual", 199.9, "Solado de borracha", "Numeração: 34 / 35 / 36 / 37 / 38 / 39 / 40 / 41 / 42 / 43; Cor: Branco / Preto"], ["Tênis Corrida", 299.9, "Amortecimento em gel", "Numeração: 36 / 37 / 38 / 39 / 40 / 41 / 42 / 43 / 44"]],
      ["Sandálias", ["Sandália Rasteira", 79.9, "", "Numeração: 34 / 35 / 36 / 37 / 38 / 39"], ["Chinelo Slide", 49.9, "", "Numeração: 35-36 / 37-38 / 39-40 / 41-42"]], ["Acessórios", ["Meia Esportiva (kit 3)", 39.9]]], { ramo: "loja", pedidos: PED.loja }),
  M("salao", "Salão de Beleza", "Salão de beleza", "lista", "luxo", ["Italiana", "Raleway"], { p: "#5e3a5a", pe: "#3f2440", a: "#d4a373", ac: "#f3e0cb", af: "#f6eff5", bg: "#fbf8fa", card: "#ffffff", papel: "#fdfbfc", tx: "#2e1f2d", sv: "#76657a", ln: "#eadfe8", promo: "#c0392b", so: "#fbf8fa" }, true, true,
    "Studio Beleza", "Escolha o serviço e agende pelo WhatsApp", [["Cabelo", ["Corte Feminino", 90, "Lavagem e finalização", "Comprimento: Curto / Médio +20 / Longo +40"], ["Escova", 60, "", "Comprimento: Curto / Médio +15 / Longo +30"], ["Coloração", 180, "Retoque de raiz ou global", "Tipo: Retoque de raiz / Global +80"]],
      ["Unhas", ["Manicure", 35], ["Pé e Mão", 60], ["Alongamento em Gel", 160]], ["Estética", ["Design de Sobrancelha", 45, "", "Com henna (opcional): Com henna +15"], ["Limpeza de Pele", 140]]], { ramo: "servicos", pedidos: PED.servico }),
  M("barbearia", "Barbearia", "Barbearia", "lista", "luxo", ["Bebas Neue", "Barlow"], { p: "#121212", pe: "#000000", a: "#c89b3c", ac: "#e9d29c", af: "#1d1a14", bg: "#151515", card: "#1c1c1c", papel: "#181818", tx: "#f1ece2", sv: "#a79f90", ln: "#2c2a26", promo: "#d9534f", so: "#f1ece2" }, true, false,
    "BARBEARIA", "Agende o seu horário pelo WhatsApp", [["Cabelo", ["Corte", 45, "Máquina e tesoura"], ["Corte + Barba", 70], ["Pigmentação", 30]], ["Barba", ["Barba Completa", 35, "Toalha quente e navalha"], ["Pezinho", 15]], ["Produtos", ["Pomada Modeladora", 39.9, "", "Efeito: Matte / Brilho"], ["Óleo para Barba", 34.9]]], { ramo: "servicos", pedidos: PED.servico }),
  M("petshop", "Pet Shop", "Pet shop e banho e tosa", "grade", "suave", ["Baloo 2:wght@600;800", "Nunito"], { p: "#2a9d8f", pe: "#1f776c", a: "#f4a261", ac: "#ffe5d0", af: "#e8f5f3", bg: "#f8fcfb", card: "#ffffff", papel: "#fbfefd", tx: "#173a35", sv: "#577570", ln: "#d3ebe7", promo: "#e76f51", so: "#ffffff" }, false, true,
    "Pet Shop", "Banho, tosa e tudo para o seu pet", [["Banho e tosa", ["Banho", 50, "Com secagem e perfume", "Porte: Pequeno / Médio +15 / Grande +30"], ["Banho e Tosa", 80, "", "Porte: Pequeno / Médio +20 / Grande +40; Tosa: Higiênica / Máquina / Tesoura +15"]],
      ["Rações", ["Ração Premium Cães 10 kg", 189.9, "", "Fase: Filhote / Adulto / Sênior"], ["Ração Gatos 3 kg", 79.9, "", "Fase: Filhote / Adulto / Castrado"]], ["Acessórios", ["Coleira Ajustável", 34.9, "", "Tamanho: P / M / G"], ["Brinquedo Mordedor", 24.9]]], { ramo: "servicos", pedidos: PED.pet }),
  M("oficina", "Oficina & Auto Center", "Oficina mecânica", "lista", "padrao", ["Oswald:wght@500;600;700", "Roboto Condensed"], { p: "#1d3557", pe: "#12233a", a: "#f77f00", ac: "#ffd9b0", af: "#edf1f6", bg: "#f6f8fb", card: "#ffffff", papel: "#fbfcfd", tx: "#172233", sv: "#5a6677", ln: "#dce3ec", promo: "#d62828", so: "#ffffff" }, false, false,
    "Auto Center", "Escolha o serviço e agende pelo WhatsApp", [["Revisão", ["Troca de Óleo", 120, "Óleo e filtro", "Óleo: Semissintético / Sintético +60"], ["Revisão Completa", 290, "Checklist de 30 itens"]],
      ["Freios e suspensão", ["Pastilhas de Freio", 180, "Par dianteiro, com mão de obra"], ["Alinhamento e Balanceamento", 120]], ["Elétrica", ["Bateria 60 Ah", 449.9, "Instalada, com garantia"], ["Diagnóstico com Scanner", 90]]], { ramo: "servicos", pedidos: PED.servico }),
  M("estetica", "Estética & Bem-estar", "Clínica de estética", "lista", "minimal", ["Cormorant:wght@600;700", "Lato:wght@400;700"], { p: "#6b9080", pe: "#4e6e61", a: "#cce3de", ac: "#ffffff", af: "#eef5f2", bg: "#f8fbf9", card: "#ffffff", papel: "#fcfdfc", tx: "#22332c", sv: "#5f736a", ln: "#dbe8e2", promo: "#b56576", so: "#ffffff" }, true, false,
    "Bem-estar", "Cuidar de você, com hora marcada", [["Massagens", ["Massagem Relaxante", 150, "60 minutos", "Duração: 60 min / 90 min +60"], ["Drenagem Linfática", 140, "", "Pacote: 1 sessão / 5 sessões +480"]],
      ["Facial", ["Limpeza de Pele", 160], ["Peeling", 220]], ["Corporal", ["Depilação a Laser", 120, "Por área", "Área: Axilas / Buço -30 / Pernas +180"]]], { ramo: "servicos", pedidos: PED.servico }),
  M("farmacia", "Farmácia", "Farmácia e drogaria", "lista", "minimal", ["Lexend:wght@500;700", "Lexend"], { p: "#0077b6", pe: "#005a8c", a: "#00b4d8", ac: "#d9f4fb", af: "#e8f4fb", bg: "#f7fbfd", card: "#ffffff", papel: "#fbfdfe", tx: "#10263a", sv: "#566b7d", ln: "#d6e7f2", promo: "#e63946", so: "#ffffff" }, false, true,
    "Farmácia", "Peça pelo WhatsApp e receba em casa", [["Higiene", ["Creme Dental (kit 3)", 14.9], ["Desodorante Aerosol", 16.9, "", "Versão: Masculino / Feminino"], ["Fralda Infantil", 69.9, "Pacote econômico", "Tamanho: P / M / G / XG"]],
      ["Dermocosméticos", ["Protetor Solar FPS 70", 79.9], ["Hidratante Corporal", 39.9]], ["Bem-estar", ["Vitamina C 1 g (30 cp)", 29.9], ["Termômetro Digital", 24.9]]], { ramo: "varejo", pedidos: PED.farmacia }),
  M("papelaria", "Papelaria", "Papelaria e presentes", "grade", "suave", ["Patrick Hand", "Nunito"], { p: "#5f6caf", pe: "#454f8a", a: "#ffcf56", ac: "#fff3c4", af: "#eef0fa", bg: "#fafbff", card: "#ffffff", papel: "#fdfdff", tx: "#23284a", sv: "#626894", ln: "#dde0f2", promo: "#ef476f", so: "#ffffff" }, false, false,
    "Papelaria", "Material escolar, escritório e presentes", [["Escolar", ["Caderno 10 Matérias", 34.9, "200 folhas", "Capa: Lisa / Floral / Geek"], ["Estojo Completo", 49.9], ["Mochila", 149.9, "", "Cor: Azul / Rosa / Preta"]],
      ["Escritório", ["Resma A4 500 folhas", 32.9], ["Caneta Gel (kit 6)", 24.9, "", "Cores: Básicas / Pastel"]], ["Lista escolar", ["Montagem da Lista", 0, "Envie a foto da lista no WhatsApp"]]], { ramo: "varejo", pedidos: PED.loja }),
  M("floricultura", "Floricultura", "Floricultura", "destaque", "suave", ["Gloock", "Figtree"], { p: "#7a9e7e", pe: "#587a5c", a: "#e8a0bf", ac: "#ffffff", af: "#f1f6f1", bg: "#fbfcfa", card: "#ffffff", papel: "#fdfefc", tx: "#26322a", sv: "#647266", ln: "#dfe8df", promo: "#c9184a", so: "#ffffff" }, true, true,
    "Flores", "Buquês e arranjos com entrega no mesmo dia", [["Buquês", ["Buquê de Rosas", 149.9, "Rosas colombianas", "Tamanho: 6 rosas / 12 rosas +80 / 24 rosas +190; Cor: Vermelha / Branca / Mista; Cartão (opcional): Cartão com mensagem +8"], ["Buquê do Campo", 119.9, "Flores da estação"]],
      ["Arranjos", ["Orquídea no Vaso", 129.9, "", "Cor: Branca / Lilás / Amarela"], ["Arranjo de Mesa", 169.9]], ["Extras", ["Caixa de Chocolates", 39.9], ["Balão de Coração", 24.9]]], { ramo: "varejo", pedidos: PED.flores }),
  M("grafica", "Gráfica Rápida", "Gráfica e impressão", "lista", "minimal", ["Space Grotesk:wght@500;700", "Space Grotesk"], { p: "#111827", pe: "#000000", a: "#ec4899", ac: "#fce7f3", af: "#f3f4f6", bg: "#f9fafb", card: "#ffffff", papel: "#fcfcfd", tx: "#111827", sv: "#6b7280", ln: "#e5e7eb", promo: "#ec4899", so: "#ffffff" }, false, false,
    "Gráfica", "Impressos rápidos, orçamento pelo WhatsApp", [["Cartões", ["Cartão de Visita", 89.9, "4x4 cores, couché 300 g", "Quantidade: 500 un / 1000 un +40; Acabamento: Fosco / Verniz localizado +35"]],
      ["Impressos", ["Panfleto A5", 149.9, "", "Quantidade: 1000 un / 2500 un +110 / 5000 un +230"], ["Adesivo Redondo", 59.9, "", "Quantidade: 100 un / 300 un +60"]], ["Grandes formatos", ["Banner em Lona", 79.9, "Por m², com ilhós", "Tamanho: 60x90 cm / 90x120 cm +40 / 100x150 cm +70"]]], { ramo: "varejo", pedidos: PED.orcamento }),

  // ======== Internacionais: conceitos que quase não existem no Brasil ========
  M("ramen", "Ramen-ya", "Casa de lámen japonesa", "quadro", "minimal", ["Shippori Mincho B1:wght@700;800", "Zen Kaku Gothic New:wght@400;500;700"], { p: "#161616", pe: "#000000", a: "#e63922", ac: "#f6d3cc", af: "#221d1b", bg: "#151312", card: "#1d1a18", papel: "#191715", tx: "#f3ece4", sv: "#aa9f95", ln: "#2d2926", promo: "#e63922", so: "#f3ece4" }, true, false,
    "ラーメン Ramen", "Caldo cozido por 12 horas", [["Lámen", ["Shoyu Ramen", 42, "Caldo de shoyu, chashu, ovo, menma", "Caldo: Shoyu / Missô / Tonkotsu +4; Extras (várias, opcional): Ovo marinado +5 / Chashu extra +9 / Nori +3 / Milho +3"], ["Tantanmen", 46, "Picante, com gergelim"]],
      ["Acompanhamentos", ["Gyoza (6 un)", 26, "", "Recheio: Porco / Legumes"], ["Karaage", 28]], ["Bebidas", ["Ramune", 14, "Refrigerante japonês de bolinha", "Sabor: Original / Melão / Lichia"], ["Chá Verde", 8]]], { intl: true }),
  M("izakaya", "Izakaya", "Bar japonês de petiscos", "lista", "luxo", ["Yuji Syuku", "M PLUS 1p:wght@400;500;700"], { p: "#5b0e14", pe: "#3a070c", a: "#e8b04b", ac: "#f6dfb0", af: "#24140f", bg: "#1a0f0c", card: "#221612", papel: "#1e130f", tx: "#f4e9dc", sv: "#b49c86", ln: "#3a2820", promo: "#e8b04b", so: "#f4e9dc" }, true, false,
    "居酒屋 Izakaya", "Petiscos, saquê e lanternas acesas", [["Kushiyaki", ["Yakitori (2 espetos)", 24, "Frango com tarê", "Molho: Tarê / Sal e limão"], ["Negima", 22]], ["Pratos quentes", ["Agedashi Tofu", 26], ["Takoyaki (6 un)", 32]],
      ["Saquê e drinques", ["Saquê Junmai", 38, "Dose de 180 ml", "Temperatura: Gelado / Ambiente / Quente"], ["Highball", 29]]], { intl: true }),
  M("kbbq", "Korean BBQ", "Churrasco coreano", "grade", "padrao", ["Black Han Sans", "Nanum Gothic:wght@400;700;800"], { p: "#d62839", pe: "#a81c2b", a: "#ffd23f", ac: "#fff2b8", af: "#fff1ec", bg: "#fff9f6", card: "#ffffff", papel: "#fffdfb", tx: "#22130f", sv: "#755f58", ln: "#f3ddd5", promo: "#1d3557", so: "#ffffff" }, false, false,
    "K-BBQ 고기", "Grelhe na mesa, do jeito coreano", [["Combos na mesa", ["Combo Samgyeopsal", 119, "Barriga de porco, banchan e arroz", "Pessoas: 2 / 3 +55 / 4 +105"], ["Bulgogi", 69]], ["Coreanos", ["Bibimbap", 49, "", "Proteína: Carne / Frango / Tofu"], ["Tteokbokki", 36, "", "Picância: Leve / Média / Muito picante"]],
      ["Bebidas", ["Soju", 32, "", "Sabor: Original / Uva / Pêssego"], ["Chá de Cevada", 9]]], { intl: true, pedidos: PED.delivery }),
  M("bubble-tea", "Bubble Tea", "Chá com pérolas taiwanês", "destaque", "retro", ["Coiny", "Nunito:wght@400;600;700;800"], { p: "#8e44ad", pe: "#6c2f87", a: "#ffd166", ac: "#fff3cc", af: "#f6ecfb", bg: "#fdf9ff", card: "#ffffff", papel: "#fefcff", tx: "#2b1838", sv: "#77628a", ln: "#ead9f3", promo: "#ef476f", so: "#ffffff" }, false, false,
    "Boba Time", "Monte o seu: chá, leite e pérolas", [["Milk tea", ["Milk Tea Clássico", 22, "Chá preto com leite", "Tamanho: M / G +4; Açúcar: 0% / 50% / 100%; Gelo: Sem gelo / Pouco / Normal; Pérolas (até 2, opcional): Tapioca +3 / Popping de manga +4 / Lichia +4 / Pudim +4"], ["Taro Milk Tea", 24, "", "Tamanho: M / G +4; Açúcar: 0% / 50% / 100%"]],
      ["Chás de fruta", ["Chá de Maracujá", 20, "", "Tamanho: M / G +4; Pérolas (até 2, opcional): Popping de maracujá +4 / Tapioca +3"], ["Chá de Pêssego", 20]], ["Snacks", ["Mochi (3 un)", 18, "", "Sabor: Morango / Matcha / Chocolate"]]], { intl: true }),
  M("dim-sum", "Dim Sum House", "Casa de dim sum cantonesa", "lista", "luxo", ["Playfair Display SC:wght@700", "Source Sans 3"], { p: "#7f1d1d", pe: "#5a1414", a: "#d4a537", ac: "#f4e3b2", af: "#f8f0e3", bg: "#fbf7f0", card: "#ffffff", papel: "#fdfbf7", tx: "#2a1a14", sv: "#7c6656", ln: "#eadfcd", promo: "#7f1d1d", so: "#fbf7f0" }, true, false,
    "點心 Dim Sum", "Cestinhos no vapor, como em Hong Kong", [["No vapor", ["Har Gow (4 un)", 32, "Camarão"], ["Siu Mai (4 un)", 28, "Porco e camarão"], ["Char Siu Bao (3 un)", 26]], ["Fritos", ["Rolinho Primavera", 22], ["Wonton Frito", 24]], ["Chás", ["Bule de Jasmim", 18, "", "Tamanho: Individual / Para 2 +12"]]], { intl: true }),
  M("pho", "Phở & Bánh mì", "Comida vietnamita", "grade", "suave", ["Bree Serif", "Mulish:wght@400;600;800"], { p: "#2d6a4f", pe: "#1f4d39", a: "#f4a261", ac: "#fde2cc", af: "#edf6f1", bg: "#f7fbf8", card: "#ffffff", papel: "#fbfdfc", tx: "#173327", sv: "#557265", ln: "#d4e8dd", promo: "#e76f51", so: "#ffffff" }, false, false,
    "Phở Saigon", "Caldo fresco, ervas e limão", [["Phở", ["Phở Bò", 44, "Caldo de carne com ervas", "Proteína: Carne / Frango / Tofu; Tamanho: Normal / Grande +8"]], ["Bánh mì", ["Bánh mì Clássico", 32, "Baguete crocante, porco e picles", "Proteína: Porco / Frango / Tofu"], ["Rolinho Fresco (2 un)", 22]], ["Bebidas", ["Café Vietnamita", 14, "Com leite condensado", "Temperatura: Quente / Gelado"]]], { intl: true, pedidos: PED.delivery }),
  M("curry", "Curry House", "Comida indiana", "lista", "padrao", ["Yatra One", "Hind:wght@400;500;600;700"], { p: "#e76f00", pe: "#b85800", a: "#2a9d8f", ac: "#d6f1ee", af: "#fff3e6", bg: "#fffaf3", card: "#ffffff", papel: "#fffdf9", tx: "#2e1d0e", sv: "#7c6247", ln: "#f3e1c9", promo: "#d62828", so: "#ffffff" }, false, false,
    "Masala", "Especiarias moídas na hora", [["Curries", ["Chicken Tikka Masala", 49, "", "Picância: Suave / Média / Picante / Muito picante; Acompanhamento: Arroz basmati / Naan +6 / Os dois +10"], ["Dal Makhani", 39, "Lentilha cremosa (vegetariano)"]],
      ["Pães", ["Naan de Alho", 12], ["Paratha", 12]], ["Bebidas", ["Lassi de Manga", 16], ["Masala Chai", 10]]], { intl: true, pedidos: PED.delivery }),
  M("mezze", "Mezze & Kebab", "Comida turca e do Oriente Médio", "grade", "luxo", ["El Messiri:wght@600;700", "Cairo:wght@400;600;700"], { p: "#1f3b4d", pe: "#13273a", a: "#e0a458", ac: "#f6e0bf", af: "#f2efe9", bg: "#faf8f4", card: "#ffffff", papel: "#fcfbf8", tx: "#1b2a33", sv: "#5f6b72", ln: "#e4ded3", promo: "#b23a48", so: "#faf8f4" }, true, false,
    "Istanbul Mezze", "Para dividir, do jeito turco", [["Mezze", ["Trio de Pastas", 42, "Homus, babaganuche e coalhada", "Pão: Pita / Lavash"], ["Falafel (6 un)", 28]], ["Kebabs", ["Döner Kebab", 39, "", "Proteína: Cordeiro / Frango / Falafel; Molho: Iogurte e alho / Picante"], ["Adana no Prato", 54]], ["Doces e chá", ["Baklava (3 un)", 24], ["Chá Turco", 8]]], { intl: true }),
  M("trattoria", "Trattoria Romana", "Restaurante italiano", "lista", "editorial", ["Libre Caslon Display", "Libre Caslon Text:wght@400;700"], { p: "#faf6ee", pe: "#efe7d8", a: "#9c2a1e", ac: "#9c2a1e", af: "#f3ece0", bg: "#faf6ee", card: "#faf6ee", papel: "#fcf9f3", tx: "#1f1a14", sv: "#6c6255", ln: "#ddd2bf", promo: "#9c2a1e", so: "#1f1a14" }, true, false,
    "Trattoria", "Cucina romana · dal 1987", [["Primi", ["Cacio e Pepe", 58, "Tonnarelli, pecorino e pimenta", "Massa: Tonnarelli / Sem glúten +8"], ["Carbonara", 62, "Guanciale, ovo e pecorino"], ["Amatriciana", 59]], ["Secondi", ["Saltimbocca alla Romana", 79], ["Pollo alla Cacciatora", 68]], ["Dolci", ["Tiramisù", 32], ["Panna Cotta", 28]]], { intl: true }),
  M("patisserie", "Pâtisserie Parisienne", "Confeitaria francesa", "destaque", "luxo", ["Bodoni Moda:wght@500;700", "Jost:wght@400;500;600"], { p: "#f4c6c9", pe: "#e3a3a8", a: "#1f1f3a", ac: "#1f1f3a", af: "#fcf1f1", bg: "#fffafa", card: "#ffffff", papel: "#fffdfd", tx: "#1f1f3a", sv: "#6e6a80", ln: "#f3dfe1", promo: "#b23a48", so: "#1f1f3a" }, true, false,
    "Pâtisserie", "Feito à mão, como em Paris", [["Macarons", ["Caixa de Macarons", 42, "", "Caixa: 6 un / 12 un +40; Sabores (até 3): Pistache / Framboesa / Baunilha / Chocolate / Caramelo salgado"]], ["Viennoiserie", ["Croissant au Beurre", 16], ["Pain au Chocolat", 18]],
      ["Tortas", ["Tarte au Citron", 24, "Fatia"], ["Paris-Brest", 28]]], { intl: true, pedidos: PED.loja }),
  M("ny-deli", "NY Deli & Bagels", "Delicatessen de Nova York", "quadro", "brutal", ["Bowlby One SC", "Work Sans:wght@400;600;800"], { p: "#ffd400", pe: "#e6bf00", a: "#111111", ac: "#111111", af: "#fff7c2", bg: "#fffbe6", card: "#ffffff", papel: "#fffdf2", tx: "#111111", sv: "#4d4a3a", ln: "#111111", promo: "#e4002b", so: "#111111" }, false, false,
    "NY DELI", "Bagels, pastrami e café sem fim", [["Bagels", ["Bagel com Cream Cheese", 22, "", "Pão: Plain / Everything / Gergelim; Cream cheese: Tradicional / Cebolinha / Salmão +7"], ["Lox Bagel", 39, "Salmão defumado e alcaparras"]],
      ["Sanduíches", ["Pastrami on Rye", 48, "Pão de centeio e mostarda", "Tamanho: Normal / Duplo +18"], ["Reuben", 46]], ["Bebidas", ["Café Coado (refil)", 9], ["Egg Cream", 14]]], { intl: true, pedidos: PED.delivery }),
  M("fish-chips", "Fish & Chips Pub", "Pub britânico", "quadro", "luxo", ["IM Fell English SC", "Libre Franklin:wght@400;600;700"], { p: "#0f3d2e", pe: "#08281e", a: "#c9a227", ac: "#efdc9b", af: "#16251f", bg: "#101c17", card: "#15231d", papel: "#12201a", tx: "#f1ead6", sv: "#a9a283", ln: "#25372e", promo: "#c0392b", so: "#f1ead6" }, true, false,
    "The Old Pub", "Fish & chips, cerveja e futebol na TV", [["Do pub", ["Fish & Chips", 58, "Hadoque empanado na cerveja", "Tamanho: Regular / Large +14; Molho: Tártaro / Ervilha (mushy peas) +5"], ["Shepherd's Pie", 52]], ["Petiscos", ["Scotch Egg", 22], ["Onion Rings", 24]], ["Pints", ["Pint de Ale", 29, "568 ml"], ["Cidra", 27]]], { intl: true }),
  M("tapas", "Tapas & Vino", "Bar espanhol", "grade", "retro", ["Fugaz One", "Rubik:wght@400;500;700"], { p: "#c1121f", pe: "#8f0d17", a: "#ffb703", ac: "#ffe7a8", af: "#fff2e6", bg: "#fff9f2", card: "#ffffff", papel: "#fffdf9", tx: "#2a1208", sv: "#7a5a48", ln: "#f2dcc8", promo: "#023047", so: "#ffffff" }, false, false,
    "¡Tapas!", "Peça várias e divida", [["Tapas", ["Patatas Bravas", 26, "", "Porção: Tapa / Ración +18"], ["Gambas al Ajillo", 44, "", "Porção: Tapa / Ración +28"], ["Croquetas (6 un)", 32, "", "Recheio: Presunto / Frango / Bacalhau"]], ["Paella", ["Paella Valenciana", 89, "Para 2 pessoas"]], ["Bebidas", ["Sangría (jarra)", 69], ["Tinto de Verano", 24]]], { intl: true }),
  M("ceviche", "Cevichería", "Comida peruana", "destaque", "suave", ["Lobster", "Nunito Sans:wght@400;600;700;800"], { p: "#00798c", pe: "#005b69", a: "#ff6b35", ac: "#ffd9c9", af: "#e8f5f7", bg: "#f6fbfc", card: "#ffffff", papel: "#fbfdfd", tx: "#123238", sv: "#507077", ln: "#d0e8ec", promo: "#ff6b35", so: "#ffffff" }, false, false,
    "Cevichería Lima", "Peixe fresco, limão e leche de tigre", [["Ceviches", ["Ceviche Clássico", 54, "Leche de tigre, batata-doce e milho", "Peixe: Tilápia / Robalo +12; Picância: Sem pimenta / Leve / Picante"], ["Tiradito Nikkei", 58]], ["Quentes", ["Lomo Saltado", 62], ["Ají de Gallina", 49]], ["Bebidas", ["Chicha Morada", 14], ["Pisco Sour", 34]]], { intl: true }),
  M("parrilla", "Parrilla Argentina", "Churrascaria argentina", "lista", "luxo", ["Big Shoulders Display:wght@700;800", "Barlow:wght@400;500;600;700"], { p: "#111111", pe: "#000000", a: "#74acdf", ac: "#cfe4f5", af: "#1a1d21", bg: "#131416", card: "#1a1b1e", papel: "#16171a", tx: "#f1efe9", sv: "#a5a39c", ln: "#2a2c30", promo: "#f2b134", so: "#f1efe9" }, true, false,
    "LA PARRILLA", "Cortes na brasa, à moda de Buenos Aires", [["Cortes", ["Bife de Chorizo 400 g", 119, "", "Ponto: Mal passado / Ao ponto / Bem passado; Acompanhamento: Batatas / Salada / Provoleta +14"], ["Ojo de Bife", 129, "", "Ponto: Mal passado / Ao ponto / Bem passado"]],
      ["Entradas", ["Empanadas (2 un)", 26, "", "Recheio: Carne cortada à faca / Queijo e cebola / Frango"], ["Provoleta", 36]], ["Vinhos", ["Malbec (taça)", 34], ["Malbec (garrafa)", 149]]], { intl: true }),
  M("biergarten", "Biergarten", "Cervejaria alemã", "quadro", "padrao", ["UnifrakturMaguntia", "Source Sans 3"], { p: "#1d3a6e", pe: "#122650", a: "#f2c230", ac: "#fbe9a6", af: "#eef2f8", bg: "#f8f9fc", card: "#ffffff", papel: "#fbfcfd", tx: "#141e33", sv: "#596480", ln: "#dbe1ee", promo: "#c0392b", so: "#ffffff" }, false, false,
    "Biergarten", "Prost! Chope, pretzel e salsicha", [["Chopes", ["Weissbier", 26, "", "Tamanho: 300 ml / 500 ml +9 / 1 litro +24"], ["Pilsen", 22, "", "Tamanho: 300 ml / 500 ml +8 / 1 litro +20"]], ["Petiscos", ["Pretzel Gigante", 29, "Com mostarda"], ["Bratwurst", 44, "", "Acompanhamento: Chucrute / Salada de batata"]], ["Pratos", ["Eisbein", 89, "Joelho de porco, para 2"]]], { intl: true }),
  M("matcha", "Matcha Bar", "Bar de matcha e chás", "lista", "minimal", ["Shippori Mincho:wght@600;700", "Zen Maru Gothic:wght@400;500;700"], { p: "#f4f1e8", pe: "#e6e1d2", a: "#5d7b3a", ac: "#5d7b3a", af: "#eef1e5", bg: "#f7f5ef", card: "#ffffff", papel: "#fbfaf6", tx: "#22281a", sv: "#666d5b", ln: "#e1ddd0", promo: "#5d7b3a", so: "#22281a" }, true, false,
    "抹茶 Matcha", "Moído na pedra, batido na hora", [["Matcha", ["Matcha Latte", 22, "", "Leite: Integral / Aveia +3 / Amêndoa +4; Temperatura: Quente / Gelado; Doçura: Sem açúcar / Pouco / Normal"], ["Usucha Tradicional", 18]], ["Hojicha", ["Hojicha Latte", 20, "", "Leite: Integral / Aveia +3"]], ["Doces", ["Dorayaki", 14, "", "Recheio: Feijão doce / Matcha"], ["Cheesecake de Matcha", 22]]], { intl: true }),
  M("diner", "Diner Anos 50", "Lanchonete americana retrô", "grade", "retro", ["Bungee Inline", "Work Sans:wght@400;600;700"], { p: "#e63946", pe: "#b5232f", a: "#4cc9f0", ac: "#d6f4fc", af: "#fdeff0", bg: "#fffaf9", card: "#ffffff", papel: "#fffdfd", tx: "#1d1d2b", sv: "#6b6b80", ln: "#f1dadc", promo: "#1d3557", so: "#ffffff" }, false, true,
    "EDDIE'S DINER", "Hambúrguer, milkshake e jukebox", [["Burgers", ["Classic Cheeseburger", 34, "", "Ponto: Ao ponto / Bem passado; Extras (várias, opcional): Bacon +5 / Ovo +3 / Cheddar extra +4"], ["Double Smash", 42]], ["Milkshakes", ["Milkshake", 22, "", "Sabor: Baunilha / Chocolate / Morango / Ovomaltine +3; Cobertura (opcional): Chantilly e cereja +3"]],
      ["Café da manhã o dia todo", ["Panquecas com Bacon", 32], ["Waffle", 26, "", "Cobertura: Maple / Nutella +4 / Frutas vermelhas +4"]]], { intl: true }),

  // ======== Divertidos ========
  M("arcade", "Arcade 8-bit", "Fliperama com lanchonete", "grade", "neon", ["Press Start 2P", "Space Mono:wght@400;700"], { p: "#0d0221", pe: "#000000", a: "#f9f871", ac: "#f9f871", af: "#1a0b3d", bg: "#0f0628", card: "#170b38", papel: "#130833", tx: "#f3f0ff", sv: "#a79bd6", ln: "#2c1b5c", promo: "#ff2a6d", so: "#f3f0ff" }, true, false,
    "PLAYER 1", "Fichas, lanches e high score", [["Fichas", ["Pacote de Fichas", 20, "Para todas as máquinas", "Quantidade: 10 fichas / 25 fichas +25 / 60 fichas +65"], ["Hora Livre", 39, "Jogue à vontade por 1 hora"]], ["Lanches", ["Pixel Burger", 32], ["Batata Power-up", 18]], ["Bebidas", ["Soda Neon", 12, "", "Sabor: Blue / Pink / Green"]]]),
  M("candy", "Candy Shop Pop", "Loja de doces", "grade", "retro", ["Rubik Bubbles", "Nunito:wght@400;700;800"], { p: "#ff5ca8", pe: "#e03f8b", a: "#7bdff2", ac: "#e3f8fc", af: "#fff0f7", bg: "#fff8fc", card: "#ffffff", papel: "#fffcfe", tx: "#3a1a2c", sv: "#7d6172", ln: "#f8dceb", promo: "#3a86ff", so: "#ffffff" }, false, false,
    "Candy Pop", "Doces do mundo todo, a granel", [["A granel", ["Mix de Balas", 14, "", "Peso: 100 g / 250 g +20 / 500 g +44"], ["Jujubas Azedinhas", 16, "", "Peso: 100 g / 250 g +22"]], ["Importados", ["Chocolate Japonês", 24, "", "Sabor: Matcha / Morango / Sakura"], ["Pirulito Gigante", 18]], ["Kits", ["Caixa Surpresa", 59, "15 doces importados"]]], { ramo: "loja", pedidos: PED.loja }),
  M("cat-cafe", "Cat Café", "Café com gatos", "destaque", "suave", ["Mochiy Pop One", "M PLUS Rounded 1c:wght@400;500;700"], { p: "#f2a65a", pe: "#d4853a", a: "#5a3e36", ac: "#5a3e36", af: "#fdf2e6", bg: "#fffaf4", card: "#ffffff", papel: "#fffdf9", tx: "#3b2a24", sv: "#7d6a62", ln: "#f3e1cd", promo: "#e05a47", so: "#3b2a24" }, false, false,
    "Neko Café", "Café quentinho e gatos para adotar", [["Visita", ["Hora com os Gatos", 25, "Inclui uma bebida", "Tempo: 30 min / 1 hora +15"]], ["Cafés", ["Latte Arte de Gatinho", 16, "", "Leite: Integral / Aveia +3"], ["Chocolate Quente", 15]], ["Doces", ["Cookie Patinha", 9], ["Bolo do Dia", 14]]]),
  M("y2k", "Y2K Store", "Loja de moda jovem", "grade", "brutal", ["Rubik Glitch", "Space Grotesk:wght@400;500;700"], { p: "#c6ff00", pe: "#a3d600", a: "#ff3df5", ac: "#111111", af: "#f5ffd6", bg: "#f7fbe9", card: "#ffffff", papel: "#fbfdf3", tx: "#111111", sv: "#4f5640", ln: "#111111", promo: "#ff3df5", so: "#111111" }, false, false,
    "Y2K DROP", "Drops semanais. Acabou, acabou.", [["Drop da semana", ["Baby Tee Holográfica", 79.9, "", "Tamanho: PP / P / M / G"], ["Calça Cargo", 189.9, "", "Tamanho: 36 / 38 / 40 / 42; Cor: Preto / Cinza / Verde"]], ["Acessórios", ["Óculos Ciber", 69.9, "", "Lente: Prata / Rosa / Azul"], ["Bolsa Baguete", 99.9]], ["Bonés", ["Boné Trucker", 59.9, "", "Cor: Preto / Rosa / Verde-limão"]]], { ramo: "loja", pedidos: PED.loja }),
  M("festa", "Buffet & Festas", "Buffet infantil e festas", "grade", "retro", ["Luckiest Guy", "Nunito:wght@400;700;800"], { p: "#3a86ff", pe: "#2563c9", a: "#ffbe0b", ac: "#fff2c2", af: "#eef4ff", bg: "#f8fbff", card: "#ffffff", papel: "#fcfdff", tx: "#14213d", sv: "#5c6b85", ln: "#dbe6f7", promo: "#fb5607", so: "#ffffff" }, false, false,
    "FESTA!", "Pacotes completos, orçamento no WhatsApp", [["Pacotes", ["Festa Completa", 2490, "Espaço, buffet, decoração e monitores", "Convidados: 30 / 50 +900 / 80 +1900; Tema: Super-heróis / Princesas / Dinossauros / Outro"]], ["Extras", ["Bolo Decorado", 280, "", "Tamanho: 2 kg / 4 kg +220"], ["Animação com Personagem", 450], ["Cama Elástica", 220]], ["Lembrancinhas", ["Kit Lembrancinha (10 un)", 120]]], { ramo: "servicos", pedidos: PED.orcamentoServ }),

  // ======== Profissionais e sérios ========
  M("hotel", "Room Service", "Hotel e pousada", "lista", "luxo", ["Cormorant SC:wght@600;700", "Montserrat:wght@400;500;600"], { p: "#0b2545", pe: "#061833", a: "#c9a96e", ac: "#efe1c4", af: "#f3f0ea", bg: "#f9f7f3", card: "#ffffff", papel: "#fcfbf8", tx: "#14202e", sv: "#64707e", ln: "#e5dfd3", promo: "#8d0801", so: "#f9f7f3" }, true, false,
    "In-Room Dining", "Peça e receba no seu quarto, 24 horas", [["Café da manhã", ["Café Continental", 69, "Pães, frutas, frios e bebida quente", "Bebida: Café / Chá / Chocolate; Ovos (opcional): Mexidos +12 / Omelete +14"]], ["Pratos", ["Club Sandwich", 58], ["Risoto de Cogumelos", 79], ["Filé ao Molho de Vinho", 98, "", "Ponto: Mal passado / Ao ponto / Bem passado"]],
      ["Bebidas", ["Água com Gás", 12], ["Taça de Espumante", 42]]], { pedidos: PED.hotel }),
  M("cowork", "Coworking & Café", "Coworking com café", "grade", "minimal", ["Plus Jakarta Sans:wght@700;800", "Plus Jakarta Sans:wght@400;500;600"], { p: "#ffffff", pe: "#f1f3f5", a: "#4f46e5", ac: "#4f46e5", af: "#eef0ff", bg: "#f8f9fb", card: "#ffffff", papel: "#ffffff", tx: "#111827", sv: "#6b7280", ln: "#e5e7eb", promo: "#4f46e5", so: "#111827" }, false, false,
    "Hub Café", "Peça sem sair da sua estação", [["Café", ["Espresso", 7, "", "Dose: Simples / Dupla +4"], ["Flat White", 14, "", "Leite: Integral / Aveia +3"], ["Cold Brew", 16]], ["Para trabalhar", ["Day Pass", 59, "Estação, Wi-Fi e café à vontade"], ["Sala de Reunião", 60, "Por hora, até 6 pessoas", "Duração: 1 hora / 2 horas +50 / Meio período +160"]], ["Lanches", ["Wrap de Frango", 26], ["Bowl de Granola", 19]]], { pedidos: PED.cowork }),
  M("lavanderia", "Lavanderia Self-service", "Lavanderia", "lista", "padrao", ["Varela Round", "Varela Round"], { p: "#0096c7", pe: "#0077a0", a: "#ffd60a", ac: "#fff5b8", af: "#e6f6fb", bg: "#f6fbfd", card: "#ffffff", papel: "#fbfdfe", tx: "#0f2a35", sv: "#4f6c78", ln: "#cfe8f1", promo: "#ef476f", so: "#ffffff" }, false, false,
    "Lava & Seca", "Coleta e entrega no mesmo dia", [["Lavar e secar", ["Cesto de Roupas", 29, "Lavagem e secagem", "Tamanho: 8 kg / 12 kg +12; Amaciante: Neutro / Floral / Sem amaciante"]], ["Peças especiais", ["Edredom", 39, "", "Tamanho: Solteiro / Casal +10 / King +20"], ["Tênis", 35, "Lavagem completa"]], ["Passadoria", ["Passar Camisa", 8, "Por peça"], ["Pacote 10 Peças", 65]]], { ramo: "servicos", pedidos: PED.lavanderia }),
  M("odonto", "Clínica Odontológica", "Dentista e clínica", "lista", "editorial", ["DM Serif Text", "Inter:wght@400;500;600"], { p: "#ffffff", pe: "#f1f5f9", a: "#0e7490", ac: "#0e7490", af: "#ecf6f8", bg: "#fbfcfd", card: "#ffffff", papel: "#ffffff", tx: "#0f1e2a", sv: "#5b6b78", ln: "#e2e8ee", promo: "#0e7490", so: "#0f1e2a" }, true, false,
    "Clínica Sorriso", "Agende a sua avaliação pelo WhatsApp", [["Consultas", ["Avaliação", 0, "Primeira consulta"], ["Limpeza e Profilaxia", 180]], ["Tratamentos", ["Clareamento", 690, "", "Tipo: Em consultório / Caseiro -300"], ["Restauração", 220, "Por dente"], ["Manutenção do Aparelho", 150]], ["Estética", ["Lente de Contato Dental", 1490, "Por dente"]]], { ramo: "servicos", pedidos: PED.consulta }),
  M("contabil", "Escritório Contábil", "Contabilidade", "lista", "editorial", ["Crimson Pro:wght@600;700", "IBM Plex Sans:wght@400;500;600"], { p: "#ffffff", pe: "#f3f4f6", a: "#1e3a8a", ac: "#1e3a8a", af: "#eef2fb", bg: "#fbfbfc", card: "#ffffff", papel: "#ffffff", tx: "#111827", sv: "#5b6474", ln: "#e3e6eb", promo: "#1e3a8a", so: "#111827" }, false, false,
    "Contábil & Cia", "Contabilidade para quem quer crescer", [["Para você", ["Declaração de Imposto de Renda", 180, "", "Tipo: Simplificada / Completa +80"]], ["Para a sua empresa", ["Abertura de MEI", 150], ["Abertura de Empresa", 890, "ME ou EPP, com alvará"], ["Contabilidade Mensal", 350, "", "Regime: MEI -200 / Simples Nacional / Lucro Presumido +450"]], ["Consultoria", ["Planejamento Tributário", 600, "Reunião de 2 horas"]]], { ramo: "servicos", pedidos: PED.consulta }),
  M("personal", "Academia & Personal", "Academia e personal trainer", "grade", "brutal", ["Saira Condensed:wght@700;800", "Saira:wght@400;500;600"], { p: "#ff4d00", pe: "#d63f00", a: "#111111", ac: "#111111", af: "#fff0e8", bg: "#fff9f5", card: "#ffffff", papel: "#fffdfb", tx: "#111111", sv: "#4b4b4b", ln: "#111111", promo: "#111111", so: "#111111" }, false, false,
    "TREINO FORTE", "Sem desculpas. Agende a sua aula.", [["Planos", ["Mensal", 129, "Musculação liberada", "Horário: Livre / Só manhã -20"], ["Trimestral", 339]], ["Personal", ["Aulas com Personal", 320, "Acompanhamento individual", "Pacote: 4 aulas / 8 aulas +260 / 12 aulas +460"], ["Avaliação Física", 80]], ["Loja", ["Whey Protein 900 g", 159, "", "Sabor: Chocolate / Baunilha / Morango"], ["Coqueteleira", 29]]], { ramo: "servicos", pedidos: PED.consulta }),
  M("idiomas", "Escola de Idiomas", "Curso de idiomas", "grade", "minimal", ["Outfit:wght@600;800", "Outfit:wght@400;500"], { p: "#14213d", pe: "#0b1426", a: "#fca311", ac: "#ffe6b8", af: "#f2f4f8", bg: "#f9fafc", card: "#ffffff", papel: "#fdfdfe", tx: "#14213d", sv: "#5c6680", ln: "#e1e5ee", promo: "#e63946", so: "#ffffff" }, false, false,
    "Speak Up", "Aula experimental grátis. Agende pelo WhatsApp.", [["Cursos", ["Curso Regular", 349, "Mensalidade, 2 aulas por semana", "Idioma: Inglês / Espanhol / Francês +40 / Alemão +60; Modalidade: Presencial / Online -60"], ["Intensivo de Férias", 690, "4 semanas"]], ["Particular", ["Aula Particular", 120, "60 minutos", "Pacote: 1 aula / 8 aulas +760"]], ["Experimente", ["Aula Experimental", 0]]], { ramo: "servicos", pedidos: PED.consulta }),
  M("fotografo", "Fotógrafo & Estúdio", "Fotografia", "destaque", "editorial", ["Tenor Sans", "Karla:wght@400;500;700"], { p: "#111111", pe: "#000000", a: "#d9d9d9", ac: "#f2f2f2", af: "#1a1a1a", bg: "#0e0e0e", card: "#141414", papel: "#111111", tx: "#f2f2f2", sv: "#9a9a9a", ln: "#2a2a2a", promo: "#e0b354", so: "#f2f2f2" }, true, false,
    "STUDIO LUZ", "Ensaios, eventos e retratos", [["Ensaios", ["Ensaio Individual", 450, "Em estúdio ou externo", "Duração: 1 hora / 2 horas +250; Fotos editadas: 20 / 50 +180"], ["Ensaio de Casal", 650], ["Ensaio Gestante", 690]], ["Eventos", ["Aniversário", 1200, "Até 4 horas"], ["Casamento", 4900, "Cerimônia e festa"]], ["Produtos", ["Álbum Impresso", 390, "", "Tamanho: 20x30 / 30x30 +120"]]], { ramo: "servicos", pedidos: PED.orcamentoServ }),
];

// Vitrine da página inicial, nesta ordem. O resto (e a demonstração ao vivo deles) só depois de entrar.
const VITRINE = ["pizzaria", "hamburgueria", "tech-neon", "moda", "salao"];
const DESTAQUES = new Set(VITRINE);
MODELOS.forEach((m) => { m.destaque = DESTAQUES.has(m.id); if (!m.ramo) m.ramo = "comida"; });

// Luminância (0 a 1) de uma cor #rrggbb
const lum = (hex) => { const h = String(hex).replace("#", ""); if (h.length < 6) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// Contraste mínimo da WCAG 2.1 AA (4,5:1 para texto). Ajusta só o tom (mais claro ou mais escuro) das cores que não
// alcançam o mínimo, mantendo a identidade de cada modelo. O modelo original da Yasmin (lanchonete) usa as cores próprias do app.
const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(String(h).replace("#", "").slice(i, i + 2), 16));
const rgbHex = (c) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const misturar = (cor, alvo, t) => { const a = hexRgb(cor), b = hexRgb(alvo); return rgbHex(a.map((v, i) => v + (b[i] - v) * t)); };
function afastar(cor, refs, minimo = 4.6) {
  const pior = (c) => Math.min(...refs.map((r) => contraste(c, r)));
  if (!refs.length || pior(cor) >= minimo) return cor;
  let melhor = null;
  for (const alvo of ["#000000", "#ffffff"]) {
    for (let t = 0.02; t <= 1.0001; t += 0.02) { const c = misturar(cor, alvo, t); if (pior(c) >= minimo) { if (!melhor || t < melhor.t) melhor = { c, t }; break; } }
  }
  if (melhor) return melhor.c;
  const preto = pior("#000000") >= pior("#ffffff") ? "#000000" : "#ffffff";
  return preto;
}
// Cores com transparência (rgba) são calculadas sobre o fundo da página, como aparecem na tela
function opaca(cor, base) {
  const r = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/.exec(String(cor));
  if (!r) return cor;
  const a = +r[4], b = hexRgb(base); return rgbHex([+r[1], +r[2], +r[3]].map((v, i) => v * a + b[i] * (1 - a)));
}
function acessivel(m) {
  if (m.id === "lanchonete") return;
  const k = { ...m.cores };
  const fundo = (c) => opaca(c, k.bg); // só para medir; a cor salva continua a mesma
  const [af, card, papel] = [fundo(k.af), fundo(k.card), fundo(k.papel)];
  // cor principal: fundo do topo (com o nome e o slogan) e texto das abas e preços nos fundos claros
  k.p = afastar(k.p, m.escuro ? [k.so, k.ac] : [k.so, k.ac, af, papel]);
  k.pe = afastar(k.pe, [k.so]);
  k.so = afastar(k.so, [k.p, k.pe]);
  k.ac = afastar(k.ac, [k.p]);
  k.tx = afastar(k.tx, [k.bg, card, papel, af]);
  k.sv = afastar(k.sv, [k.bg, card, papel]);
  k.promo = afastar(k.promo, [card, k.bg]);
  m.cores = k;
}
MODELOS.forEach(acessivel);

export const modeloPorId = (id) => MODELOS.find((m) => m.id === id) || MODELOS[0];

// Cardápio inicial de um cliente novo, a partir do modelo
export function cardapioInicial(m, nomeNegocio) {
  const dias = {};
  for (let d = 0; d < 7; d++) dias[d] = { aberto: true, msg: "", itens: {} };
  return {
    titulo: m.titulo, slogan: m.slogan, rodape: `Obrigado pela preferência! · ${nomeNegocio}`, logo: "",
    categorias: m.categorias.map((x) => ({ ...x })),
    produtos: m.produtos.map((x) => ({ ...x })),
    dias, contato: { telefones: [], endereco: "", horario: "", instagram: "" },
    ...(m.pedidos ? { pedidos: JSON.parse(JSON.stringify(m.pedidos)) } : {}),
  };
}

// Variáveis de cor do app (os nomes vêm da versão original: "vinho" = cor principal, "ouro" = destaque)
// Luminância (0 a 1) de uma cor #rrggbb


export function cssModelo(m) {
  const k = m.cores;
  const claro = lum(k.p) > 0.3; // cor principal clara: textos de destaque e botões usam tons escuros
  const vars = {
    "--vinho": k.p, "--vinho-2": k.p, "--vinho-esc": k.pe, "--ouro": k.a, "--ouro-claro": k.ac, "--ouro-fundo": k.af,
    "--creme": k.bg, "--papel": k.papel, "--branco": k.card, "--linha": k.ln, "--linha-2": k.ln,
    "--tinta": k.tx, "--suave": k.sv, "--promo": k.promo, "--vinho-txt": m.escuro ? k.ac : claro ? k.tx : k.p, "--ph2": k.af, "--sobre-vinho": k.so,
    "--f-script": `"${m.fontes.titulo}",Georgia,serif`, "--f-body": `"${m.fontes.texto}",system-ui,sans-serif`,
  };
  if (m.escuro) Object.assign(vars, { "--ok": "#3d8a52", "--ok-fundo": "#16301d", "--alerta": "#ff8e76", "--alerta-fundo": "#3b1913", "--sombra": "0 1px 2px rgba(0,0,0,.3),0 8px 24px rgba(0,0,0,.35)" });
  const extra = claro ? `.add,.aba[aria-selected="true"]{background:${k.pe}!important;color:${lum(k.pe) > 0.3 ? k.tx : "#fff"}!important;border-color:${k.pe}!important}` : "";
  return `:root{${Object.entries(vars).map(([a, b]) => `${a}:${b}`).join(";")};color-scheme:${m.escuro ? "dark" : "light"}}${extra}`;
}

// Resumo para as telas (sem o cardápio inicial)
export const listaModelos = (soDestaques = false) => (soDestaques ? VITRINE.map(modeloPorId).filter(Boolean) : MODELOS)
  .map(({ id, nome, negocio, layout, estilo, premium, destaque, escuro, fontes, cores, ramo, intl, titulo, slogan }) => ({ id, nome, negocio, layout, estilo: estilo || "padrao", premium: !!premium, destaque: !!destaque, escuro: !!escuro, fontes, cores, ramo: ramo || "comida", intl: !!intl, titulo, slogan }));
