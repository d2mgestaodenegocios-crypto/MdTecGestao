# Mar7ins WorkFlow · plataforma de cardápios digitais

Cardápio e catálogo digital com pedidos pelo WhatsApp, na mesa (QR code), no totem com senha, para retirada ou entrega.
Serve para restaurantes, lojas, salões, pet shops, oficinas, farmácias, papelarias, floriculturas, gráficas e mais.
100 modelos prontos, teste grátis, cobrança por PIX e um painel geral para você administrar tudo.

## Endereços

| O quê | Endereço |
|---|---|
| Página de vendas (com cadastro e botão **Entrar**) | `https://menu.mar7insworkflow.workers.dev/` |
| Login dos clientes | `.../entrar` (ou o botão **Entrar** no topo da página) |
| **Painel geral (só você)** | `https://menu.mar7insworkflow.workers.dev/painel` |
| Cardápio de um cliente | `https://menu.mar7insworkflow.workers.dev/nome-do-negocio` |
| Área do dono do cliente | `.../nome-do-negocio#admin` |
| Cozinha do cliente | `.../nome-do-negocio#cozinha` |
| Demonstração de um modelo | `.../demo/pizzaria` (troque pelo nome do modelo) |
| **Yasmin** | `.../yasmin` (área: `.../yasmin#admin`, cozinha: `.../yasmin#cozinha`) |

## A Yasmin não perde nada

Na primeira vez que a versão nova roda, o servidor copia sozinho para a estrutura nova:
- o cardápio, as fotos, os pedidos e a numeração das senhas do dia;
- o login dela (o e-mail e a senha de `DONO_EMAIL` e `DONO_SENHA`).

As tabelas antigas não são apagadas. A Yasmin fica como cliente **ativa, plano anual, vencendo daqui a 1 ano**.
Você muda isso no painel.

Os aparelhos dela continuam funcionando:
- o totem que abre no endereço principal vai sozinho para `/yasmin`, mantendo o modo totem;
- a cozinha e a área dela continuam logadas.

**Não apague os segredos `DONO_EMAIL` e `DONO_SENHA`.**

## 1. Publicar

1. Descompacte o zip.
2. No GitHub, abra o repositório `yasmin-cardapio` e clique em **Add file → Upload files**.
3. Arraste **todo o conteúdo** da pasta, incluindo as pastas `public` e `src`, e clique em **Commit changes**.
4. A Cloudflare publica sozinha em 1 a 2 minutos.

Os arquivos antigos `public/index.html` e `public/manifest.webmanifest` não são mais usados.
Pode apagá-los no GitHub, mas deixá-los não causa problema.

## 2. Acesso ao painel

O seu acesso (`mar7insworkflow@gmail.com`) **já está cadastrado no banco**, com a senha guardada embaralhada.
Depois de publicar esta versão, entre pelo botão **Entrar** da página principal (ou abra `/painel`): o mesmo login reconhece se é administrador ou dono de cardápio.

- Para trocar a senha: **Configurações → Trocar minha senha** (mínimo de 10 caracteres).
- Opcional: os segredos `ADMIN_EMAIL` e `ADMIN_SENHA` do Worker continuam funcionando como um segundo acesso.

## 3. Primeiros passos no painel

1. Abra `/painel` e entre com o e-mail e a senha que você acabou de criar.
2. Em **Configurações**, preencha a **chave PIX**, o nome de quem recebe e o WhatsApp do suporte.
   O WhatsApp também é usado no "Esqueci a senha" da tela de login.
3. Em **Assinaturas**, confira os valores padrão (R$ 29,90 e R$ 300,00), os dias de teste (7) e a tolerância (3).
4. Confira a Yasmin em **Clientes**.

## Como funciona a cobrança (PIX manual)

1. O cliente se cadastra na página de vendas e ganha os dias de teste.
2. Na área dele, aba **Assinatura e conta**, aparecem a chave PIX, o valor mensal ou anual e o botão **Já paguei**.
3. O pagamento aparece no painel em **Pagamentos** (o número em amarelo no menu).
4. Confira no seu banco e toque em **Confirmar**. O vencimento avança 1 mês (mensal) ou 12 meses (anual).
5. Se o cliente pagar direto com você, abra o cliente e use **Registrar pagamento**.
6. Depois do vencimento mais os dias de tolerância, o cardápio fica pausado para o público:
   - aparece "Cardápio indisponível no momento";
   - nada é apagado;
   - o dono continua entrando para pagar;
   - ao confirmar o pagamento, volta na hora.

## O que dá para fazer no painel

