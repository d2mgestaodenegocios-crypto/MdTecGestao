# Importar da pasta — posts a partir da pasta do OneDrive (sem cadastro na Microsoft)

Marketing → **📁 Importar da pasta**. Funciona com a pasta do cliente que o OneDrive já sincroniza no computador.
Não precisa de nenhuma configuração no Supabase nem na Microsoft.

## Primeira vez (por cliente, em cada computador)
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
