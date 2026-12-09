# Robô do OneDrive (automático) — OPCIONAL

> Para usar hoje, sem cadastro na Microsoft, veja `GUIA-IMPORTAR-PASTA.md` (📁 Importar da pasta).
> Este robô roda sozinho a cada 15 min, mas exige registrar um aplicativo na Microsoft (passo 1) — com a conta
> pessoal carol-ar@live.com o portal recusou em 09/12/2026. Funciona com uma conta Microsoft 365 ou uma conta do Azure.

O robô olha, a cada 15 minutos, as pastas do OneDrive cadastradas no **Kit da Marca** de cada conta do Marketing.
Cada imagem **nova** vira um post em **Aguardando aprovação**, com a legenda da planilha Excel (ou do `.txt` com o
mesmo nome) e o **rodapé padrão** da conta. Ele **só lê** o OneDrive: não altera nem apaga nada.

> Faça tudo primeiro na **homologação** (banco de teste). Depois repita na produção.

---

## 1. Registrar o aplicativo na Microsoft (uma vez, ~10 min, gratuito)
As telas da Microsoft mudam com frequência; os nomes podem variar um pouco.

1. Acesse **https://entra.microsoft.com** e entre com a sua conta pessoal (Hotmail/Outlook).
   - Se a Microsoft pedir para criar um diretório ou uma assinatura **com cartão**, **pare** e fale com a Carolina/Claude antes de seguir.
2. **Aplicativos → Registros de aplicativo → Novo registro**
   - Nome: `MdTec Gestão - OneDrive`
   - Tipos de conta: **Somente contas pessoais da Microsoft**
   - URI de redirecionamento: tipo **Web** →
     `https://SEU_PROJETO.supabase.co/functions/v1/onedrive/callback`
     (para a homologação, adicione depois uma 2ª URI com o código do projeto de teste)
3. Na página do aplicativo, copie o **ID do aplicativo (cliente)**.
4. **Certificados e segredos → Novo segredo do cliente** → validade de **24 meses** →
   copie o **Valor** (aparece uma vez só) e **anote a data de vencimento**.
5. **Permissões de API → Adicionar → Microsoft Graph → Permissões delegadas**: marque
   `Files.Read`, `offline_access` e `User.Read`.

## 2. Instalar o robô no Supabase
1. **Edge Functions → Nova função** chamada `onedrive` → cole o conteúdo de `onedrive.ts`.
2. Nas configurações da função, **desligue "Verify JWT"** (a Microsoft precisa acessar o retorno do login).
3. **Edge Functions → Secrets**, crie:
   - `MS_CLIENT_ID` = ID do aplicativo (passo 1.3)
   - `MS_CLIENT_SECRET` = Valor do segredo (passo 1.4)
   - `MS_CLIENT_SECRET_EXPIRA` = data de vencimento do segredo, no formato `AAAA-MM-DD`
     (o sistema avisa 30 dias antes de vencer)
   - `APP_URL` e `CRON_SECRET` já existem (são os mesmos do robô do Instagram).
4. **SQL Editor**: abra `sql/06-robo-onedrive.sql`, troque `SEU_PROJETO` e `SEU_CRON_SECRET` e rode.

## 3. Conectar e cadastrar as pastas (no sistema, como administrador)
1. **Marketing → ☁️ OneDrive → Conectar OneDrive** → entre com a conta Microsoft e autorize (só leitura).
2. **👤 Contas → Cadastro → Kit da marca** de cada cliente:
   - **Pasta do OneDrive**: no OneDrive, clique com o botão direito na pasta → **Compartilhar → Copiar link** → cole → **Verificar**.
   - **Rodapé padrão**: endereço, WhatsApp etc. (entra no fim de toda legenda importada).
   - Confira o **Responsável** da conta: é quem recebe o aviso no sino.
   - **Salvar contas**.
3. Baixe o **modelo de planilha** (link no painel ☁️ OneDrive) e coloque uma cópia em cada pasta.

> Ao ligar uma pasta, só entram as imagens colocadas **depois**. Para trazer as que já estavam lá, use
> “importar as que já estão na pasta” no painel ☁️ OneDrive.

## 4. Como a equipe usa no dia a dia
- Coloque as imagens na pasta do cliente. **Subpasta = carrossel** (até 10 imagens, em ordem de nome).
- Na planilha: **Imagem** (nome do arquivo, com ou sem `.jpg`) e **Legenda**; opcionais **Hashtags, Data, Hora, Tipo**.
- Imagem em pé (9:16) sem Tipo vira **story**; as demais, **feed**.
- Um `.txt` com o mesmo nome da imagem vale mais que a planilha.
- Legenda escrita depois na planilha completa o post — **só se ninguém tiver editado o texto** no sistema.
- No post, **📋 Copiar pedido de legenda** gera um pedido pronto (com o Kit da Marca) para colar no Claude/ChatGPT junto com a imagem.
- Fotos PNG/WEBP/HEIC (iPhone) são convertidas para **JPEG** (o Instagram só publica JPEG). JPEG até 8 MB vai sem alteração.

## 5. Se algo der errado
| Mensagem | O que fazer |
|---|---|
| “A conexão com o OneDrive expirou…” | Painel ☁️ OneDrive → **Reconectar**. |
| “O segredo do aplicativo Microsoft vence em N dias” | Gere um novo segredo (passo 1.4), troque `MS_CLIENT_SECRET` e `MS_CLIENT_SECRET_EXPIRA`. |
| “Pasta ou arquivo não encontrado…” | A pasta foi movida/renomeada/apagada: copie o link de novo no Kit da Marca → Verificar. |
| “planilha cita imagem que não está na pasta” | Confira o nome na coluna Imagem (é aviso, não impede nada). |
| “…ficou no formato original” | Converta a imagem para JPG antes de agendar. |

**Desligar o robô:** painel ☁️ OneDrive → Desconectar (e, se quiser, no SQL: `select cron.unschedule('mdtec-onedrive');`).
**Revogar o acesso pela Microsoft:** https://account.live.com/consent/Manage → remover “MdTec Gestão - OneDrive”.