| Seção | Função |
|---|---|
| **Visão geral** | clientes por situação, receita mensal, recebido no mês, vencimentos dos próximos 7 dias |
| **Clientes** | buscar e filtrar, criar cliente (gera a senha e uma mensagem pronta para enviar) |
| **Assinaturas** | **valores padrão** (mensal, anual, dias de teste, tolerância) |
| | todas as assinaturas por vencimento, com filtros (vencem em 7 dias, atrasadas, em teste, com valor próprio, suspensas) |
| | ações rápidas: **+7 dias, +1 mês, +1 ano, Suspender e Reativar** |
| Abrir um cliente | editar nome, endereço, modelo, situação, plano, vencimento, e-mail, WhatsApp, CPF/CNPJ e anotações |
| | **Gerar links para o cliente**: link do cardápio + link de acesso para o dono criar a própria senha (vale 24 h e uma vez só), com mensagem pronta e botão de WhatsApp |
| | **valor próprio do cliente** (mensal e/ou anual; vazio = valor padrão) e ajuste do prazo |
| | **Entrar como dono** (modo suporte), **Gerar nova senha**, **Registrar pagamento** |
| | **Suspender** (situação Suspenso) ou **Excluir de vez** (pede para digitar o endereço) |
| **Pagamentos** | conferir, confirmar ou recusar os PIX informados, histórico |
| **Modelos** | os 100 modelos, com estilo, selo Premium, os que aparecem na página inicial e o link da demonstração |
| **Configurações** | nome da plataforma, PIX e WhatsApp do suporte |

## Formas de pedido (aba **Formas de pedido** de cada loja)

1. **Tipo de negócio:** Comida, Loja ou Serviços. Muda as palavras que o cliente e a equipe veem:
   - cardápio ou catálogo ou serviços;
   - cozinha ou pedidos ou atendimentos;
   - prato, produto ou serviço;
   - os nomes das colunas da tela de pedidos.
2. **Como o cliente pode pedir.** Ligue as formas que a loja usa e, se quiser, troque o nome de cada uma:

| Forma | Como funciona |
|---|---|
| Comer aqui / Para viagem | No totem ou no balcão, com senha. É o jeito antigo, e o padrão de quem já usava (a Yasmin continua igual). |
| Na mesa | Pelo QR code da mesa. A aba imprime um QR para cada mesa (até 200), e quem pede por ele já fica com o número no pedido. Dá para trocar "Mesa" por Quarto, Estação, Barraca… |
| Retirar na loja | Pelo celular do cliente, que informa nome e WhatsApp. |
| Entrega | Pede o endereço, soma a **taxa de entrega** e confere o **pedido mínimo**. |
| Combinar pelo WhatsApp | Para serviços e encomendas, por exemplo "Agendar pelo WhatsApp" ou "Pedir orçamento". |

3. **WhatsApp da loja:** nas formas de fora da loja (retirada, entrega e combinar), o pedido fica salvo no painel e abre **pronto no WhatsApp da loja**, para o cliente só tocar em enviar.
   - A mensagem leva os itens, as variações, a taxa, o total, o endereço e o pagamento.
   - O endereço e o telefone ficam guardados no celular do cliente para o próximo pedido.
4. **Pagamento:** PIX, dinheiro (com "troco para quanto?") e cartão de crédito ou débito.
   - Com PIX, a chave aparece para o cliente copiar.
   - Na tela de pedidos aparecem o telefone (com o botão **Responder no WhatsApp**), o endereço, o pagamento e a taxa.
5. **No modo totem** aparecem só as formas de dentro da loja.

Isso é diferente da aba **WhatsApp** (bot M7W). Lá, a loja recebe um aviso automático de cada pedido, mesmo dos feitos no totem.

## Como o catálogo muda (primeira aba da Área do dono)

Cada loja escolhe, no topo da primeira aba:

- **Sempre o mesmo**: todos os itens disponíveis aparecem todo dia. Não tem tela de dias. Promoção é o preço digitado ao
  lado do item. É o padrão de lojas e serviços.
- **Por dia da semana**: um cardápio para cada dia, de segunda a domingo (como sempre foi). É o padrão de restaurantes.
- **Por mês**: um catálogo para cada mês, de janeiro a dezembro. Bom para coleções e temporadas.

A aba muda de nome sozinha (Catálogo, Cardápio da semana, Catálogo do mês) e a planilha acompanha: dias da semana, meses
ou só a coluna Promoção. Quem passa a usar dias ou meses pela primeira vez começa com todos os itens marcados, para nada
sumir da página.

As telas do dono também usam as palavras do ramo: em loja, "tela de pedidos" e "modo balcão"; em serviços, "tela de
atendimentos" e "modo recepção"; em comida, "cozinha" e "totem".

## Variações (tamanho, cor, sabor, adicionais)

Na aba Produtos, cada produto tem a caixa **Variações**. Cada grupo tem:
- um nome (Tamanho, Cor, Sabor, Adicionais…);
- "Escolhe 1" ou "Escolhe várias" (com máximo);
- a marcação de obrigatório ou não;
- as opções, cada uma com o seu acréscimo de preço (pode ser negativo).

