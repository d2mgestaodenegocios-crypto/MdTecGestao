# MdTec Gestão

Sistema de gerenciamento de tarefas da MdTec — multiusuário, tempo real.

## Tecnologias
- HTML + React 18 (via CDN), JSX convertido **na publicação** (`build.mjs`)
- Supabase (banco, login, Storage e Edge Function do robô do Instagram)
- Vercel (hospedagem)

## Estrutura
| Arquivo | O que é |
|---|---|
| `index.html` | O sistema (código-fonte, com JSX) |
| `build.mjs` | Converte o JSX e gera `dist/` (a Vercel roda sozinha via `vercel.json`) |
| `index.ts` | Edge Function `instagram` do Supabase (robô de publicação) — publicada no Supabase, não na Vercel |
| `onedrive.ts` | (opcional) Edge Function `onedrive` — robô automático do OneDrive; ver `GUIA-ROBO-ONEDRIVE.md`. A importação manual (📁 Importar da pasta) já está no `index.html` — ver `GUIA-IMPORTAR-PASTA.md` |
| `modelos/` | Arquivos para baixar pelo sistema (modelo da planilha de legendas) — copiados para `dist/` no build |
| `sql/` | Scripts do banco, numerados na ordem de uso (ver `GUIA-DE-ATUALIZACAO.md`) |

## Rodar o build localmente
```bash
npm ci
npm run build      # gera dist/index.html
```

## Ambientes
- **Produção**: publicação oficial da Vercel → banco de produção.
- **Homologação**: prévias da Vercel (branches/PRs) → banco de homologação, quando as variáveis
  `SUPABASE_URL_HOMOLOG` e `SUPABASE_KEY_HOMOLOG` estão configuradas na Vercel (escopo *Preview*).
  Mostra uma faixa amarela no topo.
