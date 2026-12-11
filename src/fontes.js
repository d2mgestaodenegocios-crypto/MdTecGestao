// Fontes do Google que o dono pode escolher para o cardápio.
// "v" = tem regular e negrito (pede 400 e 700) · "s" = um peso só (pede o padrão)
const v = "v", s = "s";
const L = {
  "Sem serifa": [
    ["Inter", v], ["Roboto", v], ["Open Sans", v], ["Lato", v], ["Montserrat", v], ["Poppins", v], ["Nunito", v], ["Nunito Sans", v],
    ["Raleway", v], ["Work Sans", v], ["Rubik", v], ["Mulish", v], ["Karla", v], ["Manrope", v], ["DM Sans", v], ["Figtree", v],
    ["Outfit", v], ["Lexend", v], ["Plus Jakarta Sans", v], ["Urbanist", v], ["Sora", v], ["Space Grotesk", v], ["Barlow", v],
    ["Barlow Condensed", v], ["Archivo", v], ["Cabin", v], ["Hind", v], ["Josefin Sans", v], ["Quicksand", v], ["Comfortaa", v],
    ["Exo 2", v], ["Chakra Petch", v], ["Public Sans", v], ["Source Sans 3", v], ["IBM Plex Sans", v], ["Noto Sans", v], ["Fira Sans", v],
    ["PT Sans", v], ["Ubuntu", v], ["Oswald", v], ["Kanit", v], ["Titillium Web", v], ["Heebo", v], ["Assistant", v], ["Maven Pro", v],
    ["Red Hat Display", v], ["Albert Sans", v], ["Onest", v], ["Instrument Sans", v], ["Libre Franklin", v], ["Mukta", v], ["Signika", v],
    ["Jost", v], ["Catamaran", v], ["Encode Sans", v], ["M PLUS Rounded 1c", v], ["Saira", v], ["Teko", v], ["Rajdhani", v],
    ["Varela Round", s], ["Abel", s], ["Didact Gothic", s],
  ],
  "Com serifa": [
    ["Playfair Display", v], ["Merriweather", v], ["Lora", v], ["Libre Baskerville", v], ["Cormorant Garamond", v], ["Cormorant", v],
    ["EB Garamond", v], ["Crimson Text", v], ["PT Serif", v], ["Bitter", v], ["Arvo", v], ["Roboto Slab", v], ["Zilla Slab", v],
    ["Fraunces", v], ["Source Serif 4", v], ["Noto Serif", v], ["Spectral", v], ["Alegreya", v], ["Cardo", v], ["Domine", v], ["Cinzel", v],
    ["Amiri", v], ["Bodoni Moda", v], ["Libre Caslon Text", v], ["Literata", v], ["Newsreader", v],
    ["DM Serif Display", s], ["Prata", s], ["Gloock", s], ["Yeseva One", s], ["Abril Fatface", s], ["Marcellus", s], ["Rozha One", s], ["Young Serif", s],
  ],
  "Destaque": [
    ["Orbitron", v], ["Unbounded", v], ["Syne", v], ["Fredoka", v], ["Baloo 2", v], ["Passion One", v], ["Big Shoulders Display", v],
    ["Bebas Neue", s], ["Anton", s], ["Alfa Slab One", s], ["Bowlby One", s], ["Bowlby One SC", s], ["Bungee", s], ["Righteous", s],
    ["Lilita One", s], ["Titan One", s], ["Russo One", s], ["Audiowide", s], ["Chewy", s], ["Bangers", s], ["Luckiest Guy", s],
    ["Black Ops One", s], ["Monoton", s], ["Shrikhand", s], ["Holtwood One SC", s], ["Rye", s], ["Sancreek", s], ["Poiret One", s],
    ["Italiana", s], ["Paytone One", s], ["Ultra", s], ["Fugaz One", s], ["Racing Sans One", s], ["Staatliches", s], ["Archivo Black", s], ["Rubik Mono One", s],
  ],
  "Manuscrita": [
    ["Dancing Script", v], ["Caveat", v], ["Amatic SC", v], ["Kalam", v], ["Lobster Two", v], ["Mali", v], ["Sniglet", "400;800"],
    ["Kaushan Script", s], ["Pacifico", s], ["Lobster", s], ["Great Vibes", s], ["Satisfy", s], ["Caveat Brush", s], ["Patrick Hand", s],
    ["Pangolin", s], ["Indie Flower", s], ["Shadows Into Light", s], ["Sacramento", s], ["Allura", s], ["Yellowtail", s], ["Cookie", s],
    ["Courgette", s], ["Permanent Marker", s], ["Gochi Hand", s], ["Handlee", s], ["Damion", s], ["Marck Script", s], ["Sriracha", s],
  ],
  "Máquina de escrever": [
    ["IBM Plex Mono", v], ["Space Mono", v], ["JetBrains Mono", v], ["Courier Prime", v], ["Roboto Mono", v], ["Fira Code", v],
    ["Source Code Pro", v], ["Major Mono Display", s],
  ],
};

export const FONTES = Object.entries(L).flatMap(([cat, l]) => l.map(([nome, w]) => ({ nome, cat, w })));
const POR_NOME = new Map(FONTES.map((f) => [f.nome, f]));
export const fonteValida = (nome) => POR_NOME.has(nome);
// Trecho "family=..." para o link do Google Fonts
export function familiaGF(nome) {
  const f = POR_NOME.get(nome);
  if (!f) return null;
  const fam = f.nome.replace(/ /g, "+");
  return f.w === "s" ? fam : `${fam}:wght@${f.w === "v" ? "400;700" : f.w}`;
}
// Lista curta para a tela (nome e categoria)
export const listaFontes = () => FONTES.map(({ nome, cat }) => [nome, cat]);

// Ajustes visuais que o dono salva no cardápio (dados.visual)
const escala = (x) => { const n = Number(x); return Number.isFinite(n) ? Math.min(1.5, Math.max(0.8, Math.round(n * 100) / 100)) : 1; };
export function cssVisual(vis) {
  if (!vis || typeof vis !== "object") return { link: "", css: "" };
  const fams = [], vars = [];
  const cat = (n) => (POR_NOME.get(n) || {}).cat;
  const reserva = (n) => ({ "Com serifa": "Georgia,serif", "Máquina de escrever": "monospace", "Manuscrita": "cursive" }[cat(n)] || "system-ui,sans-serif");
  if (fonteValida(vis.fonteTitulo)) { fams.push(familiaGF(vis.fonteTitulo)); vars.push(`--f-script:"${vis.fonteTitulo}",${reserva(vis.fonteTitulo)}`); }
  if (fonteValida(vis.fonteTexto)) { fams.push(familiaGF(vis.fonteTexto)); vars.push(`--f-body:"${vis.fonteTexto}",${reserva(vis.fonteTexto)}`); }
  vars.push(`--z-tit:${escala(vis.tamTitulo)}`, `--z-txt:${escala(vis.tamTexto)}`, `--z-preco:${escala(vis.tamPreco)}`);
  const link = fams.length ? `<link rel="stylesheet" href="/gf/css2?family=${[...new Set(fams)].join("&family=")}&display=swap">` : "";
  return { link, css: `:root{${vars.join(";")}}` };
}
