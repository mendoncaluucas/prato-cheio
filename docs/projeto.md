# Documento de Projeto — Prato Cheio

*Trabalho 2 · máximo 4 páginas (fora diagramas) · entrega na Aula 10*

## Histórias implementadas na Unidade 2

Além do incremento do [ADR 0001](adr/0001-escopo-unidade-2.md) (RN2, confirmação de coleta
e marcas de hora), a Unidade 2 implementa duas histórias que ficaram de fora da Unidade 1.
Os testes estão em `tests/doacoes.test.js`, no bloco com o nome de cada história.

### H6c — retirar uma doação denunciada

> Como **quem administra a plataforma**, quero retirar da lista uma doação denunciada como
> imprópria, para que nenhuma ONG busque alimento fora das condições.

Rota: `POST /api/doacoes/:id/retirar`, com `{ motivo }`. Na interface, o botão
*Retirar (imprópria)* aparece nas doações disponíveis e nas que aguardam coleta.

| Critério | Dado / Quando / Então |
|---|---|
| CA6c.1 | **Dado** uma doação disponível denunciada, **quando** quem administra a retira com um motivo, **então** ela passa a `retirada`, some da lista e o motivo e a hora ficam registrados |
| CA6c.2 | **Dado** uma doação aceita e ainda não coletada, **quando** é retirada, **então** sai de "aguardando coleta" e a ONG não consegue mais confirmar a coleta |
| CA6c.3 | **Dado** uma doação disponível, **quando** se tenta retirá-la sem motivo, **então** a API recusa com 400 e ela continua disponível |
| CA6c.4 | **Dado** uma doação já coletada, **quando** se tenta retirá-la, **então** a API recusa com 400, porque o alimento já foi entregue |
| CA6c.5 | **Dado** uma doação já retirada, **quando** se tenta retirá-la de novo, **então** a API recusa com 400 e o primeiro motivo é mantido |
| CA6c.6 | **Dado** uma doação retirada, **quando** uma ONG tenta aceitá-la, **então** a recusa diz que ela foi retirada, e não que outra ONG a aceitou |

Decisões de comportamento:
- **Disponível e aceita podem ser retiradas; coletada, não.** Uma ONG que aceitou um
  alimento impróprio também não deve ir buscá-lo. Depois da coleta, retirar não tem efeito
  sobre o alimento.
- **O motivo é obrigatório.** A retirada é a resposta operacional à vigilância sanitária,
  e o motivo é o registro que ela pode cobrar.
- **A condição de status fica no próprio `UPDATE`**, como no aceite (decisão D3): uma
  retirada e uma confirmação de coleta simultâneas não podem ambas vencer.
- **Limitação:** o sistema não tem login, então qualquer pessoa consegue chamar a rota de
  retirada. "Quem administra" ainda não é um papel controlado pelo sistema.

### H6b — relatório semanal de coletas

> Como **Marta**, quero ver, a cada semana, quantas das doações publicadas terminaram
> coletadas, para saber se o piloto está reduzindo o desperdício.

Rota: `GET /api/relatorios/semanal`. Na interface, a tabela *Relatório semanal* fica abaixo
das listas e é atualizada a cada ação. Por que o agrupamento é feito na aplicação, e não em
SQL: [ADR 0006](adr/0006-relatorio-semanal-na-aplicacao.md).

Cada linha é uma **semana de publicação**, identificada pela segunda-feira. Cada doação
cai em exatamente uma situação:

| Coluna | O que conta | Para que serve |
|---|---|---|
| Publicadas | todas as doações publicadas na semana | a base |
| Coletadas no prazo | coleta confirmada até o dia da validade | o resultado que se quer |
| Coletadas após vencer | coleta confirmada depois do dia da validade | contadas à parte: não é comida boa salva |
| Retiradas | retiradas por serem impróprias (H6c) | saem do cálculo da taxa |
| Vencidas | disponíveis ou aceitas com a janela já vencida | o desperdício do **Objetivo de Impacto 2** |
| Em aberto | disponíveis ou aceitas ainda dentro da janela | o que ainda pode ser salvo |
| Taxa de coleta | coletadas no prazo ÷ (publicadas − retiradas) | o indicador do Objetivo 2 |
| Mediana até a coleta | mediana de horas entre publicação e coleta | a medida do **experimento da hipótese** (Objetivo 1) |

