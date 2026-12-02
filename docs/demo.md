# Roteiro da demo — Prato Cheio

*Trabalho 3 · 3 minutos · outra pessoa precisa conseguir reproduzir só lendo isto*

Demo online: https://prato-cheio.onrender.com (plano gratuito do Render, banco no Neon). Se ficar parada, a primeira requisição leva cerca de um minuto para acordar o servidor. O roteiro abaixo roda local; online dá para repetir os passos pela página, menos o INSERT da doação vencida.

## Antes de começar

Precisa de Node 22.13 ou superior e Docker. Os comandos abaixo rodam na pasta do repositório.

```bash
docker run -d --name pc-pg-demo -e POSTGRES_USER=pratocheio -e POSTGRES_PASSWORD=pratocheio -e POSTGRES_DB=pratocheio -p 5432:5432 postgres:18-alpine
cp .env.example .env     # já traz a DATABASE_URL desse contêiner
npm install
npm run db:migrar
npm start                # http://localhost:3000
```

Se a porta 5432 ou a 3000 estiverem ocupadas, troque a da esquerda no `-p`, ajuste a porta na `DATABASE_URL` do `.env` e suba com `PORT=3001 npm start`. Quem usar a demo online pula tudo isto.

**Preparo único: uma doação que já venceu.** A API recusa publicar com validade vencida (CA1.3), então a única forma de ter uma "vencida sem aceite" na hora é gravar uma direto no banco, com a base ainda vazia:

```bash
docker exec pc-pg-demo psql -U pratocheio -d pratocheio -c "INSERT INTO doacoes (tipo, quantidade, validade, doador, criada_em) VALUES ('Pão francês', '30 unidades', CURRENT_DATE - 2, 'Padaria Central', to_char((now() at time zone 'utc') - interval '3 days','YYYY-MM-DD HH24:MI:SS'));"
```

O formato de `criada_em` importa: com outro formato o relatório semanal devolve erro 500 (aconteceu no primeiro teste deste roteiro). Para refazer a demo do zero, rode `docker rm -f pc-pg-demo` e comece de novo.

Abra a página numa aba só, com a janela larga.

## Roteiro (3 minutos)

| Tempo | O que mostrar | O que se prova |
|---|---|---|
| 0:00–0:20 | O problema em uma frase | por que o produto existe |
| 0:20–1:50 | Cadastro e aprovação da ONG, publicação, aceite, acompanhamento, coleta, relatório e as vencidas | o produto executa ponta a ponta |
| 1:50–2:30 | ONG ainda pendente tenta aceitar e é recusada | o limite foi pensado |
| 2:30–3:00 | O que falta e por quê | vocês sabem onde estão |

## Passo a passo reproduzível

Cada passo diz o que fazer e o que falar. O texto falado soma cerca de 310 palavras (uns 2 minutos em ritmo normal); o resto dos 3 minutos é o tempo dos cliques.

**0:00 · O problema**

Não precisa clicar. Fale: "Toda semana, padaria e mercado jogam comida boa fora porque não sabem a quem oferecer a tempo. Enquanto isso, ONGs procuram alimento. O Prato Cheio põe os dois lados na mesma tela: o doador publica, a ONG aceita, e a comida sai antes de estragar."

**0:20 · A ONG entra no sistema**

1. Em *ONGs*, digite `Amigos do Bem` em "Cadastrar ONG" e clique em **Cadastrar ONG**. Aparece o aviso verde "ONG cadastrada" e, em *ONGs cadastradas*, "Amigos do Bem — aguardando aprovação".
2. Clique em **Aprovar**. O aviso muda para "ONG aprovada: Amigos do Bem."

Fale: "Primeiro a ONG se cadastra. Ela nasce pendente, e quem administra a plataforma precisa aprovar. Só depois ela pode aceitar doação."

**0:40 · O doador publica**

3. Em *Publicar doação*: Seu nome `Padaria Central`, tipo `Sopa de legumes`, quantidade `10 porções`, validade de amanhã. Clique em **Publicar**. Aviso "Doação publicada." e a sopa aparece em *Doações disponíveis*.

Fale: "A padaria publica uma sopa e se identifica pelo nome, que é opcional. A doação aparece para as ONGs."

**1:00 · A ONG aceita**