O cliente escolhe numa janela antes de pôr no pedido, e o servidor confere as opções e recalcula o preço.

Na planilha, a coluna **Variações** aceita o formato `Tamanho: P / M / G +5; Adicionais (várias, opcional): Bacon +4 / Ovo +2`.
Se a coluna estiver vazia, o produto fica sem variações. Planilhas antigas, sem essa coluna, não mexem nas variações.

## O que cada cliente tem na área dele

- **Letras e tamanhos** (aba Empresa e contato): 168 fontes do Google, separadas em sem serifa, com serifa, destaque,
  manuscrita e máquina de escrever, uma para os títulos e outra para os textos. Três controles de tamanho
  (títulos, textos e preços, de 80% a 150%), com prévia na hora e o botão **Voltar ao padrão do modelo**.

- Tudo o que a Yasmin já tinha: cardápio da semana, produtos com foto, planilha, empresa e contato, pedidos e cozinha, modo totem.
- A aba nova **Assinatura e conta**:
  - situação da assinatura e pagamento por PIX;
  - link e **QR code do cardápio para imprimir**;
  - troca de nome do negócio e de modelo;
  - troca de senha e histórico de pagamentos.

## Pedidos no WhatsApp

Cada pedido novo do totem ou do cardápio chega sozinho no WhatsApp da loja, com a senha, o nome, o tipo, os itens, o total e a observação.
Cada loja configura isso na aba **WhatsApp** da área dela. Dá para cadastrar até 3 números.

| Opção | Custo | Como funciona |
|---|---|---|
| **WhatsApp oficial** (padrão) | cerca de R$ 0,04 a R$ 0,05 por pedido, pago pela Mar7ins | O número oficial da Mar7ins avisa todas as lojas. A loja só coloca o número dela. |
| CallMeBot | grátis | O dono pede uma chave ao robô do CallMeBot. É instável. |
| Evolution API | grátis, com servidor próprio | Envia pelo WhatsApp conectado na Evolution. |
| Z-API | pago | Envia pelo WhatsApp conectado na Z-API. |
| Webhook | — | Envia os dados para n8n, Make ou Zapier. |

Se o WhatsApp falhar, o pedido continua indo normalmente para a cozinha.

### Ligar o WhatsApp oficial (só uma vez, feito por você)

Você vai precisar de:
- um **chip novo**, sem WhatsApp instalado (ou apague a conta do WhatsApp desse número antes);
- um **cartão de crédito** para a Meta cobrar os envios.

1. **Criar o app**
   1. Entre em developers.facebook.com, clique em **Meus apps → Criar app** e escolha o caso de uso **WhatsApp** (conectar com clientes).
   2. Ligue o app a um **portfólio empresarial**. Pode criar o "Mar7ins WorkFlow" na hora.
2. **Cadastrar o número**
   1. No app, abra **WhatsApp → Configuração da API → Adicionar número de telefone**.
   2. Coloque o número do chip e confirme pelo código SMS.
   3. Escolha o nome de exibição, por exemplo **Mar7ins Pedidos**.
   4. Copie o **ID do número de telefone** (Phone number ID).
3. **Cadastrar o pagamento**
   1. Abra business.facebook.com e entre no **Gerenciador do WhatsApp**.
   2. Em **Pagamentos**, adicione o cartão.
4. **Gerar o token permanente**
   1. Ainda em business.facebook.com, abra **Configurações → Usuários → Usuários do sistema → Adicionar** e crie um usuário administrador.
   2. Clique em **Atribuir ativos**, escolha o app e a conta do WhatsApp e dê controle total.
   3. Clique em **Gerar token**, escolha o app e a validade **Nunca**.
   4. Marque as permissões `whatsapp_business_messaging` e `whatsapp_business_management`. Copie o token.
5. **Criar o modelo de mensagem**
   1. No Gerenciador do WhatsApp, abra **Modelos de mensagem → Criar**.
   2. Preencha categoria **Utilidade**, nome `novo_pedido` e idioma **Português (BR)**.
   3. Cole o texto abaixo, com exatamente 7 campos, e os exemplos que a Meta pedir:

```
🛎️ Novo pedido no cardápio {{1}}

Senha: {{2}}
Cliente: {{3}} ({{4}})
Itens: {{5}}
Total: {{6}}
Observação: {{7}}

Aviso automático do cardápio digital Mar7ins WorkFlow.
```

   Exemplos: `Yasmim Lanches`, `012`, `Ana`, `Para viagem`, `2x X-Burguer; 1x Suco`, `R$ 45,00`, `sem cebola`.
   A aprovação costuma levar de alguns minutos a 1 dia.
6. **Ligar na plataforma**
   1. No painel, abra **Configurações → WhatsApp oficial (Meta)**.
   2. Cole o ID do número e o token, confira o nome do modelo (`novo_pedido`) e o idioma (`pt_BR`).
   3. Marque **Ligado para as lojas**, salve e use **Enviar teste** com o seu número.