| Critério | Dado / Quando / Então |
|---|---|
| CA6b.1 | **Dado** doações publicadas em semanas diferentes, **quando** Marta consulta o relatório, **então** há uma linha por semana, identificada pela segunda-feira, da mais recente para a mais antiga |
| CA6b.2 | **Dado** doações em todas as situações numa mesma semana, **quando** Marta consulta, **então** cada doação aparece em exatamente uma situação, e as situações somam as publicadas |
| CA6b.3 | **Dado** uma semana com doações retiradas, **quando** a taxa de coleta é calculada, **então** as retiradas ficam fora do denominador |
| CA6b.4 | **Dado** uma semana em que todas as doações foram retiradas, **quando** Marta consulta, **então** a taxa aparece vazia, e não como erro nem como 0% |
| CA6b.5 | **Dado** doações coletadas com tempos diferentes, **quando** Marta consulta, **então** vê a mediana de horas entre publicação e coleta |
| CA6b.6 | **Dado** que não há doações, **quando** Marta consulta, **então** recebe um relatório vazio, e não um erro |
| CA6b.7 | **Dado** uma doação aceita cuja coleta foi confirmada depois do dia da validade, **quando** Marta consulta, **então** ela aparece em "coletadas após vencer" e fica fora da taxa de coleta |

Decisões de comportamento:
- **A coleta depois da validade é permitida, mas contada à parte.** Bloquear impediria a
  ONG que buscou a tempo e só confirmou depois; contar como sucesso mostraria como comida
  salva um alimento que pode ter sido buscado vencido. Na lista "aguardando coleta", a
  doação vencida aparece com um aviso para confirmar só se a busca foi feita no prazo. O
  dia da coleta é comparado no fuso local, o mesmo da validade.
- **As retiradas não entram na taxa.** Alimento impróprio não é comida boa desperdiçada, e
  contá-lo puniria a taxa justamente quando o sistema agiu certo.
- **Mediana, e não média.** Uma única coleta muito atrasada puxaria a média para cima sem
  representar a semana: com coletas de 1 h, 3 h e 24 h, a média seria 9,3 h, e a mediana
  é 3 h.
- **A semana é a da hora gravada, em UTC.** Uma doação publicada num domingo depois das
  21h, no horário de Brasília, entra na semana seguinte. Registrado no ADR 0006.

## Histórias implementadas na Unidade 3

### H4a — ver as doações que venceram sem aceite

A H4 tinha dois comportamentos ("acompanhar" e "ser avisado") e dependia de saber quem é o
doador, o que o sistema ainda não registra. Ela foi quebrada: a H4a entra primeiro, e a H4b
(identificar o doador e avisá-lo das doações dele) vem logo depois, descrita mais abaixo.

> Como **doador**, quero ver as doações que passaram da validade sem nenhuma ONG aceitar,
> para saber se vale a pena continuar publicando.

Rota: `GET /api/doacoes/vencidas`. Na interface, a seção *Vencidas sem aceite*.

| Critério | Dado / Quando / Então |
|---|---|
| CA4a.1 | **Dado** uma doação que passou da validade sem aceite, **quando** o doador consulta, **então** ela aparece, e não aparece entre as disponíveis |
| CA4a.2 | **Dado** uma doação com validade de hoje ou futura, **quando** o doador consulta, **então** ela não aparece, porque a validade do próprio dia ainda vale |
| CA4a.3 | **Dado** uma doação vencida que foi aceita, coletada ou retirada, **quando** o doador consulta, **então** ela não aparece |
| CA4a.4 | **Dado** doações que venceram em dias diferentes, **quando** o doador consulta, **então** a que venceu por último vem primeiro |
| CA4a.5 | **Dado** uma doação vencida sem aceite, **quando** uma ONG tenta aceitá-la, **então** a API recusa com 400 e ela continua na lista |

