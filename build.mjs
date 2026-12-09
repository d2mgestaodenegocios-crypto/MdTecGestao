// Build do MdTec Gestão: converte o JSX UMA vez na publicação (antes o navegador baixava o Babel
// e convertia ~20 mil linhas a cada abertura). Saída em dist/ — só o que o site precisa.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { transformSync } from "@babel/core";

const ORIGEM = "index.html";
const html = readFileSync(ORIGEM, "utf8");
let blocos = 0;

const saida = html
  // 1) remove o Babel do navegador
  .replace(/\s*<script src="https:\/\/unpkg\.com\/@babel\/standalone@[^"]+"><\/script>/, () => "")
  // 2) converte cada <script type="text/babel"> em JavaScript comum
  .replace(/<script type="text\/babel"[^>]*>([\s\S]*?)<\/script>/g, (_, codigo) => {
    blocos++;
    const { code } = transformSync(codigo, {
      babelrc: false, configFile: false, compact: true, comments: false,
      presets: [["@babel/preset-react", { runtime: "classic" }]], // igual ao data-presets="react"
      sourceType: "script",
    });
    return "<script>" + code.replace(/<\/script/gi, "<\\/script") + "</script>";
  });

// 3) Homologação: nas PRÉVIAS da Vercel (VERCEL_ENV=preview) com o banco de teste configurado, injeta a
//    configuração e uma faixa de aviso. Produção (VERCEL_ENV=production) nunca recebe isso.
const ambiente = process.env.VERCEL_ENV || "local";
const hUrl = (process.env.SUPABASE_URL_HOMOLOG || "").trim();
const hKey = (process.env.SUPABASE_KEY_HOMOLOG || "").trim();
let final = saida;
if (ambiente !== "production" && hUrl && hKey) {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(hUrl)) throw new Error("SUPABASE_URL_HOMOLOG inválida: " + hUrl);
  if (/mcnwrwjzxyhvdcvusurd/.test(hUrl)) throw new Error("SUPABASE_URL_HOMOLOG aponta para o banco de PRODUÇÃO.");
  const cfg = "<script>window.__MDTEC_SUPABASE=" + JSON.stringify({ url: hUrl, key: hKey, nome: "homologação" }).replace(/</g, "\\u003c") + ";</script>";
  const faixa = '<div style="position:fixed;top:0;left:0;right:0;z-index:99999;background:#f59e0b;color:#111;font:800 12px system-ui;text-align:center;padding:3px;pointer-events:none">AMBIENTE DE HOMOLOGAÇÃO — dados de teste, não é o sistema oficial</div>';
  final = final.replace("<head>", "<head>" + cfg).replace(/<body([^>]*)>/, (m) => m + faixa);
  console.log("✓ Prévia ligada ao banco de HOMOLOGAÇÃO (" + hUrl + ")");
} else {
  console.log("✓ Ambiente: " + ambiente + " → banco de produção");
}

// 4) Versão visível no menu: número + data/hora da publicação (+ commit), gerada a cada build — assim dá para
//    conferir se todo mundo está na versão nova.
const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const commit = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7);
const VERSAO = "148"; // número da versão: aparece como v.00.1.4.8
const rotulo = "v.00." + VERSAO.split("").join(".") + " · " + quando + (commit ? " · " + commit : "");
final = final.replace("<head>", "<head><script>window.__MDTEC_VERSAO=" + JSON.stringify(rotulo) + ";</script>");
console.log("✓ " + rotulo);

if (blocos === 0) throw new Error("Nenhum <script type=\"text/babel\"> encontrado — nada foi convertido.");
if (/babel\.min\.js/.test(saida)) throw new Error("O Babel do navegador ainda está na página.");

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
writeFileSync("dist/index.html", final);
// arquivos para baixar (ex.: modelo da planilha de legendas do robô do OneDrive)
if (existsSync("modelos")) cpSync("modelos", "dist/modelos", { recursive: true });
console.log(`✓ ${blocos} bloco(s) convertido(s). dist/index.html: ${(final.length / 1048576).toFixed(2)} MB (origem ${(html.length / 1048576).toFixed(2)} MB)`);