Pronto: a opção **WhatsApp oficial · incluso** aparece para todas as lojas.

### Acompanhar e resolver erros (painel → **WhatsApp**)

- **Visão geral:** lojas usando, desde quando, avisos enviados e falhas.
- **Número vermelho no menu:** quantos erros estão sem resolver.
- **Cada erro mostra:**
  - de quem é a correção: **sua (bot M7W)** ou **da loja**;
  - o motivo em português e um **Como resolver** com botão para o lugar certo;
  - **Reenviar aviso:** manda de novo o pedido que falhou (os pedidos ficam guardados por 7 dias);
  - **Marcar como resolvido:** tira da lista e fica no **histórico**.
- **Avisos para a loja:** quando o problema é dela (número errado, chave do CallMeBot…), aparece um alerta na aba WhatsApp
  e em **Pedidos e cozinha**. O alerta some quando ela faz um teste que dá certo.
Sem a verificação da empresa, a Meta deixa avisar até 250 números diferentes por dia. Para passar disso, verifique a empresa em **Central de segurança** no business.facebook.com.

## Pagamento online (Mercado Pago)

O cliente paga dentro do cardápio, com **PIX (QR code na hora)** ou **cartão**, e o dinheiro cai direto na conta do Mercado Pago **de cada loja**.
A assinatura das lojas também pode ser paga assim, caindo na **sua** conta, e o plano é renovado sozinho.

Não precisa de segredo novo na Cloudflare nem de configurar aviso (webhook) no Mercado Pago: o endereço do aviso vai junto em cada cobrança.

### Para cada loja (aba **Pagamento online** da área do dono)

1. A loja entra em mercadopago.com.br/developers com a conta dela → **Criar aplicação** → **Pagamentos online** → **Checkout Pro**.
2. Ativa as **Credenciais de produção** e copia o **Access Token** (começa com `APP_USR-`).
3. Cola na aba **Pagamento online**, marca PIX e/ou cartão e toca em **Salvar**. A plataforma confere o token e mostra o nome da conta.
4. Opcional: **Oferecer também nos pedidos feitos na loja** (mesa, balcão e totem). Sem isso, vale só para retirada, entrega e WhatsApp.
5. A conta precisa ter uma **chave PIX** cadastrada no app do Mercado Pago.

Como funciona para o cliente:
- No checkout aparecem **PIX agora (QR code)** e **Cartão agora (online)**, junto das formas de sempre.
- **PIX:** o QR code e o copia e cola aparecem na tela, valem 30 minutos e a tela confirma sozinha quando o PIX cai.
- **Cartão:** abre a página segura do Mercado Pago (até a quantidade de parcelas escolhida pela loja) e volta para o cardápio confirmado.
- O pedido **só chega na cozinha depois de pago**, com o selo **PAGO**. Só então saem o aviso no WhatsApp e o envio para o sistema de caixa (PDV), que recebe `pago_online: true`.
- Se o cliente desiste ou o PIX expira, nada é cobrado e o pedido não aparece na cozinha.
- Na cozinha, um pedido pago online tem o botão **Cancelar e devolver**: ele cancela e devolve o valor inteiro pelo Mercado Pago.

### Para a sua conta (assinaturas)

1. No painel, abra **Configurações → Mercado Pago para as assinaturas**.
2. Cole o Access Token da conta da plataforma, marque PIX e/ou cartão e ligue.
3. Na aba **Assinatura e conta**, as lojas passam a ver **Pagar com PIX agora** e **Pagar com cartão** (anual em até 12x).
4. Aprovado o pagamento, o vencimento avança sozinho (1 mês ou 12 meses) e aparece em **Pagamentos** como confirmado.
   O PIX manual com **Já paguei** continua funcionando como alternativa.

### Segurança

- O token de cada loja fica só no servidor (banco D1). Nunca vai para o cardápio nem volta inteiro para a tela (aparece como ••••1234).
- O aviso do Mercado Pago não é aceito de olhos fechados: o servidor consulta o pagamento no Mercado Pago com o token certo e confere o pedido e o valor antes de liberar.
- Se o aviso não chegar, a tela do cliente confere direto no Mercado Pago a cada poucos segundos. Pedidos sem pagamento por 1 dia são encerrados na limpeza diária.

### Testar

1. Ligue a aba **Pagamento online** com o token de produção.
2. Pelo celular, faça um pedido de R$ 1,00 com **PIX agora** e pague com outra conta (o Mercado Pago não deixa pagar para a própria conta).
3. Confira o pedido na cozinha com o selo **PAGO** e, se quiser, use **Cancelar e devolver**.

## Planos (Essencial, Profissional e Alta Performance)