Decisões de comportamento:
- **"Vencida" continua sem ser um status.** A consulta usa a data, como a RN2 e o relatório
  semanal, e nenhuma coluna nova foi criada.
- **Limitação:** a H4a mostra as vencidas de todos os doadores. A lista de cada doador
  vem da H4b.

### H4b — acompanhar as próprias doações e ver as que venceram

Com a H4a pronta, faltava o sistema saber de quem é cada doação. A H4b acrescenta uma
identificação mínima e deixa o doador acompanhar só o que ele publicou.

> Como **doador**, quero acompanhar as doações que publiquei e ser avisado quando alguma
> expirar sem ser aceita, para saber se vale a pena continuar publicando.

Rota: `GET /api/doadores/:nome/doacoes`. Na interface, o campo *Seu nome (opcional)* ao
publicar e a seção *Minhas doações*.

| Critério | Dado / Quando / Então |
|---|---|
| CA4b.1 | **Dado** um doador que publicou uma doação informando o nome, **quando** ele consulta as suas doações, **então** ela aparece, com status `disponivel` |
| CA4b.2 | **Dado** doações de outro doador e doações sem doador, **quando** ele consulta, **então** só as dele aparecem |
| CA4b.3 | **Dado** uma doação dele que passou da validade sem aceite, **quando** ele consulta, **então** ela vem marcada como vencida sem aceite (`vencida_sem_aceite`), e as dentro do prazo não |
| CA4b.4 | **Dado** doações dele aceita, coletada e retirada, **quando** ele consulta, **então** cada uma vem com o status certo, a ONG e o motivo da retirada quando existem, e nenhuma conta como vencida sem aceite |
| CA4b.5 | **Dado** um doador que publicou como "Padaria Central", **quando** ele consulta com outras maiúsculas ou com espaços nas pontas, **então** encontra as mesmas doações |
| CA4b.6 | **Dado** um doador sem nenhuma doação, **quando** ele consulta, **então** a API responde 200 com lista vazia |
| CA4b.7 | **Dado** um nome só com espaços, com mais de 100 caracteres ou com caractere nulo, **quando** ele consulta, **então** a API recusa com 400 |
| CA4b.8 | **Dado** um doador que publica sem informar o nome, **quando** envia tipo, quantidade e validade válidos, **então** a doação é criada normalmente, só não aparece em "Minhas doações" de ninguém |

Rastreabilidade (critério ↔ teste):

| Critério | Teste |
|---|---|
| CA4b.1 | `tests/doador.test.js`, "mostra na lista do doador a doação que ele publicou" |
| CA4b.2 | `tests/doador.test.js`, "não mostra a doação de outro doador nem a que não tem doador" |
| CA4b.3 | `tests/doador.test.js`, "marca como vencida sem aceite a doação que passou da validade" |
| CA4b.4 | `tests/doador.test.js`, "mostra aceita, coletada e retirada com o status, a ONG e o motivo" |
| CA4b.5 | `tests/doador.test.js`, "encontra o doador com o nome em outras maiúsculas e com espaços nas pontas" e "grava o nome do doador sem os espaços das pontas" |
| CA4b.6 | `tests/doador.test.js`, "responde 200 com lista vazia para o doador sem doações" |
| CA4b.7 | `tests/doador.test.js`, "recusa com 400 o nome ..." (três casos) |
| CA4b.8 | `tests/doador.test.js`, "continua aceitando a publicação sem doador" e "recusa na publicação o doador ..." (entrada inválida) |
| Interface | `tests/interface.test.js`, bloco "minhas doações (H4b)": publicar com nome e consultar, destaque das vencidas, nome vazio e doador sem doações |

