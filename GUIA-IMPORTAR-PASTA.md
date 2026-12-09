# Importar da pasta — posts a partir da pasta do OneDrive (sem cadastro na Microsoft)

Marketing → **📁 Importar da pasta**. Funciona com a pasta do cliente que o OneDrive já sincroniza no computador.
Não precisa de nenhuma configuração no Supabase nem na Microsoft.

## Pasta geral POST (recomendado: todos os clientes numa pasta só)
Para quem organiza assim: `MARKETING\POST\2026\12\15\Li7erae\Feed\…`

```
POST / ano / mês / dia / Cliente / Feed      → cada imagem = 1 post de feed (vídeo = reels)
                                  Feed / Nome do carrossel / 1.jpg, 2.jpg…  → 1 carrossel (até 10)
                                  Stories   → cada imagem = 1 story
                                  Reels     → cada vídeo = 1 reels
                                  (solta na pasta do cliente → 9:16 vira story, vídeo vira reels, resto feed)
```
- **A data do post é a da pasta do dia** — por isso todos chegam direto em **Aguardando aprovação** e dão baixa no
  checklist do Kanban. A hora vem da planilha (coluna Hora) ou fica 09:00.
- **Cliente**: reconhecido pelo nome da pasta (sem diferença de acento/maiúscula), pelo @usuário ou pelo campo
  **“Nome da pasta no OneDrive”** do Kit da marca (use quando a pasta tem outro nome, ex.: `PADARIA SJ`).
  Pasta que não bate com nenhum cliente é ignorada e aparece um aviso.
- **Legendas**: planilha `.xlsx` dentro da pasta do cliente (no dia) vale só para ele. Uma planilha solta na pasta
  do dia vale para todos os clientes daquele dia (coluna opcional **Cliente** para separar). A do cliente tem prioridade.
  Para o carrossel, use o nome da subpasta na coluna Imagem.
- **Primeira vez**: clique em **Escolher pasta POST** e selecione a pasta `POST` (ou a do ano). O sistema pergunta:
  - **✅ Só de hoje em diante** (recomendado) → dias que já passaram não viram posts; ou
  - **Tudo, inclusive dias passados**.
- **No dia a dia**: **⬇ Importar novas** na linha “Pasta geral POST”. Ele olha os últimos 60 dias (mais rápido) e
  nunca duplica. Para corrigir, use **↩ Desfazer** na linha do cliente.
- Use **ou** a pasta geral **ou** a pasta por cliente para o mesmo conteúdo — as duas juntas podem duplicar posts.

## Pasta por cliente — primeira vez (em cada computador)
1. Clique em **Escolher pasta** ao lado do cliente e selecione a pasta dele (ex.: `OneDrive\Clientes\Padaria`).
   No Chrome/Edge, quando perguntar, marque **“Permitir em todas as visitas”**.
2. Se a pasta já tiver imagens, o sistema pergunta:
   - **✅ Importar estas agora** → são posts novos para fazer: cada imagem vira um post; ou
   - **Não importar estas — só as que eu colocar depois** → são imagens antigas (já postadas).
   - Escolheu “não importar” por engano? Clique em **↺ Trazer N que ficaram de fora** ao lado do cliente.

## No dia a dia
- Coloque as imagens na pasta do cliente e clique em **⬇ Importar novas** (ou **Importar novas de todas as contas**).
- Cada imagem/vídeo **novo** vira um post e o responsável da conta recebe aviso no sino:
  - **com Data** (na planilha) → vai para **Aguardando aprovação**;
  - **sem Data** → fica em **Produção** com o selo **📅 falta data**. Quando a data for definida (no post ou na
    planilha + Importar novas), ele sobe para Aprovação. Nenhum post vai para aprovação sem data.
- **Subpasta = carrossel** (até 10, em ordem de nome). Imagem em pé (9:16) = story. Vídeo (MP4/MOV) = reels.
- As imagens passam pela mesma conversão do envio manual (JPEG até 1440 px) — prontas para o Instagram.
- A mesma imagem nunca vira dois posts (mesmo se o post for excluído). Nada é alterado na pasta.

## Corrigir uma importação errada
- **↩ Desfazer (N)**, ao lado do cliente: remove os posts importados que ainda estão em Rascunho/Produção/Aprovação
  (e as imagens deles) e limpa o registro — depois é só importar de novo. Agendados/publicados não são tocados.
- Se a pasta escolhida tiver subpastas com o nome de **outro** cliente, o sistema não importa e avisa
  (escolha só a pasta daquele cliente).

## Legendas
- Planilha **.xlsx** na pasta do cliente (use o **Modelo de planilha** do link na janela): colunas **Imagem** e
  **Legenda**; opcionais **Hashtags, Data, Hora, Tipo**. Pode ter mais de uma planilha (ex.: uma por mês).
- Um `.txt` com o mesmo nome da imagem vale mais que a planilha.
- O **rodapé padrão** (👤 Contas → Cadastro → Kit da marca) entra sozinho no fim de cada legenda.
- **Preencha a Data**: o post já chega com o dia e **dá baixa no checklist** da tarefa “Programar postagens” do Kanban
  (no checklist aparece quem importou, ex.: “📁 Carolina”).
- Legenda escrita depois na planilha completa o post na próxima importação — **só se ninguém tiver editado o texto**.
- No editor do post, **📋 Copiar pedido de legenda** gera um pedido pronto para colar no Claude/ChatGPT com a imagem.

## Avisos comuns
| Aviso | O que fazer |
|---|---|
| “foto HEIC (iPhone) não abre no navegador” | Exporte a foto como JPG (ou ajuste o iPhone para “Mais compatível”) e coloque na pasta. |
| “A planilha cita imagem que não está na pasta” | Confira o nome na coluna Imagem. |
| Pede permissão toda vez | Marque “Permitir em todas as visitas” no Chrome/Edge. Em outros navegadores, escolha a pasta a cada importação. |
