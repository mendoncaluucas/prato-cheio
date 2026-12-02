# Fechamento do Trabalho 3 — Prato Cheio

*Grupo AKMS · Unidade 3 (Construção e integração)*

## O que foi entregue

**Histórias novas.** Os critérios de aceite, os testes e as limitações de cada uma estão em `docs/projeto.md`.

- **H4a:** o doador vê as doações que venceram sem nenhuma ONG aceitar (PR #23, com casos limite no #26).
- **H4b:** o doador se identifica pelo nome, sem login, e acompanha as próprias doações em "Minhas doações", com destaque das que venceram sem aceite (PR #32).
- **H6a:** quem administra aprova o cadastro de uma ONG, e só ONG aprovada aceita doação (PR #31).

**Migração para PostgreSQL** (ADR 0003, Refatoração 1, PRs #24 e #28). O SQLite saiu do `src/db.js`, a `validade` virou `DATE` e o `npm test` só roda contra um banco descartável, apontado por `DATABASE_URL_TESTE`. A troca expôs dois casos que viravam erro 500, e eles passaram a recusas 400.

**Refatorações 2 a 5** (PR #27, em `docs/refatoracoes.md`): constante de status, busca por id e "perdeu a corrida" extraídas, módulos próprios para o relatório e as datas, e uma função única para os POSTs da interface. Cada uma tem a evidência de que os testes continuaram passando.

**Revisão de código do grupo rique1011** (`docs/revisao-rique1011.md`), feita por nós em 12/11/2026. Dela veio a ideia de recusar o teste quando a URL do banco não é descartável.

**CI, cobertura e integração** (PRs #29 e #30): testes de integração que atravessam várias funcionalidades, cobertura medida no CI sem limiar, `docs/evidencias-integracao.md` e a pesquisa `docs/integracao.md`. O CI roda só contra PostgreSQL.

**Demo e retrospectiva:** `docs/demo.md` (roteiro de 3 minutos, com um caso de erro e as limitações) e `docs/retrospectivas/3.md`.

## Validação

A validação das histórias e dos testes está em [`docs/validacao.md`](validacao.md), preenchido em outra branch. Este documento não repete os números de lá, para não envelhecerem em dois lugares.

## Limitações do produto

- **Sem login.** A aprovação de ONG é aberta, a retirada de doação também, e quem souber o nome de um doador vê a lista dele. Na tela, a ONG que aceita é um nome digitado, sem prova de que quem digita é aquela ONG.
- **O aviso de doação vencida só existe na tela.** Não há e-mail nem push, então o doador só descobre se abrir a página. Doações publicadas antes da H4b não têm doador e não aparecem em lista nenhuma.
- **Fora do escopo:** a H5 (voluntário entregador, que exige cadastro e endereço), a RN4 (prioridade por proximidade) e a RNI3 (devolver à lista a doação aceita e não coletada).
- **Rede instável.** Se a conexão cair no meio de um clique, o botão fica travado até recarregar a página (limitação do RNF2).
- **Aprovar não tem volta:** não existe rejeitar nem revogar uma ONG.
- **Hospedagem gratuita:** pode hibernar, e o primeiro acesso depois disso tende a demorar.

## Uso de IA

A disciplina declara, para esta entrega, o nível **IA como colaboradora**. O que a IA fez e o que o grupo fez, por frente:

| Frente | A IA | O grupo |
|---|---|---|
| H4a, H4b e H6a | Implementou rotas, regras, interface e testes nas branches, sob instrução do Victor, e escreveu o rascunho das seções de `docs/projeto.md`. No #32, resolveu com ele o conflito com a H6a e rodou a suíte e a conferência com curl. | Victor definiu o que cada história faria, leu o diff, rodou os testes e abriu os PRs. As decisões de comportamento (nome do doador sem login, "vencida" não ser status, aprovação aberta) são do grupo. |
| Migração e refatorações | Implementou as mudanças de código e os testes e rascunhou README, ADR e `refatoracoes.md`. | Victor revisou os diffs e rodou a suíte. Escolher a ordem do trabalho e proteger o banco do grupo foi decisão nossa. |
| Revisão do rique1011 | Leu o código, apontou candidatos a problema e montou as requisições de teste (conforme o próprio documento da revisão). | O grupo rodou os testes e as requisições, e só marcou como reproduzido o que executou de verdade. |
| Testes de integração, CI e pesquisa | Escreveu os testes de integração, a configuração de cobertura e o texto das evidências, rodou as mutações que provam que os testes falham, e pesquisou as fontes, redigiu e revisou o estilo da pesquisa. | Victor conferiu os fatos do repositório, e os dois pontos da pesquisa que ficaram em aberto foram fechados com o log do CI e a lista de PRs do GitHub. |
| Demo, retrospectiva e este documento | Escreveu o primeiro rascunho a partir do histórico do repositório e testou o roteiro. Os textos passaram por revisão de estilo com a skill humanizer-pt-br. | O grupo conferiu os fatos, preencheu o que só quem viveu a iteração sabe e executa a demo. |

**Revisão oficial de PR.** Foi feita por outros integrantes, e não pela IA: aprovações de Lucas e de Vinicius nos PRs da unidade, e de Victor nos PRs de Lucas. Em três PRs (#23, #24 e #26) a aprovação veio depois do merge.

**O que não confiamos à IA sem conferir.** Os números de testes, as afirmações sobre o repositório e as frases de "o que aprendemos" foram checados no código, no `git log` e no GitHub.