Decisões de comportamento:
- **Identificação mínima, sem login.** Uma coluna `doador` (texto) em `doacoes`, criada em
  `migrar()` só se ainda não existir. O campo é opcional na publicação, para não quebrar a
  H1: quando vem, passa pelas mesmas defesas dos outros textos (espaços das pontas
  cortados, vazio vale como ausente, caractere nulo recusado) e tem limite de 100
  caracteres.
- **O nome é comparado sem diferenciar maiúsculas de minúsculas**, e sem os espaços das
  pontas. Acentos contam: "Padaria" e "Pádaria" são nomes diferentes.
- **"Vencida" continua sem ser um status.** A marca `vencida_sem_aceite` é calculada pela
  mesma regra da H4a (continua `disponivel` e a validade é anterior a hoje). A lista vem
  da mais recente para a mais antiga. `GET /api/doacoes/vencidas` não mudou.
- **O aviso é na tela.** A seção mostra um destaque com a quantidade de doações do doador
  que venceram sem aceite. O navegador guarda o último nome consultado (`localStorage`),
  então ao abrir a página o aviso já aparece, se o armazenamento estiver disponível.
- **Limitações:** não há login, então qualquer pessoa que saiba o nome vê a lista daquele
  doador, e duas pessoas que usem o mesmo nome compartilham a lista. Não há e-mail, push
  nem outra notificação: o doador só é avisado se abrir a página. Doações publicadas
  antes da H4b não têm doador e não aparecem em nenhuma lista.

### H6a — aprovar o cadastro de uma ONG

> Como **quem administra a plataforma**, quero aprovar o cadastro de uma ONG antes de ela
> poder aceitar doações, para que só organização verificada retire alimento.

É a resposta ao conflito "crescer × qualidade" da análise: qualquer ONG pode pedir
cadastro, mas só a aprovada retira alimento.

Rotas: `POST /api/ongs` (cadastra), `GET /api/ongs` (lista) e `POST /api/ongs/:id/aprovar`.
Na interface, a seção *ONGs* para cadastrar e a lista *ONGs cadastradas*, com o botão
*Aprovar* nas pendentes. O aceite (`POST /api/doacoes/:id/aceitar`) continua recebendo o nome
da ONG, e agora confere se ela existe e está aprovada.

| Critério | Dado / Quando / Então |
|---|---|
| CA6a.1 | **Dado** um nome de ONG que ainda não existe, **quando** quem administra a cadastra, **então** ela é criada com status `pendente` e sem data de aprovação |
| CA6a.2 | **Dado** uma ONG cadastrada e ainda pendente, **quando** ela tenta aceitar uma doação disponível, **então** a API recusa com 400 ("ONG aguardando aprovação") e a doação continua disponível |
| CA6a.3 | **Dado** uma ONG aprovada, **quando** ela aceita uma doação disponível, **então** a doação passa a `aceita`, em nome dela |
| CA6a.4 | **Dado** uma ONG já cadastrada, **quando** se cadastra outra com o mesmo nome (mesmo com outra caixa ou espaços nas pontas), **então** a API recusa com 400 e a lista continua com uma só |
| CA6a.5 | **Dado** um cadastro sem nome, com nome vazio, só de espaços, que não seja texto, com caractere nulo ou com mais de 100 caracteres, **quando** ele é enviado, **então** a API recusa com 400 e nada é criado |
| CA6a.6 | **Dado** uma ONG que já foi aprovada, **quando** ela é aprovada de novo, **então** a API recusa com 400 e a data da primeira aprovação não muda |
| CA6a.7 | **Dado** uma ONG que não existe, **quando** se tenta aprová-la ou aceitar uma doação em nome dela, **então** a API recusa com 400 ("ONG não encontrada" ao aprovar, "ONG não cadastrada" ao aceitar) |
| CA6a.8 | **Dado** ONGs pendentes e aprovadas, **quando** se consulta a lista de ONGs, **então** todas aparecem com o status, na ordem do cadastro |