| Plano | Mensal | Anual (15% off) | O que libera |
|---|---|---|---|
| **Essencial** | R$ 29,90 | R$ 304,98 | Cardápio digital com QR code, pedidos na mesa, no balcão e para viagem, tela da cozinha |
| **Profissional** | R$ 99,90 | R$ 1.018,98 | Tudo do Essencial + retirada, entrega e combinar pelo WhatsApp, pagamento online (Mercado Pago e PagBank) com a opção "Só aceitar pedido pago", aviso de pedido no WhatsApp, envio para o sistema de caixa, comanda do garçom |
| **Alta Performance** | R$ 199,00 | R$ 2.029,80 | Tudo do Profissional + totem de autoatendimento |

- Os preços ficam em **painel → Assinaturas → Preços dos planos** e podem ser mudados.
- O que cada plano libera é conferido **no servidor** (pedido de entrega numa loja Essencial é recusado, por exemplo). Na área do dono, o que está fora do plano aparece com 🔒 e um botão **Ver planos**. Desligar um recurso continua permitido em qualquer plano.
- O modo totem é ligado no próprio aparelho; o plano bloqueia o botão de ligar na área do dono.
- **Lojas que já existiam** (como a Yasmim Lanches) ficam **sem plano escolhido**: continuam com tudo liberado e no preço antigo (o "Preço antigo" da tela Assinaturas) até você escolher o plano delas em **painel → Clientes → abrir a loja → Plano → Salvar plano**. O filtro **Sem plano escolhido** em Assinaturas mostra quais faltam.
- **Loja nova** começa no plano escolhido no cadastro (padrão: Essencial). Durante o teste grátis, o dono troca de plano à vontade na aba **Assinatura e conta**.
- **Depois do teste**, o dono escolhe o plano e paga (PIX manual, PIX ou cartão pelo Mercado Pago). O plano muda quando o pagamento é confirmado, e o novo período conta a partir do vencimento atual (não há cobrança proporcional).
- **Valor próprio** de uma loja (definido no painel) vale só para o plano atual dela. Se ela pagar outro plano, volta ao preço padrão desse plano.
- No painel, **Registrar pagamento** também escolhe o plano.

## Comanda do garçom (plano Profissional ou Alta Performance)

1. Na área do dono, aba **Garçons**: cadastre cada garçom com nome e um **PIN de 4 a 6 números** (cada um com o seu).
2. O garçom abre no celular o endereço mostrado na aba (`/<endereço da loja>#garcom`) e entra com o PIN. A sessão dura 14 horas.
3. Ele vê as mesas (livres e abertas com o total), toca na mesa → **Adicionar itens** → escolhe no próprio cardápio (com as opções dos produtos) → **Enviar para a cozinha**.
4. O pedido entra na cozinha com o nome do garçom e soma na **conta da mesa**. A mesa fica aberta até alguém fechar.
5. **Fechar conta**: taxa de serviço opcional (porcentagem definida na aba Garçons, padrão 10%), divisão por pessoas, uma ou mais formas de pagamento e troco. Não fecha com valor faltando nem fecha duas vezes.
6. A aba **Garçons** mostra as mesas abertas e as contas fechadas do dia, com total e formas de pagamento.

Segurança: o PIN é guardado com hash (PBKDF2 com sal), com limite de tentativas por rede e pausa de 15 minutos após 10 erros seguidos na loja. O garçom só lança pedidos de mesa e fecha contas da loja dele; não entra na área do dono. Removido, perde o acesso na hora. Os pedidos do garçom não passam pelo anti-robô nem pelo pagamento online (são pagos no fechamento da conta). As mesas funcionam pelo garçom mesmo com o QR code de mesa desligado para os clientes.

## Só aceitar pedido pago

Na aba **Pagamento online**, o primeiro bloco é **Só aceitar pedido pago**. Ligado:
- o cliente **tem que pagar online** (Mercado Pago ou PagBank) para o pedido existir, em **todas** as formas de pedido, inclusive mesa, balcão e totem;
- somem as opções de pagar no caixa, na entrega ou pela chave PIX;
- o pedido só chega na cozinha depois que o pagamento é aprovado.

O servidor também confere: um pedido sem pagamento online é recusado, mesmo que alguém tente enviar por fora da tela.
Só dá para ligar com o Mercado Pago ou o PagBank conectado. Se os dois forem desconectados depois, a regra fica pausada para a loja não ficar sem receber pedidos (a aba avisa).

## Pagamento online pelo PagBank (PagSeguro)

Funciona junto com o Mercado Pago, ou no lugar dele. Fica na mesma aba **Pagamento online** da área do dono, na parte **PagBank (PagSeguro)**.

1. A loja entra em minhaconta.pagbank.com.br → **Vendas → Integrações** → **Gerar token**.
2. Cola o token, marca **Ligado** e toca em **Salvar PagBank**. A plataforma confere se o token funciona.
3. Opcional: **Oferecer também nos pedidos feitos na loja** (mesa, balcão e totem) e as parcelas no cartão.
4. Para testar sem dinheiro de verdade, use um token do ambiente de teste (sandbox) e marque **Ambiente de teste**.