4. Em "Aceitar doações como", digite `Amigos do Bem`. Na sopa, clique em **Aceitar**. Aviso "Doação aceita: Sopa de legumes." A sopa sai de *Doações disponíveis* e vai para *Aguardando coleta*, "aceita por Amigos do Bem".

Fale: "A ONG aceita e a doação sai da lista de disponíveis. Se duas ONGs tentarem ao mesmo tempo, só uma leva: a condição está no próprio UPDATE do banco."

**1:15 · O doador acompanha**

5. Em *Minhas doações*, digite `Padaria Central` e clique em **Consultar**. Aparecem a sopa ("Aceita por Amigos do Bem, aguardando coleta") e o pão francês ("Disponível, mas venceu sem aceite"), com o destaque "Atenção: 1 doação sua venceu sem ser aceita."

Fale: "A padaria não tem login: digita o nome e vê as suas doações. Aqui ela também descobre que o pão de dois dias atrás venceu e ninguém aceitou. É o aviso da H4b."

**1:30 · Coleta e relatório**

6. Em *Aguardando coleta*, clique em **Confirmar coleta**. Aviso "Coleta confirmada: Sopa de legumes." Em *Minhas doações* a sopa passa a "Coletada por Amigos do Bem". Role até *Vencidas sem aceite*: o pão está lá. Em *Relatório semanal*, a semana atual mostra 1 publicada, 1 coletada e taxa de coleta de 100%, e a semana anterior mostra 1 vencida.

Fale: "A ONG confirma a coleta e a doação fecha o ciclo. O relatório semanal conta publicadas, coletadas e vencidas, e a lista de vencidas mostra o que se perdeu."

**1:50 · Caso de erro: ONG sem aprovação**

7. Em *ONGs*, cadastre `Mesa Solidária` e não aprove. Em *Publicar doação*, publique `Frutas`, `5 caixas`, validade de amanhã (o nome do doador continua preenchido).
8. Em "Aceitar doações como", digite `Mesa Solidária` e clique em **Aceitar** nas frutas. Aviso vermelho: "ONG aguardando aprovação: ela só pode aceitar doações depois de aprovada". As frutas continuam em *Doações disponíveis*, e *ONGs cadastradas* mostra "Mesa Solidária — aguardando aprovação".

Fale: "Agora uma ONG que se cadastrou e ninguém aprovou. Ela tenta aceitar e o sistema recusa, dizendo o motivo. A doação continua disponível para as outras. Os erros da API aparecem na tela, não ficam escondidos."

**2:30 · Limitações**

Não precisa clicar. Fale: "O que falta, dito com clareza. Não há login: qualquer pessoa aprova uma ONG, e quem souber o nome do doador vê a lista dele. O aviso de vencida só aparece se o doador abrir a página, não mandamos e-mail nem push. A história do voluntário entregador, a H5, e a prioridade por proximidade, a RN4, ficaram fora, porque pedem cadastro de voluntário e localização. Se a rede cair no meio de um clique, o botão trava até recarregar a página. E a hospedagem gratuita pode hibernar, então o primeiro acesso à demo online pode demorar."

## O que foi conferido ao preparar o roteiro

Rodado em 02/12/2026 contra um PostgreSQL 18 descartável (`postgres:18-alpine`) e `npm start` numa porta livre, com a página real aberta no navegador: todos os passos acima, na ordem, produziram os avisos e as listas descritos. Não foi conferido o tempo falado com cronômetro (a estimativa vem da contagem: cerca de 310 palavras de fala mais os cliques) A demo online (https://prato-cheio.onrender.com) foi conferida só no `/api/saude` e na página inicial.

## Testado por

Em 02/12/2026, o roteiro foi executado a partir de um clone novo do repositório (`main` no commit `ad19f94`), seguindo só os comandos deste arquivo e do README, contra um PostgreSQL 18 descartável. O Victor pediu a execução e ela foi feita com apoio da IA: `npm install`, `npm run db:migrar`, `npm test` (141 testes passando), o INSERT da doação vencida e os passos da API na ordem do roteiro (cadastro e aprovação da ONG, publicação, aceite, consulta do doador, coleta, relatório, vencidas e o erro da ONG pendente). Todos responderam como o texto descreve.

Uma correção veio dessa execução: os ids das doações e das ONGs não começam em 1 se a base já teve linhas, então o roteiro pela página funciona (os botões trazem o id), mas quem repetir os passos pela API precisa usar os ids devolvidos.