Rastreabilidade (`tests/ongs.test.js`, salvo onde indicado):

| Teste | Critérios que verifica |
|---|---|
| `cadastra a ONG como pendente` | CA6a.1 |
| `recusa o aceite de uma ONG que ainda aguarda aprovação` | CA6a.2 |
| `deixa uma ONG aprovada aceitar a doação` | CA6a.3 |
| `recusa cadastrar um nome %s ao de uma ONG já cadastrada` (3 variações) | CA6a.4 |
| `recusa cadastrar %s` (6 variações) e `aceita um nome com exatamente 100 caracteres` | CA6a.5 |
| `recusa aprovar duas vezes e mantém a data da primeira aprovação` | CA6a.6 |
| `recusa aprovar uma ONG que não existe`, `recusa aprovar o id inválido %s como ONG não encontrada` e `recusa o aceite de uma ONG que não está cadastrada` | CA6a.7 |
| `lista as ONGs com o status de cada uma` e `devolve lista vazia quando não há ONG cadastrada` | CA6a.8 |
| `tests/interface.test.js`: `cadastrar ONG, ver a recusa do aceite enquanto pendente, aprovar e então aceitar` e dois testes de erro | CA6a.1 a CA6a.3 e CA6a.5 e CA6a.7 pela página |

Decisões de comportamento:
- **O aceite continua pelo nome.** A busca da ONG ignora caixa e espaços nas pontas, e a
  doação guarda o nome como foi cadastrado, não como foi digitado.
- **A checagem da ONG vem por último.** Fica depois das verificações da doação, então as
  mensagens de doação inexistente, já aceita, retirada e vencida não mudaram.
- **Nome único no banco.** Um índice único sobre `lower(nome)` na tabela `ongs` garante isso
  mesmo com dois cadastros ao mesmo tempo. O limite de 100 caracteres existe porque o nome
  entra nesse índice.
- **Aprovar não tem volta.** Não há rejeitar nem revogar: ficou fora do que a história pede.
- **Limitação:** não existe login nesta versão, então a aprovação é aberta, como a retirada
  (H6c) já é. Qualquer pessoa que abra a página consegue aprovar uma ONG. O papel de quem
  administra só passa a valer quando houver identificação.
- **Limitação:** na tela, a ONG que aceita é digitada num campo (começa como "Minha ONG").
  Sem login, nada prova que quem digita o nome é mesmo aquela ONG.

## Decisões de projeto

Cada decisão abaixo responde a algo que a Unidade de Análise já havia levantado — uma
regra, um risco ou uma restrição. As duas primeiras estão registradas em ADR próprio; a
terceira já estava implementada desde o walking skeleton e é formalizada aqui.