Como funciona:
- No checkout aparece **PagBank: PIX ou cartão**. O cliente vai para a página segura do PagBank, que pede o CPF e os dados do pagador (o cardápio não pede documento), e volta para o cardápio confirmado.
- Igual ao Mercado Pago: o pedido só chega na cozinha **depois de pago**, com o selo **PAGO**; o PagBank avisa em `/api/pb/aviso/<endereço da loja>` e o servidor confere o pedido no PagBank antes de liberar; se o aviso não chegar, a volta do cliente confere sozinha.
- **Cancelar e devolver** na cozinha cancela a cobrança no PagBank e devolve o valor inteiro.
- A assinatura da plataforma continua pelo Mercado Pago ou pelo PIX manual.

## Sistema de caixa (PDV)

Cada loja pode mandar os pedidos para o sistema de caixa dela. Basta colar um link.

**Onde:** Área do dono → aba **Caixa (PDV)**.

1. Cole o **link** que o sistema de caixa fornece (começa com `https://`).
2. Se o caixa pedir um token, cole na **Chave de segurança**.
3. Ligue o envio e toque em **Salvar**, depois em **Enviar pedido de teste**. A aba mostra se o caixa recebeu.

Como funciona:
- **Cada pedido novo** (totem, mesa, retirada, entrega) vai para o caixa na hora.
  - O envio sai do servidor, então chega mesmo que o totem desligue.
  - Funciona junto com o aviso de WhatsApp.
- **Mudanças de status** (em preparo, pronto, entregue, cancelado) podem ir também. É uma opção na aba.
- **Se o caixa estiver fora do ar:**
  - o sistema tenta de novo depois de 3 segundos;
  - se continuar falhando, a aba mostra o erro e o botão **Reenviar**.
  - O pedido nunca deixa de ir para a cozinha.
- O histórico dos últimos envios fica na própria aba. Ele é apagado com o mesmo prazo do histórico de WhatsApp.

**Para o técnico do caixa** (também aparece na aba, em "Para o técnico do sistema de caixa"):
- O envio é um `POST` em JSON, com os cabeçalhos `X-Evento` (`pedido.novo`, `pedido.status` ou `teste`) e `X-Pedido-Id`.
- Com a chave de segurança, vão também os cabeçalhos:
  - `Authorization: Bearer <chave>`;
  - `X-Assinatura: sha256=<HMAC-SHA256 do corpo>`.
- O corpo traz:
  - loja, senha, cliente, forma de pedido, mesa, endereço e pagamento;
  - itens com variações;
  - subtotal, taxa e total, em reais e em centavos.
- O `pedido.id` nunca muda. Use-o para não lançar o mesmo pedido duas vezes.
- Respostas 2xx contam como entregue.

**Se o caixa não aceita receber por link** (muitos só têm API própria): ligue por n8n, Make ou Zapier. O conector recebe o nosso envio e traduz para a API do caixa.

## Os 100 modelos

**Na página inicial aparecem 18 destaques**, com filtro por tipo de negócio e o filtro **Internacional**.
Os 100 aparecem para quem já tem conta, na aba **Assinatura e conta**, numa galeria com os mesmos filtros (mais Premium e fundo escuro)
e o link **Ver ao vivo** de cada um.

**Internacionais (18):** Ramen-ya, Izakaya, Korean BBQ, Bubble Tea, Dim Sum House, Phở & Bánh mì, Curry House, Mezze & Kebab,
Trattoria Romana, Pâtisserie Parisienne, NY Deli & Bagels, Fish & Chips Pub, Tapas & Vino, Cevichería, Parrilla Argentina,
Biergarten, Matcha Bar, Diner Anos 50.

**Divertidos (5):** Arcade 8-bit (fliperama com fichas), Candy Shop Pop, Cat Café, Y2K Store, Buffet & Festas.

**Profissionais (8):**
- Room Service de hotel: o cliente pede "No quarto", e o QR code de cada quarto já leva o número;
- Coworking & Café: pede "Na minha estação";
- Lavanderia Self-service, com coleta e entrega;
- Clínica Odontológica, Escritório Contábil, Academia & Personal, Escola de Idiomas e Fotógrafo & Estúdio, com agendamento ou orçamento pelo WhatsApp.

**Estilos visuais:** padrão, neon, vidro, minimalista, luxo, suave e três novos:
- **neo-brutalista:** bordas grossas e sombra dura;
- **retrô pop:** anos 50, com faixa xadrez;
- **editorial:** cara de revista, para negócios sérios.

**Além da comida (13):**
- **Lojas:** Boutique Moda, Beleza & Cosméticos, Presentes & Variedades, Calçados.
- **Serviços:** Salão de Beleza, Barbearia, Pet Shop, Oficina & Auto Center, Estética & Bem-estar.
- **Outros:** Farmácia, Papelaria, Floricultura, Gráfica Rápida.

