# Guia de atualização — MdTec Gestão (dezembro/2026)

Siga na ordem. Cada etapa tem como desfazer. **Nada aqui roda sozinho**: você decide quando.

---

## 0. Antes de tudo: backup
1. No sistema (produção), clique em **Exportar backup** e guarde o arquivo `.json` fora do computador (ex.: Drive).
2. Anote qual é a publicação atual na Vercel (*Deployments* → a que está como *Current*). Para voltar atrás a
   qualquer momento: nela, **⋯ → Promote to Production** (volta em segundos).

---

## 1. Homologação (banco de teste) — uma vez
1. Crie um **segundo projeto** no Supabase (plano gratuito), ex.: `mdtec-homologacao`.
2. No **SQL Editor** desse projeto de teste, rode, nesta ordem:
   `sql/homologacao-estrutura.sql` → `sql/00-bucket-instagram.sql` → `sql/02-reforco-permissoes.sql`
   → `sql/04-tabela-tarefas.sql` → `sql/05-backup-diario.sql`.
3. **Dados de teste**: no projeto de PRODUÇÃO, *Table Editor* → `app_data` → filtre `id < 1000000000`
   → **Export → CSV**. No projeto de TESTE, *Table Editor* → `app_data` → **Insert → Import data from CSV**.
4. **Usuário de teste**: no projeto de teste, *Authentication → Users → Add user* (seu e-mail e uma senha).
5. Na Vercel: *Settings → Environment Variables*, crie, marcando **somente “Preview”**:
   - `SUPABASE_URL_HOMOLOG` = URL do projeto de teste (*Settings → API → Project URL*)
   - `SUPABASE_KEY_HOMOLOG` = chave **anon public** do projeto de teste (nunca a `service_role`)

> As **prévias** da Vercel (qualquer branch que não seja a principal) passam a usar o banco de teste e mostram
> uma faixa amarela “AMBIENTE DE HOMOLOGAÇÃO”. A produção não muda. O robô do Instagram não roda no teste.

---

## 2. Publicar o código novo — primeiro em homologação
1. No repositório, **crie uma branch** (ex.: `melhorias-dez-2026`).
2. Copie os arquivos deste pacote para a raiz do repositório (substituindo os que existirem):
   `index.html`, `build.mjs`, `package.json`, `package-lock.json`, `vercel.json`, `.gitignore`,
   `README.md`, os guias `GUIA-*.md`, `onedrive.ts` e as pastas `sql/` e `modelos/`.
   O `index.ts` (robô do Instagram) não mudou.
3. **Apague** do repositório o código sem uso: `server.js`, `aviso-sync.js` e `MdTecGestao.html`.
4. Envie a branch. A Vercel cria uma **prévia** (link no GitHub/Vercel) ligada ao banco de teste.
5. **Teste na prévia** (com o usuário de teste):
   - [ ] Login funciona; Kanban abre; mover um card para *Em Análise* fica (e não volta).
   - [ ] Abrir em **duas abas/pessoas** e mover cards diferentes ao mesmo tempo: os dois ficam.
   - [ ] Marketing abre; mudar etapa de um post fica na tela.
   - [ ] Kit da marca: enviar uma logo grande e baixar — mesma qualidade do original.
   - [ ] Um **link de convidado** (Contábil) abre e permite editar status/observação.
   - [ ] Arquivo do mês: baixar ZIP de um mês e conferir as pastas.
6. Tudo certo → junte a branch na principal (*merge*). A Vercel publica em produção.

---

## 3. Banco de produção (SQL Editor do projeto de PRODUÇÃO)
Rode **depois** que o código novo estiver em produção.

| Ordem | Script | O que faz | Como desfazer |
|---|---|---|---|
| 1 | `01-diagnostico-permissoes.sql` | Só lê. **Rode cada consulta separadamente** e me mande o resultado. | — |
| 2 | `04-tabela-tarefas.sql` | Cria a tabela de tarefas (espelho) e copia as atuais. Os dois números finais devem ser iguais. | `drop table tarefas;` (o sistema continua igual) |
| 3 | `05-backup-diario.sql` | Backup automático diário (14 dias) dentro do banco. | `select cron.unschedule('mdtec-backup-diario');` |
| 4 | `02-reforco-permissoes.sql` | Bloqueia o acesso sem login a tarefas, colaboradores e Marketing. **Só depois** do diagnóstico e do teste em homologação. Veja a regra opcional “login antigo”. | `03-desfazer-permissoes.sql` |

---

## 4. Marketing: mover as mídias (no sistema, como administrador)
Marketing → **🗄 Mídias**:
1. **Etapa 1** — copia as 117 mídias para o Storage (baixa um backup antes). Nada é apagado.
2. **Etapa 3** — move as miniaturas para o Storage (deixa o Marketing leve).
3. Confira alguns posts e logos. Depois de alguns dias: **Etapa 2** — apaga do banco as cópias antigas.

Todo começo de mês: **📦 Arquivo do mês** → *Baixar ZIP* → guardar no Drive → *Liberar espaço*.

---

## 5. Importar da pasta (posts a partir da pasta do OneDrive)
Já vem no `index.html` — não precisa de nada no Supabase. Veja o `GUIA-IMPORTAR-PASTA.md`.
Na lista de conferência da prévia, acrescente:
- [ ] Marketing → 📁 Importar da pasta → escolher a pasta de um cliente de teste com 1 JPG, 1 PNG, uma subpasta com 2 imagens e a planilha modelo (com Data).
- [ ] Os posts aparecem em aprovação com legenda + rodapé; a subpasta virou carrossel; o checklist do Kanban deu baixa.
- [ ] Importar de novo: nada é duplicado.

> **Robô automático do OneDrive (opcional, futuro):** `onedrive.ts`, `sql/06-robo-onedrive.sql` e `GUIA-ROBO-ONEDRIVE.md`.
> Exige registrar um aplicativo na Microsoft — com a conta pessoal atual o portal recusou. A tela dele só aparece
> no sistema se a função estiver instalada.

---

## 6. Próximos passos (quando quiser)
- **Fase 2 da tabela de tarefas**: depois de algumas semanas com o espelho conferindo igual, o Kanban passa a
  ler/gravar tarefa por tarefa (fim definitivo de conflitos e do documento grande).
- **Login antigo**: quando todos os colaboradores tiverem entrado pelo login seguro, remover a regra temporária
  e o código do login antigo (inclui o cabeçalho `x-mdtec-colab` do robô do Instagram).
- **Permissões por perfil no banco**: hoje qualquer usuário logado pode ler/gravar todos os documentos; as travas
  de administrador existem só na tela. Resolver isso exige separar os dados por módulo/permissão.