| # | Decisão | Alternativas | Requisito/risco da Análise que a motiva |
|---|---|---|---|
| D1 | **Escopo do incremento da Unidade 2:** implementar a RN2 por completo e construir a confirmação de coleta de que a RNI3 depende, sem implementar a RNI3 nem a RN4. ([ADR 0001](adr/0001-escopo-unidade-2.md)) | **A)** Só a RN2 — filtro de janela na listagem. **B)** RN2 + RNI3 completa, com devolução automática à lista e registro de não-comparecimento. → **Escolhida: uma variação de A**, que soma a confirmação de coleta sem a devolução automática. *(uma terceira opção, trazer também a RN4, foi descartada por exigir geocodificação)* | **RN2** (doação só disponível dentro da janela) e **risco R2** (doação aceita e não coletada fica presa). Também destrava o **Objetivo de Impacto 1** e o experimento da hipótese, que hoje são inexecutáveis: das três marcas temporais previstas, só `criada_em` existe. |
| D2 | **Como o PostgreSQL sobe na Unidade 3:** serviço gerenciado (Neon), alcançável por `DATABASE_URL`, com o CI usando seu próprio serviço `postgres` descartável. ([ADR 0002](adr/0002-subida-postgresql.md)) | **A)** PostgreSQL instalado na máquina de cada integrante. **B)** Contêiner Docker local. **C)** Serviço gerenciado gratuito. → **Escolhida: C.** | **Restrição de orçamento próximo de zero** e a exigência de **CI verde a cada entrega**. O `src/db.js` já foi desenhado para isolar a troca atrás de `query()`, e a decisão precisa existir antes da refatoração para não travar a Unidade 3 por falta de banco. |
| D3 | **Como garantir que duas ONGs não aceitem a mesma doação:** a condição vai no próprio `UPDATE` (`WHERE id = ? AND status = 'disponivel'`), e não em uma verificação anterior na aplicação. | **A)** Ler a doação, conferir o status e então gravar, na camada de regra de negócio. **B)** Condição embutida no `UPDATE`, deixando o banco decidir quem chega primeiro. → **Escolhida: B**, com a verificação de A mantida antes dela apenas para produzir uma mensagem de erro clara. | **RNI2** ("quem chega primeiro leva": a primeira ONG fica com a doação e a segunda recebe recusa explícita) e o critério de aceite **CA3.2**. Também sustenta a **RN3**, já que a doação aceita precisa sair da lista de disponíveis de forma confiável. |

## Tabela de trade-offs (uma decisão em detalhe)

Decisão detalhada: **D2 — como o PostgreSQL sobe na Unidade 3.** Foi escolhida para o
detalhamento por ser a que mais divide o grupo em critérios: nenhuma alternativa vence em
todos, e a escolha depende de qual critério pesa mais no contexto do piloto.

| Critério | A) PostgreSQL local | B) Contêiner Docker | C) Serviço gerenciado (Neon) |
|---|---|---|---|
| **Uniformidade entre integrantes** | ruim — versão e configuração divergem entre Windows e Mac | boa — mesma imagem para todos | **ótima** — um único banco, igual para todos |
| **Esforço de configuração inicial** | médio, repetido por pessoa | **alto** — exige Docker e `docker-compose`, que o grupo nunca usou no projeto | **baixo** — criar o projeto e copiar a `DATABASE_URL` |
| **Custo financeiro** | **zero** | **zero** | zero no plano gratuito, sujeito a limites |
| **Funciona sem internet** | **sim** | **sim** | não — passa a exigir conexão para rodar localmente |
| **Proximidade do ambiente real** | média | boa | **alta** — banco remoto, como em produção |
| **Independência do CI** | o CI precisa do próprio banco de qualquer forma | idem | idem — resolvido pelo serviço `postgres` do Actions, já comentado no `ci.yml` |
| **Risco de bloqueio do trabalho** | divergência de ambiente vira tempo de depuração | ferramenta nova somada à troca de banco: dois riscos ao mesmo tempo | **depende de terceiro** — se o serviço mudar o plano, é preciso migrar |

**Leitura da tabela.** As alternativas A e B ganham em independência de rede e custo, mas
perdem justamente no que a Unidade 3 avalia: ela mede a **refatoração**, e tempo gasto
depurando diferença de ambiente entre máquinas não conta como progresso. A alternativa B
resolveria a uniformidade, mas introduz uma ferramenta que ninguém do grupo usou até aqui
— aprender `docker-compose` no mesmo momento em que se troca a camada de dados soma dois
riscos.

A alternativa C perde em dois critérios reais: exige internet e nos deixa dependentes de
um terceiro. O primeiro é aceitável porque o desenvolvimento já depende de GitHub e CI. O
segundo é mitigado pela própria arquitetura: como `src/db.js` isola o acesso atrás de
`query()`, trocar para a alternativa B significa mudar a `DATABASE_URL` e nada mais —
nenhuma regra de negócio conhece a origem do banco.

## Justificativa das decisões