Esses modelos já vêm com produtos e variações de exemplo e com as formas de pedido do ramo:
- lojas com retirada e entrega;
- serviços com agendamento pelo WhatsApp;
- gráfica com orçamento.

Quem troca para um desses modelos e ainda não configurou as formas de pedido recebe as do modelo.

**Linha clássica (20):** Lanchonete Clássica, Marmitaria Caseira, Pizzaria Napolitana, Hamburgueria Artesanal,
Açaiteria Tropical, Cafeteria, Padaria do Bairro, Sushi & Japonês, Sorveteria Candy, Doceria Fina, Boteco, Churrascaria,
Comida Saudável, Pastelaria, Food Truck, Mexicano, Sabor Nordestino, Cantina Italiana, Espetinho, Delivery Moderno.

**Linha premium e de nicho (36):**
- **Neon (tecnológico):** Tech Neon, Cyber Burger, Pizza Neon, Food Hall.
- **Vidro:** Glass Lounge, Coquetelaria.
- **Luxo:** Bistrô Francês, Steakhouse Black, Wine Bar, Empório Gourmet, Esfiharia Árabe, Cervejaria Artesanal,
  Frutos do Mar, Chocolateria, Padaria Gourmet.
- **Minimalista:** Minimal Nórdico, Omakase, Vegano Verde, Coffee Lab, Restaurante Executivo.
- **Suave:** Gelato Pastel, Poke Havaiano, Brunch, Crepe & Waffle, Quiosque de Praia, Cantina Escolar, Salgaderia & Festas, Sucos & Smoothies.
- **Outros:** Taco Fiesta, Wok Oriental, Thai Street, Hot Dog Retrô, Tapiocaria, Rotisseria, Galeteria, Smash Bold.

Cada modelo tem cores, letras, layout (cartões, lista, fotos grandes ou quadro de menu) e um estilo próprio
(neon, vidro, luxo, minimalista ou suave). Também vem com pratos de exemplo do tipo de negócio.
Os modelos marcados como **Premium** fazem parte do mesmo plano.

Para mudar quais modelos aparecem na página inicial, edite a lista `DESTAQUES` no arquivo `src/modelos.js`.

## Plano da Cloudflare

O plano grátis permite **100 mil acessos por dia, somando todos os clientes**. Um negócio com totem e cozinha
abertos o dia todo usa uns 30 a 40 mil. Quando passar de 2 ou 3 clientes usando totem, assine o
**Workers Paid (US$ 5 por mês)**, que permite 10 milhões por mês. Se o limite grátis estourar, nada é cobrado:
os cardápios param até as 21h (horário de Brasília) e você recebe um e-mail.

## Anti-robô (Turnstile)

Se você já cadastrou `TURNSTILE_SITEKEY` e `TURNSTILE_SECRET`, eles passam a proteger também o cadastro da página
de vendas. O endereço é o mesmo, então não precisa mudar nada no widget.

## Segurança e cópias

- As senhas dos clientes são guardadas embaralhadas (PBKDF2), nunca em texto.
- Um cliente não acessa o cardápio, os pedidos nem as fotos de outro.
- O banco D1 guarda as versões dos últimos 7 dias (Time Travel). Se algo der errado, dá para voltar.

### Segredo CHAVE_SEGURANCA (faça uma vez)

Cloudflare → **Workers e Pages** → **menu** → **Configurações** → **Variáveis e segredos** → **Adicionar** → tipo **Segredo**, nome `CHAVE_SEGURANCA`, valor: um texto aleatório de **48 caracteres ou mais** (gere no seu gerenciador de senhas). Salve e publique.

- A chave que assina os logins (lojas, garçons e painel) passa a vir desse segredo, e não do banco: quem ler o banco não consegue criar login falso.
- Os tokens do Mercado Pago e do PagBank (das lojas e o da plataforma) passam a ficar **cifrados** no banco (AES-GCM). Os que já existiam são cifrados sozinhos no primeiro acesso.
- Ao criar o segredo, **todo mundo precisa entrar de novo uma vez** (lojas, garçons e painel).
- **Guarde uma cópia do segredo.** Se ele for apagado ou trocado, os logins caem e as lojas precisam colar os tokens de pagamento de novo (o sistema não quebra: o pagamento online só fica desligado até colarem).
- Enquanto o segredo não existir, o painel mostra um aviso no topo e o sistema funciona como antes.

### Outras proteções
- Cada tipo de acesso (login do dono, garçom, link de acesso, painel, descadastro) só vale no próprio lugar.
- PIN do garçom: além do limite por rede, **10 PINs errados seguidos na loja** pausam a entrada dos garçons por 15 minutos (fica registrado nos acessos).
- Os arquivos em `/s/` também saem com os cabeçalhos de segurança (`public/_headers`).

