/* Aviso e preferências de cookies do Menu Mar7ins.
   Hoje o site só usa o essencial. Qualquer script de estatística ou publicidade que for adicionado no futuro deve ir como
   <script type="text/plain" data-consentimento="estatistica|marketing" data-src="..."> e só roda depois que a pessoa permitir. */
(function () {
  "use strict";
  if (window.MW7Consent) return;
  var CHAVE = "mw7-consentimento", VERSAO = 1;
  function ler() { try { var v = JSON.parse(localStorage.getItem(CHAVE) || "null"); return v && v.v === VERSAO ? v : null; } catch (e) { return null; } }
  function gravar(o) { var v = { v: VERSAO, quando: new Date().toISOString(), funcionais: !!o.funcionais, estatistica: !!o.estatistica, marketing: !!o.marketing };
    try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) {}
    if (!v.funcionais) apagarLembrados();
    ativar(v); try { window.dispatchEvent(new CustomEvent("mw7-consentimento", { detail: v })); } catch (e) {} return v; }
  function apagarLembrados() { try { var tira = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k === "cliente" || /:cliente$/.test(k)) tira.push(k); } tira.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} }
  function ativar(v) {
    document.querySelectorAll('script[type="text/plain"][data-consentimento]').forEach(function (s) {
      if (!v || !v[s.getAttribute("data-consentimento")] || s.dataset.ativo) return;
      var n = document.createElement("script"); if (s.dataset.src) n.src = s.dataset.src; else n.textContent = s.textContent; s.dataset.ativo = "1"; s.after(n);
    });
  }
  function totem() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if ((k === "modoTotem" || /:modoTotem$/.test(k)) && localStorage.getItem(k) && localStorage.getItem(k) !== "null") return true; } } catch (e) {} return false; }

  var css = ".mw7c{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:640px;margin:0 auto;background:#0b2a47;color:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 12px 40px rgba(0,0,0,.35);font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}" +
    ".mw7c p{margin:0 0 12px}.mw7c a{color:#ffd8b5;text-decoration:underline}.mw7c .bts{display:flex;gap:10px;flex-wrap:wrap}" +
    ".mw7c button,.mw7d button{font:700 15px system-ui,-apple-system,'Segoe UI',sans-serif;min-height:44px;padding:0 18px;border-radius:10px;cursor:pointer;border:2px solid #fff}" +
    ".mw7c .b1{background:#fff;color:#0b2a47}.mw7c .b2{background:transparent;color:#fff}" +
    ".mw7c button:focus-visible,.mw7d button:focus-visible,.mw7d input:focus-visible{outline:3px solid #f07a1f;outline-offset:2px}" +
    ".mw7f{position:fixed;inset:0;z-index:2147483001;background:rgba(5,15,28,.6);display:grid;place-items:center;padding:16px}" +
    ".mw7d{background:#fff;color:#0f2238;border-radius:18px;width:min(520px,100%);max-height:90vh;overflow:auto;padding:22px;font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif}" +
    ".mw7d h2{margin:0 0 8px;font-size:21px;color:#12406a}.mw7d .op{border:1px solid #d6dee8;border-radius:12px;padding:12px 14px;margin:10px 0;display:flex;gap:12px;align-items:flex-start}" +
    ".mw7d .op input{width:22px;height:22px;margin:2px 0 0;flex:none;accent-color:#12406a}.mw7d .op b{display:block}.mw7d .op span{color:#4a5a6e}" +
    ".mw7d .bts{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}.mw7d .b1{background:#12406a;color:#fff;border-color:#12406a}.mw7d .b2{background:#fff;color:#12406a;border-color:#12406a}" +
    ".mw7d .b3{background:#fff;color:#8a2a12;border-color:#8a2a12}.mw7d a{color:#12406a}.mw7d .ok{color:#14532d;font-weight:700;min-height:1.4em;margin:6px 0 0}";
  function estilo() { if (document.getElementById("mw7c-css")) return; var s = document.createElement("style"); s.id = "mw7c-css"; s.textContent = css; document.head.appendChild(s); }

  var aviso = null;
  function mostrarAviso() {
    if (aviso || window.top !== window.self || totem() || /^\/painel/.test(location.pathname)) return;
    estilo();
    aviso = document.createElement("section"); aviso.className = "mw7c"; aviso.setAttribute("aria-label", "Aviso de cookies");
    aviso.innerHTML = '<p>Usamos só cookies e armazenamento <b>essenciais</b> para o site funcionar (login, sacola e preferências). Não usamos publicidade nem rastreadores de terceiros. <a href="/cookies">Saiba mais</a>.</p>' +
      '<div class="bts"><button type="button" class="b1" data-a="ok">Entendi</button><button type="button" class="b2" data-a="pref">Preferências</button></div>';
    aviso.addEventListener("click", function (e) { var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (a === "ok") { gravar({ funcionais: false }); fecharAviso(); } if (a === "pref") abrir(); });
    document.body.appendChild(aviso);
  }
  function fecharAviso() { if (aviso) { aviso.remove(); aviso = null; } }

  var volta = null;
  function abrir() {
    estilo(); var atual = ler() || { funcionais: false }; volta = document.activeElement;
    var f = document.createElement("div"); f.className = "mw7f";
    f.innerHTML = '<div class="mw7d" role="dialog" aria-modal="true" aria-labelledby="mw7d-t">' +
      '<h2 id="mw7d-t">Preferências de cookies</h2><p>Escolha o que este aparelho pode guardar. Você muda quando quiser pelo link no rodapé.</p>' +
      '<div class="op"><input type="checkbox" checked disabled id="mw7-e" aria-describedby="mw7-e-d"><label for="mw7-e"><b>Essenciais (sempre ligados)</b><span id="mw7-e-d">Login da loja, sacola, escolha de cookies, modo totem e verificação anti-robô. Sem eles o site não funciona.</span></label></div>' +
      '<div class="op"><input type="checkbox" id="mw7-f"' + (atual.funcionais ? " checked" : "") + ' aria-describedby="mw7-f-d"><label for="mw7-f"><b>Lembrar meus dados de pedido</b><span id="mw7-f-d">Guarda neste aparelho o seu nome, WhatsApp e endereço para o próximo pedido. Nada é enviado a ninguém por isso.</span></label></div>' +
      '<p>Não usamos cookies de estatística nem de publicidade. <a href="/cookies">Lista completa</a>.</p>' +
      '<p class="ok" id="mw7-ok" role="status" aria-live="polite"></p>' +
      '<div class="bts"><button type="button" class="b1" data-a="salvar">Salvar escolha</button><button type="button" class="b3" data-a="apagar">Apagar dados lembrados</button><button type="button" class="b2" data-a="fechar">Fechar</button></div></div>';
    function fechar() { f.remove(); document.removeEventListener("keydown", tecla, true); if (volta && volta.focus) try { volta.focus(); } catch (e) {} }
    function tecla(e) {
      if (e.key === "Escape") { e.preventDefault(); fechar(); return; }
      if (e.key !== "Tab") return;
      var foc = f.querySelectorAll("button,input:not([disabled]),a[href]"); if (!foc.length) return;
      var pri = foc[0], ult = foc[foc.length - 1];
      if (e.shiftKey && document.activeElement === pri) { e.preventDefault(); ult.focus(); } else if (!e.shiftKey && document.activeElement === ult) { e.preventDefault(); pri.focus(); }
    }
    f.addEventListener("click", function (e) {
      if (e.target === f) return fechar();
      var a = e.target.getAttribute && e.target.getAttribute("data-a");
      if (a === "salvar") { gravar({ funcionais: f.querySelector("#mw7-f").checked }); fecharAviso(); fechar(); }
      if (a === "apagar") { apagarLembrados(); f.querySelector("#mw7-ok").textContent = "Dados de pedido apagados deste aparelho."; }
      if (a === "fechar") fechar();
    });
    document.addEventListener("keydown", tecla, true);
    document.body.appendChild(f); f.querySelector("#mw7-f").focus();
  }

  window.MW7Consent = { get: function (cat) { var v = ler(); return cat === "essenciais" ? true : !!(v && v[cat]); }, set: function (o) { var v = ler() || {}; for (var k in o) v[k] = o[k]; fecharAviso(); return gravar(v); }, abrir: abrir, apagarLembrados: apagarLembrados };
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-cookies]"); if (a) { e.preventDefault(); abrir(); } });
  function iniciar() { var v = ler(); if (v) ativar(v); else mostrarAviso(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