- **D1 → RN2 e risco R2.** A Análise havia adiado RN2, RN4 e RNI3 como regras que exigiam dados inexistentes. Revendo, a RN2 não exige nenhum dos dados listados: seu critério de verificação se resolve com o campo `validade`, que já existe e já é usado pela RNI1. A decisão corrige essa classificação e ataca o R2 ao fechar o ciclo de vida da doação, que hoje termina em `aceita` e nunca mais muda.
- **D2 → restrição de orçamento e exigência de CI verde.** A Análise registra equipe pequena e orçamento próximo de zero, e o compromisso de CI verde a cada entrega. A decisão respeita as duas coisas: plano gratuito para o desenvolvimento e banco descartável no pipeline, sem custo nem dependência externa no CI.
- **D3 → RNI2 e critério CA3.2.** A regra diz que, entre duas ONGs, a primeira registrada fica com a doação e a segunda recebe recusa explícita. Verificar antes e gravar depois deixa uma janela entre a leitura e a escrita em que as duas passam pela verificação. Colocar a condição no `UPDATE` elimina a janela: a decisão de quem chega primeiro passa a ser do banco, em uma única operação.

## Diagramas

Os diagramas ficam em [`docs/diagramas/`](diagramas/README.md), em Mermaid. Cada um responde
a uma pergunta diferente e expõe uma decisão de projeto:

| Diagrama | Pergunta | Decisão |
|---|---|---|
| [Estados](diagramas/estados.md) | Por quais estados uma doação passa, e o que a faz mudar? | D1 / [ADR 0001](adr/0001-escopo-unidade-2.md) e a H6c |
| [Sequência](diagramas/sequencia.md) | Como as camadas colaboram quando duas ONGs aceitam a mesma doação? | D3 |

A primeira versão foi gerada por IA e revisada pelo grupo. A
[análise crítica](diagramas/analise-critica.md) registra os quatro problemas encontrados —
entre eles, um estado "vencida" que não existe no banco e uma transição da RNI3, adiada pelo
ADR 0001, desenhada como se estivesse implementada.

## ADRs

| ADR | Decisão | Status |
|---|---|---|
| [0001](adr/0001-escopo-unidade-2.md) | Escopo do incremento da Unidade 2 (D1) | aceito |
| [0002](adr/0002-subida-postgresql.md) | Como o PostgreSQL sobe na Unidade 3 (D2) | aceito; revisto pelo 0005, mantido para o piloto |
| [0003](adr/0003-migrar-sqlite-para-postgresql.md) | Migrar o banco de SQLite para PostgreSQL | aceito; reavaliado pelo 0005, mantido |
| [0004](adr/0004-reescrita-usar-postgresql.md) | Usar PostgreSQL — reescrita de um registro incompleto | aceito |
| [0005](adr/0005-reavaliacao-postgresql-varias-cidades.md) | Reavaliação do 0003 para várias cidades | aceito |
| [0006](adr/0006-relatorio-semanal-na-aplicacao.md) | Calcular o relatório semanal na aplicação, e não em SQL (H6b) | aceito |

A decisão D3 não tem ADR próprio: ela foi tomada durante o walking skeleton da Unidade 1
e está documentada aqui e no comentário de `aceitar()`, em `src/repositorio.js`.

## Requisitos não-funcionais

Os três requisitos vêm das restrições e dos stakeholders levantados no `docs/analise.md`.
Cada um mudou uma decisão concreta do projeto.