## Parte legal (LGPD, termos, cookies)

### O que você precisa fazer antes de divulgar

1. **Preencha os dados da empresa** em Painel → **Configurações**: razão social (ou nome completo), CNPJ ou CPF, endereço,
   e-mail e encarregado de dados. Enquanto faltar algum, as páginas legais mostram "em atualização" e o painel avisa
   na aba **Privacidade (LGPD)**.
2. **Peça a um advogado para revisar** os textos (`src/legal.js`). Eles foram escritos com cuidado para a LGPD, o CDC e o
   Marco Civil, mas não substituem uma revisão profissional.
3. **Avise a Yasmin** (e quem já usa): os nomes, telefones e endereços dos pedidos passam a ser apagados depois de 90 dias.
   Os itens e valores continuam. Na próxima entrada, cada dono precisa aceitar os termos uma vez.
4. **Formalize os acordos de dados com os fornecedores.** Na Cloudflare, leia e aceite o acordo de proteção de dados
   (DPA) em cloudflare.com/cloudflare-customer-dpa, seguindo as instruções da própria página, e guarde uma cópia. Na Meta,
   os termos de dados do WhatsApp Business são aceitos quando você cria o app e o número. Guarde também uma cópia.

### O que já está no sistema

- Páginas públicas: `/privacidade`, `/termos` (com o Acordo de Tratamento de Dados, SLA de 99,5% e regras de cancelamento),
  `/reembolso`, `/cookies`, `/suboperadores`, `/licencas` e `/dados` (formulário do titular e denúncia de conteúdo).
- Cadastro só com a caixa de aceite marcada. Cada aceite fica registrado com versão, data, hora, IP e navegador.
  A caixa de novidades por e-mail é separada e vem desmarcada.
- Para mudar os termos: altere o texto e a data em `VERSAO_TERMOS` ou `VERSAO_PRIVACIDADE` (`src/legal.js`). Cada dono
  recebe o pedido de novo aceite na próxima entrada. Lembre de avisar 30 dias antes, como dizem os termos.
- Aviso de cookies em todas as páginas. Hoje só há armazenamento essencial. Se um dia colocar estatística ou anúncio,
  use `<script type="text/plain" data-consentimento="estatistica" data-src="...">`: ele só roda depois do "sim".
- Na área de cada dono, aba **Assinatura e conta**: baixar todos os dados, ligar ou desligar novidades, cancelar em um
  clique, pedir reembolso (o valor é calculado sozinho) e excluir a conta.
- Limpeza automática todo dia às 03:17: dados pessoais dos pedidos em 90 dias, pedidos em 2 anos, registros de acesso em
  6 meses, contas de teste paradas e contas canceladas 180 dias depois do vencimento. A tabela completa está em
  `/privacidade#retencao`.
- Painel → **Privacidade (LGPD)**: pedidos dos titulares, reembolsos e denúncias, com prazo. Também baixa a lista de quem
  aceitou novidades, já com o link de descadastro de cada pessoa. **Todo e-mail de novidades precisa levar esse link.**
- Fontes servidas pelo próprio site (o Google não recebe o IP de ninguém), bibliotecas dentro do projeto com as licenças
  em `/s/lib/LICENCAS-TERCEIROS.txt`, nenhum rastreador e o `robots.txt` pedindo que robôs de IA não coletem o site.

### DMCA (lei dos Estados Unidos)

Para uma empresa brasileira, vale o **Marco Civil da Internet**, e o canal de denúncia em `/dados` já atende. O registro
de agente DMCA no Copyright Office dos EUA não é obrigatório. Ele só dá proteção extra contra processos nos Estados Unidos.
Se um dia quiser, o registro é feito online em copyright.gov/dmca-directory, com uma taxa paga pelo site, e precisa ser
renovado pelo menos a cada 3 anos.

## Versão do sistema

A versão aparece só no **painel geral** (administração), no fim do menu lateral. Donos de loja e clientes não veem.

- Onde muda: `src/versao.js` (constante `VERSAO_APP`). É o único lugar.
- Formato `vAA.BBB.C.D`:
  - `AA` mudança grande (estrutura, banco, algo que muda o uso)
  - `BBB` funcionalidade nova
  - `C` correção de erro
  - `D` ajuste pequeno (texto, visual)
- Ao subir um número, zere os que vêm depois. Ex.: `v00.002.3.4` + funcionalidade nova = `v00.003.0.0`.
- Suba a versão a cada publicação e anote abaixo.

### Histórico de versões

| Versão | Data | O que mudou |
|---|---|---|
| v00.000.0.1 | 11/12/2026 | Versão inicial. Cardápio: rodapé não cobre mais as fotos no celular; ajustes para celular deitado; áreas de toque maiores; aviso de item some ao abrir a sacola. Versão visível no painel geral. |