| # | Requisito | Origem na Análise | Como afeta o design |
|---|---|---|---|
| RNF1 | **Integridade sob acesso simultâneo:** duas ONGs nunca ficam com a mesma doação, e uma doação coletada ou retirada não muda mais de estado | RNI2 ("quem chega primeiro leva") e risco R2 | decisão **D3**: toda mudança de status leva a condição no próprio `UPDATE` (aceitar, coletar e retirar; a aprovação de ONG também), e a verificação em `doacoes.js` serve para dar a mensagem certa |
| RNF2 | **Uso no navegador do celular, com conexão instável:** os voluntários e as ONGs operam na rua, sem instalar nada | stakeholder "voluntários entregadores" e restrição do caso | interface numa página só, sem bibliotecas nem etapa de build (cerca de 15 KB); toda recusa da API aparece na tela; os botões travam durante a requisição para que uma resposta lenta não gere um segundo aceite |
| RNF3 | **Rastreabilidade sanitária mínima:** saber o quê, quanto, até quando e o que aconteceu com cada doação | stakeholder "vigilância sanitária" e conflito principal | três campos obrigatórios (RN1), validade em data real; a hora de cada etapa é gravada (`criada_em`, `aceita_em`, `coletada_em`, `retirada_em`) e a retirada exige motivo (H6c) |

### Como cada requisito pesou nas decisões

- **RNF1 → D3 e H6c.** Sem o requisito, bastaria verificar o status antes de gravar. Com
  ele, a condição precisa estar no `UPDATE`, porque duas requisições podem passar pela
  verificação ao mesmo tempo. A H6c reaproveitou a mesma proteção: a retirada só vale para
  doação `disponivel` ou `aceita`, e isso também está no `UPDATE`.
- **RNF2 → interface simples.** Um framework de interface exigiria baixar dezenas de
  quilobytes a mais e uma etapa de build. Para três ações e duas listas, uma página com
  `fetch` resolve, e carrega rápido mesmo com sinal fraco.
- **RNF3 → o que é obrigatório.** O conflito entre doador e vigilância (análise) foi
  resolvido com o mínimo de campos obrigatórios. As marcas de hora não pesam para o
  doador, porque são gravadas pelo sistema, e dão à vigilância o histórico de cada doação.
  Elas também alimentam o relatório semanal (H6b).

### Limitação conhecida (RNF2)

A interface **não trata a queda da conexão**. Se a rede cair no meio de um clique, a
requisição falha sem mensagem, e o botão fica travado até a página ser recarregada. As
recusas da API aparecem; a falta de resposta, não. A correção é tratar a falha de rede em
cada chamada, mostrando um aviso e destravando o botão.

## Critérios de validação do projeto

Como verificamos que as decisões funcionam:

| O que | Como foi verificado | Onde |
|---|---|---|
| Critérios de aceite das histórias (H1–H3, H4a, H4b, H6a, H6b, H6c) | um teste automatizado por critério, rodando no CI a cada PR | `tests/doacoes.test.js`, `tests/doador.test.js` (H4b), `tests/ongs.test.js` (H6a) e `tests/interface.test.js` |
| RNF1 — integridade sob acesso simultâneo | testes que chamam o repositório direto, sem a verificação da aplicação, e conferem que o `UPDATE` sozinho recusa a segunda mudança | bloco `garantias no próprio UPDATE (decisão D3)` |
| RNF3 — dados mínimos e confiáveis | testes de entrada inválida: campos vazios, validade fora do formato, ONG ausente | bloco `validação de entrada` |
| Os testes testam de verdade | cada regra foi removida de propósito, e o teste correspondente teve de falhar | registrado nos PRs #12, #14 e #15 |
| A migração para PostgreSQL continua contida em `db.js` | teste que falha se o repositório voltar a usar função de data do SQLite | bloco `robustez do servidor` |
| O sistema sobe | o CI inicia a aplicação e chama `/api/saude` | `.github/workflows/ci.yml` |

## Uso de IA

| Etapa | Nível declarado | O que a IA fez | O que nós fizemos |
|---|---|---|---|
| Decisões de projeto e tabela de trade-offs | IA como colaboradora | organizou no formato da atividade as três decisões e os critérios da tabela, a partir dos dois ADRs e do código já existentes | as decisões já eram nossas: D1 e D2 vinham dos ADRs discutidos no PR #7, e D3 foi tomada durante o walking skeleton da Unidade 1. Escolhemos qual decisão detalhar na tabela e conferimos cada linha da rastreabilidade contra as regras e os riscos do `docs/analise.md` |
