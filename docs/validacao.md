# Validação — Prato Cheio

*Trabalho 3 · confronto do produto com os critérios de aceite escritos nas Unidades 1 a 3*

Este documento compara o que escrevemos como critério de aceite com o que o sistema faz hoje. Tudo o que está marcado como "sim" foi executado por nós em 01/12/2026, sobre o commit `ad19f94` da `main` (todas as histórias integradas). Onde só lemos o código e não executamos, o texto diz isso.

## Como validamos

Ambiente: PostgreSQL 18.7 descartável em Docker (`postgres:18-alpine`, porta 5447), Node 22.14, `npm ci` limpo. Nenhum comando tocou o banco do Neon.

| Comando | Resultado |
|---|---|
| `DATABASE_URL_TESTE=... npm test` | 6 arquivos, 142 testes, todos passaram |
| `npm run test:cobertura` | 142 testes passaram; 97,13% das linhas, 95,36% dos ramos, 98,14% das funções |
| `npx vitest run tests/integracao.test.js`, três vezes | 8 testes passaram em cada uma |
| `npm start` com `DATABASE_URL` no mesmo banco, porta 3457 | `banco pronto`; `GET /api/saude` devolveu `{"ok":true}`; `GET /` serviu a página com as seções Minhas doações, ONGs cadastradas, Vencidas sem aceite e Relatório semanal |
| CI da `main` no commit `ad19f94` | passou: https://github.com/mendoncaluucas/prato-cheio/actions/runs/46779537807 |

Testes por arquivo: `doacoes.test.js` 72, `ongs.test.js` 26, `doador.test.js` 17, `interface.test.js` 13, `integracao.test.js` 8, `banco.test.js` 6.

Cobertura abaixo de 100%: `server.js` (0%, é só a inicialização, e o CI a cobre subindo o app), os dois caminhos de erro 500 em `app.js` e o erro de `DATABASE_URL` ausente em `db.js`. As linhas 87-88 de `db.js` (acrescentar a coluna `doador`) só rodam na primeira migração de um banco que ainda não a tem, então esse número muda conforme o estado do banco.

Os cenários de integração, com resultado esperado, obtido e a resposta real da API, estão em [`evidencias-integracao.md`](evidencias-integracao.md). Foram quatro cenários de fluxo e três de erro. O cenário 4 foi escrito nesta validação e cobre as histórias da Unidade 3.

## Critérios da Unidade 1 (H1, H2, H3)

Legenda: sim, parcial ou não. Os nomes de teste são do arquivo indicado; todos passaram na execução acima.

| # | Critério de aceite | Atende? | Evidência |
|:--:|---|:--:|---|
| CA1.1 | Doação com tipo, quantidade e validade é registrada como `disponivel` e aparece na lista | sim | `doacoes.test.js` › `mostra a doação publicada na lista de disponíveis`. No servidor real: `POST /api/doacoes` devolveu 201 com `"status":"disponivel"` |
| CA1.2 | Sem tipo, quantidade ou validade, recusa com 400 e não cria | sim | `recusa doação sem os campos obrigatórios` e `recusa campos preenchidos só com espaços (RN1)`. No servidor: quantidade vazia devolveu `400 {"erro":"tipo, quantidade e validade são obrigatórios"}` |
| CA1.3 | Validade já vencida na publicação: 400, não cria | sim | `recusa doação com validade já vencida`. No servidor: validade `2020-01-01` devolveu `400 {"erro":"validade já vencida: a doação não pode ser publicada"}` |
| CA2.1 | A lista de disponíveis devolve exatamente as doações `disponivel` | sim, com o critério refinado | `mostra a doação publicada na lista de disponíveis`, cenário 1 (passo 2). Desde a RN2, uma doação `disponivel` com a validade passada deixa de aparecer (`não mostra na lista uma doação que venceu depois de publicada`). O critério original não previa isso; ver "Mudanças de critério" |
| CA2.2 | Doação aceita não aparece mais para as outras ONGs | sim | `remove a doação da lista de disponíveis depois de aceita`; cenário 1 (passo 4) e cenário 4 |
| CA3.1 | Aceitar muda o status para `aceita`, em nome da ONG, e tira da lista | sim, com a ressalva da H6a | `marca a doação como aceita pela ONG`. Hoje a ONG precisa estar cadastrada e aprovada, o que o critério original não dizia (ver CA6a). Na página, o nome da ONG é digitado, e nada prova quem digita |
| CA3.2 | Segundo aceite é recusado com 400 e a primeira ONG continua responsável | sim | `recusa aceitar uma doação que já foi aceita por outra ONG`; cenário de erro com 6 ONGs em `Promise.all` (1 recebe 200, 5 recebem `400 doação já foi aceita por outra ONG`); `garantias no próprio UPDATE (decisão D3)`. Trocando o `AND status = ?` do `UPDATE` do aceite por uma condição vazia, 2 testes falharam nas 3 execuções (o do bloco D3 e o de leituras simultâneas); o código foi restaurado |

## Critérios das histórias da Unidade 2

### H6c — retirar doação denunciada (`tests/doacoes.test.js`, bloco `retirar doação denunciada (H6c)`)

| # | Critério | Atende? | Evidência |
|:--:|---|:--:|---|
| CA6c.1 | Disponível retirada com motivo: vira `retirada`, some da lista, motivo e hora gravados | sim | `retira uma doação disponível e registra o motivo e a hora`; cenário 2 |
| CA6c.2 | Aceita e não coletada, quando retirada, sai de "aguardando coleta" e a coleta é recusada | sim | `retira uma doação aceita e impede a coleta`; cenário 2 (`400 ... não deve ser buscada`) |
| CA6c.3 | Retirar sem motivo: 400, continua disponível | sim | `recusa retirar sem motivo`; cenário 2 (`400 informe o motivo da retirada`) |
| CA6c.4 | Retirar uma coletada: 400 | sim | `recusa retirar uma doação que já foi coletada`. No servidor: `400 {"erro":"não é possível retirar uma doação que já foi coletada"}` |
| CA6c.5 | Retirar de novo: 400, primeiro motivo mantido | sim | `recusa retirar duas vezes, mantendo o primeiro motivo` |
| CA6c.6 | Aceitar uma retirada: a recusa diz que foi retirada | sim | `recusa aceitar uma doação retirada, dizendo o motivo real`; cenário 2 |

### H6b — relatório semanal (`tests/doacoes.test.js`, blocos `relatório semanal (H6b)` e `coleta após o vencimento`)

| # | Critério | Atende? | Evidência |
|:--:|---|:--:|---|
| CA6b.1 | Uma linha por semana (segunda-feira), da mais recente para a mais antiga | sim | `agrupa por semana, da mais recente para a mais antiga` e `separa domingo 23h59 e segunda 00h00 em semanas diferentes`. No servidor, a semana veio como `"2026-11-30"` (uma segunda-feira) |
| CA6b.2 | Cada doação em exatamente uma situação; a soma fecha nas publicadas | sim | `conta cada doação em uma única situação`; cenários 1, 2 e 3 conferem os totais |
| CA6b.3 | Retiradas fora do denominador da taxa | sim | `calcula a taxa de coleta sem contar as retiradas`; cenário 2 |
| CA6b.4 | Semana toda retirada: taxa vazia, não erro nem 0% | sim, só na API | `não calcula taxa quando todas as doações da semana foram retiradas` e `devolve null, e não NaN, para a taxa sem denominador`. Na página o código mostra "—" quando a taxa é `null` (`public/index.html`), mas nenhum teste confere a tabela do relatório e nós não a exercitamos |
| CA6b.5 | Mediana de horas entre publicação e coleta | sim | `mostra a mediana de horas entre publicação e coleta` e `não mostra mediana numa semana sem coletas`. No servidor: `"medianaHorasAteColeta":0` para uma coleta imediata |
| CA6b.6 | Sem doações: relatório vazio, não erro | sim | `devolve lista vazia quando não há doações` |
| CA6b.7 | Coleta depois da validade: contada à parte e fora da taxa | sim | `conta à parte a coleta confirmada depois da validade, fora da taxa` e `considera no prazo a coleta feita no próprio dia da validade` |

## Critérios das histórias da Unidade 3

### H4a — doações vencidas sem aceite (`tests/doacoes.test.js`, bloco `vencidas sem aceite (H4a)`)

| # | Critério | Atende? | Evidência |
|:--:|---|:--:|---|
| CA4a.1 | Vencida sem aceite aparece, e não entre as disponíveis | sim | `mostra a doação que venceu sem ser aceita`; cenário 3. No servidor, uma doação com validade 3 dias atrás apareceu em `GET /api/doacoes/vencidas` e não em `/api/doacoes` |
| CA4a.2 | Validade de hoje ou futura não aparece | sim | `não mostra doação dentro da validade, nem a que vence hoje` |
| CA4a.3 | Vencida mas aceita, coletada ou retirada não aparece | sim | `não mostra doação vencida que foi aceita, coletada ou retirada` |
| CA4a.4 | Ordem: a que venceu por último primeiro | sim | `ordena da que venceu por último para a mais antiga` e `desempata pela ordem de publicação quando vencem no mesmo dia` |
| CA4a.5 | Aceitar uma vencida: 400, e ela continua na lista | sim | `continua na lista depois de uma tentativa recusada de aceite`; cenário 3. No servidor: `400 {"erro":"doação vencida: a janela de retirada já passou"}` |

### H4b — acompanhar as próprias doações (`tests/doador.test.js` e `tests/interface.test.js`)

| # | Critério | Atende? | Evidência |
|:--:|---|:--:|---|
| CA4b.1 | A doação publicada com o nome aparece na lista do doador, `disponivel` | sim | `mostra na lista do doador a doação que ele publicou`; cenário 4 |
| CA4b.2 | Só as doações dele aparecem | sim | `não mostra a doação de outro doador nem a que não tem doador`; cenário 4 (a sopa de outro doador fica de fora) |
| CA4b.3 | Vencida sem aceite vem marcada com `vencida_sem_aceite` | sim | `marca como vencida sem aceite a doação que passou da validade`. No servidor, a lista do doador trouxe `"vencida_sem_aceite":true` na doação vencida e `false` na outra |
| CA4b.4 | Aceita, coletada e retirada vêm com status, ONG e motivo, e nenhuma conta como vencida | sim | `mostra aceita, coletada e retirada com o status, a ONG e o motivo`; cenário 4 acompanha `disponivel`, `aceita` e `coletada` |
| CA4b.5 | Nome com outras maiúsculas ou espaços nas pontas acha as mesmas doações | sim | `encontra o doador com o nome em outras maiúsculas e com espaços nas pontas`. No servidor, `/api/doadores/%20%20padaria%20central%20/doacoes` devolveu a doação de "Padaria Central" |
| CA4b.6 | Doador sem doações: 200 com lista vazia | sim | `responde 200 com lista vazia para o doador sem doações` |
| CA4b.7 | Nome só de espaços, com mais de 100 caracteres ou com caractere nulo: 400 | sim | `recusa com 400 o nome %s` (3 casos). No servidor, nome de espaços devolveu 400 |
| CA4b.8 | Publicar sem doador continua funcionando | sim | `continua aceitando a publicação sem doador` e `recusa na publicação o doador %s` |

Pela página: `interface.test.js`, bloco `minhas doações (H4b)` (3 testes) passou.

### H6a — aprovar o cadastro de uma ONG (`tests/ongs.test.js`)

| # | Critério | Atende? | Evidência |
|:--:|---|:--:|---|
| CA6a.1 | Cadastro nasce `pendente`, sem data de aprovação | sim | `cadastra a ONG como pendente`. No servidor: `201 {"status":"pendente","aprovada_em":null}` |
| CA6a.2 | ONG pendente que tenta aceitar: 400, doação continua disponível | sim | `recusa o aceite de uma ONG que ainda aguarda aprovação`; cenário 4. No servidor: `400 {"erro":"ONG aguardando aprovação: ela só pode aceitar doações depois de aprovada"}`. Retirando a checagem da aprovação (mutação temporária), o cenário 4 falhou com `expected 200 to be 400` |
| CA6a.3 | ONG aprovada aceita, em nome dela | sim | `deixa uma ONG aprovada aceitar a doação`; cenário 4 |
| CA6a.4 | Nome repetido (outra caixa ou espaços): 400 | sim | `recusa cadastrar um nome %s ao de uma ONG já cadastrada` (3 casos). No servidor, `"  mesa solidária "` devolveu `400 já existe uma ONG cadastrada com esse nome` |
| CA6a.5 | Nome ausente, vazio, só espaços, não texto, com nulo ou acima de 100: 400 | sim | `recusa cadastrar %s` (6 casos) e `aceita um nome com exatamente 100 caracteres` |
| CA6a.6 | Aprovar de novo: 400, data da primeira mantida | sim | `recusa aprovar duas vezes e mantém a data da primeira aprovação`. No servidor: `400 esta ONG já foi aprovada` |
| CA6a.7 | ONG inexistente ao aprovar ou ao aceitar: 400 | sim | `recusa aprovar uma ONG que não existe`, `recusa aprovar o id inválido %s...`, `recusa o aceite de uma ONG que não está cadastrada`. No servidor: `400 ONG não encontrada` e `400 ONG não cadastrada: peça o cadastro a quem administra a plataforma` |
| CA6a.8 | Lista de ONGs com status, na ordem do cadastro | sim | `lista as ONGs com o status de cada uma`, `devolve lista vazia quando não há ONG cadastrada` |

Pela página: `interface.test.js` › `cadastrar ONG, ver a recusa do aceite enquanto pendente, aprovar e então aceitar` e dois testes de erro passaram.

## Histórias, regras e objetivos fora do recorte ou só em parte

Aqui estão as lacunas que os critérios acima não mostram. Conferimos cada uma no código antes de classificar.

| Item | Atende? | O que encontramos |
|---|:--:|---|
| H5 — voluntário vê as coletas atribuídas a ele, com endereço | não | Não existe voluntário, endereço nem geolocalização. Um `grep` por voluntário, endereço e geolocalização em `src/` e `public/` não achou nada, e o schema (`src/db.js`) só tem as tabelas `doacoes` e `ongs`, sem coluna de endereço. Nenhuma rota atribui uma coleta a alguém. A análise já dizia que a H5 exigia dados que o modelo não tinha, e nenhum ADR a puxou para o recorte |
| RN4 — a ONG mais próxima do doador tem prioridade | não | `listarDisponiveis` ordena por `id` (ordem de publicação). Sem localização do doador nem da ONG, não há distância para ordenar. Registrada como regra do domínio e nunca implementada |
| RNI3 — aceita e não coletada volta à lista, com o não-comparecimento registrado | não | Não há transição `aceita` para `disponivel` (os únicos `UPDATE` de status são aceitar, coletar, retirar e aprovar ONG) e nada registra a ocorrência na ONG. O ADR 0001 adiou de propósito. Uma doação aceita e vencida fica `aceita`, e só o relatório a conta como vencida sem coleta. O risco R2 segue com acompanhamento manual |
| H4 original — acompanhar e ser avisado | parcial | O doador acompanha (H4b) e vê as vencidas, mas o aviso é só um destaque na página, que ele precisa abrir. Não há e-mail, push ou outra notificação |
| Doador sem login (H4a, H4b) | parcial | Quem souber o nome vê a lista daquele doador, e dois doadores com o mesmo nome dividem a lista. No servidor, `GET /api/doadores/padaria%20central/doacoes` respondeu 200 sem nenhuma credencial. A H4a ainda mostra as vencidas de todos os doadores |
| Papel de quem administra (H6a, H6c) | não | Não há login nem papel. No servidor, `POST /api/ongs/1/aprovar` e a retirada responderam sem credencial. O critério de comportamento passa, mas "quem administra" não é controlado pelo sistema |
| Identidade da ONG ao aceitar | parcial | O aceite recebe o nome da ONG digitado na página (começa como "Minha ONG"). A H6a garante que a ONG existe e foi aprovada, mas não que quem digita é aquela ONG |
| Objetivo de impacto 1 (tempo entre disponível e coletado) e hipótese de Marta | parcial | O sistema grava `criada_em`, `aceita_em` e `coletada_em` e o relatório mostra a mediana (CA6b.5). Falta o piloto: sem dados reais, não medimos linha de base nem confirmamos ou refutamos a hipótese |
| Objetivo de impacto 2 (% que expira sem coleta) | parcial | O relatório traz `vencidasSemColeta` e a taxa de coleta. Também só com dados de teste |
| Objetivo de impacto 3 (porções ou kg entregues) | não | `quantidade` é texto livre ("20 unidades", "5 kg") e nada soma volume. O relatório conta doações, não refeições |
| RNF1, integridade sob acesso simultâneo | sim | Cenário com 6 ONGs, cenário de coleta e retirada simultâneas e `garantias no próprio UPDATE (decisão D3)`; a mutação no `UPDATE` do aceite derrubou 2 testes |
| RNF2, uso no celular com conexão instável | parcial | Há `meta viewport` e a página é um arquivo só, mas não testamos em celular. O `fetch` das ações não tem tratamento de queda de rede (`public/index.html` só usa `try/catch` para o `localStorage`), como o `projeto.md` já avisava |
| RNF3, rastreabilidade sanitária mínima | sim | As respostas reais trazem `criada_em`, `aceita_em`, `coletada_em`, `retirada_em`, `motivo_retirada` e `doador` |
| Interface cobre as histórias (definição de pronto) | parcial | Há teste de interface para publicar, aceitar, coletar, retirar, ONGs e Minhas doações. A seção Vencidas sem aceite e a tabela do relatório carregam na página, mas nenhum teste confere o conteúdo delas |

## Resumo do veredito

Dos 41 critérios escritos (7 da Unidade 1, 13 da Unidade 2 e 21 da Unidade 3), os 41 atendem na API, com os testes passando e, em vários, a resposta real do servidor. Dois levam uma observação (CA2.1 e CA3.1 foram refinados por regras posteriores) e o CA6b.4 só foi confirmado na API.

Essa nota alta diz mais sobre o que escrevemos como critério do que sobre o produto. Nas histórias e regras que ficaram sem critério ou só em parte, o quadro é outro: 3 não atendem (H5, RN4, RNI3), 1 não atende no papel de administrador, 1 não atende no objetivo 3, e 7 itens atendem parcialmente. É essa tabela que mostra o que falta para o piloto.

## Critérios que não atendem — por quê

- **H5 (voluntário).** Exige cadastro de voluntário, endereço e geolocalização. Nenhum desses dados existe, e o ADR 0001 escolheu a RN2 e a coleta no lugar. Para atender seria preciso um modelo de voluntário, atribuição de coleta e um jeito de obter endereço, o que também destravaria a RN4.
- **RN4 (proximidade).** Precisa de localização de doador e ONG e de geocodificação. O ADR 0001 já a descartou por isso.
- **RNI3 (devolver à lista).** Depende de decidir o que acontece com a doação aceita e vencida: voltar sozinha ou por ação de alguém, e como registrar o não-comparecimento. Hoje a doação fica presa em nome da ONG.
- **Papel de administrador.** Sem login, aprovar ONG e retirar doação estão abertos. Seria preciso autenticação e um papel, que nunca entrou no recorte.
- **Objetivo 3.** Para somar porções ou kg, `quantidade` teria de ser estruturada (número e unidade).
- **Avisos ao doador (H4b).** Parcial porque o aviso só existe na tela. E-mail ou push exigiria cadastro de contato e um serviço de envio.

## Mudanças de critério ao longo do semestre

Só listamos o que conseguimos apontar nos documentos ou no histórico do Git.

- **CA1.3 não existia no template.** O template trazia cinco `it.todo`. O critério da validade vencida foi acrescentado na Unidade 1 como sexto teste, porque a Aula 3 tinha prometido isso à H1. Também ficou decidido que a validade do próprio dia vale e que a data é comparada no fuso local, não em UTC (`docs/analise.md`).
- **A afirmação de que os critérios casavam um a um com os `it.todo` era falsa.** O mapeamento real tem um teste cobrindo dois critérios (CA1.1 e CA2.1), como a rastreabilidade da análise registra.
- **RN2 saiu da lista de regras adiadas.** A análise dizia que ela precisava de dados que não tínhamos. Na Unidade 2 vimos que a `validade` já bastava (ADR 0001, nota de revisão em `docs/analise.md`). Isso refinou o CA2.1: a lista de disponíveis deixou de ser "tudo com status `disponivel`".
- **A ordem das checagens do aceite mudou três vezes.** No walking skeleton só havia a conferência do status. A RN2 acrescentou a validade (`1ef522f`), a H6c pôs a mensagem da retirada antes da de "já aceita" (CA6c.6, `22df490`) e a H6a colocou a checagem da ONG por último para não mudar as mensagens anteriores (`projeto.md`; teste `mantém as mensagens de antes`).
- **O aceite passou a exigir ONG aprovada (H6a).** O CA3.1 original não falava em aprovação. A H6a resolveu o conflito "crescer × qualidade" da análise.
- **H4 foi quebrada em H4a e H4b.** A análise já dizia que o "e" na história escondia dois comportamentos e que ela dependia de saber quem é o doador. Entrou primeiro o que não precisava de identificação (H4a) e depois a identificação mínima (H4b).
- **PostgreSQL mudou o que a camada de regras precisa recusar.** A migração do SQLite fez o PostgreSQL exigir recusas que antes passavam: caractere nulo em texto e id acima de 2147483647 viravam erro 500 em vez de 400. O ADR 0003 foi revisto em 26/11 para admitir que a troca não ficou só em `db.js`. A `validade` também passou de texto para `DATE`.
- **Decisões do relatório que o critério original não trazia.** Coleta depois da validade conta à parte, retirada sai do denominador e a mediana substitui a média (`projeto.md`, H6b).

O que aprendemos: critério escrito antes de ter dado costuma ser genérico demais para as bordas (data de hoje, coleta atrasada, doação retirada), e foram os testes dessas bordas que fizeram o grupo decidir. Sobre a migração, a suíte de comportamento ajudou, mas só o PostgreSQL de verdade mostrou os dois casos de erro 500.

## Conferência artefatos × software

Comparamos o que os documentos dizem com o que o código faz. As divergências em texto foram corrigidas nesta branch. As que estão no código ficaram como estão, e vão listadas para o grupo decidir.

| Divergência | Onde | O que fizemos |
|---|---|---|
| README dizia "7 testes em `tests/doacoes.test.js`" e listava só a história zero; hoje são 142 testes em 6 arquivos | `README.md` | corrigido |
| README tratava H4b e H6a como futuras e mandava "implementar" `doacoes.js` e `repositorio.js` | `README.md` | corrigido; a estrutura agora lista `status.js`, `datas.js` e `relatorio.js` |
| `projeto.md` dizia que a página tem "cerca de 9 KB"; o arquivo tem 15.577 bytes | `docs/projeto.md` (RNF2) | corrigido para cerca de 15 KB |
| Tabela de critérios de validação citava só H1 a H3, H6b e H6c, e RNF1 só falava de aceitar, coletar e retirar | `docs/projeto.md` | corrigido: entram H4a, H4b e H6a e a aprovação de ONG |
| Diagrama de estados e de sequência não mostravam a checagem da ONG cadastrada e aprovada no aceite | `docs/diagramas/estados.md` e `sequencia.md` | corrigido |
| ADR 0002 diz que Docker foi descartado, mas hoje o `npm test` exige um PostgreSQL descartável, na prática um contêiner | `docs/adr/0002-subida-postgresql.md` | acrescentada nota de revisão; o Neon segue como banco do grupo |
| `docs/integracao.md` descrevia o CI sem o passo de cobertura | `docs/integracao.md` | corrigido |
| `evidencias-integracao.md` com 92 testes, cobertura antiga e sem o link do CI | `docs/evidencias-integracao.md` | atualizado com a execução de hoje |
| Contagens de teste das refatorações (71, 72, 79, 85) | `docs/refatoracoes.md` | mantidas: são o registro do momento de cada refatoração, não do estado atual |
| ADR 0003 e 0004 falam em "quatro consultas com `RETURNING`" e no SQLite como banco "de hoje"; `repositorio.js` tem seis com `RETURNING` | ADRs | mantidos: são registros datados (08/10), e o ADR 0003 já tem a nota de revisão |
| Comentário em `src/doacoes.js:20` ainda cita o `node:sqlite` | código | **não corrigido** |
| Comentários em `src/repositorio.js:11` e `:98` ainda tratam o SQLite como banco em uso | código | **não corrigido** |
| `docs/refatoracoes.md` tinha o marcador "link da execução do CI verde" em branco e o "(ajustar com o que o grupo de fato fez)" no uso de IA | documento | corrigido: link do CI da `main` depois do #28 e a frase do uso de IA |
| `docs/integracao.md` tinha dois marcadores `[revisar: Victor]` abertos | documento | corrigido, conferindo o log do CI do #27 e os PRs do repositório do professor |
| `docs/analise.md` diz que "a suíte fecha em sete casos" | documento | mantido: é o registro da Unidade 1 |

## Testes da H4a e inversão de regras

Os `it.todo` do template foram trocados por testes de verdade na história zero (commit
`2d8d118`), e cada história seguinte entrou com os seus. Os critérios da H4a estão em
`docs/projeto.md`, e os testes no bloco `vencidas sem aceite (H4a)` de
`tests/doacoes.test.js`.

**Casos que os critérios não previam:**

| Caso | Por que importa | Prova de que o teste funciona |
|---|---|---|
| Duas doações vencem no mesmo dia | sem desempate, a ordem poderia mudar entre duas consultas | invertendo o desempate para `id DESC`, só este teste falha |
| Nenhuma doação venceu sem aceite | a interface depende de `200` com lista vazia para mostrar a mensagem | fazendo a rota recusar lista vazia, este teste falha, e 2 dos anteriores também |

O segundo caso se sobrepõe em parte aos critérios CA4a.2 e CA4a.3, que também esperam lista
vazia. O que ele acrescenta é conferir o status `200` e não depender de haver doações no banco.

**Inversão de regras.** Cada regra foi invertida, a suíte da época (71 testes) rodou, e a
alteração foi desfeita:

| Regra invertida | Onde | Falharam | Continuaram verdes |
|---|---|:--:|:--:|
| H4a: `validade < hoje` virou `validade >= hoje` | `src/repositorio.js` | 5 | 66 |
| RN2 no aceite: `validade < hoje` virou `validade >= hoje` | `src/doacoes.js` | 12 | 59 |

Os testes pegaram as duas inversões. A maioria dos verdes cobre funcionalidades que não
passam por essas regras. Dentro do bloco da H4a, 2 dos 7 testes continuaram verdes na
primeira inversão: o que confere doações aceitas, coletadas ou retiradas e o de lista vazia.
Eles esperam uma lista vazia, e a inversão não muda isso quando o banco não tem doação
disponível. A regra da data é protegida pelos outros 5.

**Repetido em 01/12/2026, com a suíte atual (142 testes).** As mesmas duas inversões, mais a
da marca `vencida_sem_aceite` da H4b, cada uma desfeita em seguida:

| Regra invertida | Onde | Falharam | Continuaram verdes |
|---|---|:--:|:--:|
| H4a: `validade < ?` virou `validade >= ?` | `src/repositorio.js` | 8 (os mesmos 5 do bloco da H4a e os cenários 1, 2 e 3) | 134 |
| RN2 no aceite: `validade < hoje()` virou `>=` | `src/doacoes.js` | 27 | 115 |
| H4b: `d.validade < dia` virou `>=` | `src/doacoes.js` | 5 (2 em `doador.test.js`, 2 em `interface.test.js`, o cenário 4) | 137 |

A segunda inversão derruba mais testes porque quase todo teste de aceite e de coleta passa
pela RN2. Os 2 testes da H4a que seguem verdes na primeira inversão continuam os mesmos.

## Limitações do produto

- **Sem login.** Quem sabe o nome do doador vê a lista dele, e aprovar ONG e retirar doação estão abertos. Autenticação nunca entrou no recorte.
- **Aviso só na tela.** O doador só vê que a doação venceu se abrir a página. E-mail ou push pediria cadastro de contato e um serviço de envio.
- **Quantidade é texto livre.** Por isso o relatório conta doações e não refeições ou quilos.
- **Interface sem tratamento de queda de rede.** Se a conexão cair no meio de uma ação, a página não avisa. Não testamos em celular.
- **Demo no plano gratuito do Render.** O servidor dorme quando fica parado, e a primeira requisição leva cerca de um minuto.

## Uso de IA

A IA foi usada como apoio nesta unidade para rodar o ambiente de validação (PostgreSQL em Docker, testes, cobertura e chamadas à API), escrever o cenário 4 em `tests/integracao.test.js` e redigir a primeira versão deste documento, das evidências e das correções de texto. As mutações das inversões de regra foram temporárias e desfeitas.

O que o grupo conferiu e corrigiu: a pesquisa de integração, escrita com ajuda da IA, dizia que o `npm test` ainda rodava em SQLite localmente. Percebemos ao comparar com o `src/db.js`, que já era só PostgreSQL, e o texto foi corrigido (`c867168`). Ela também afirmou uma coisa sobre a revisão de um PR que o histórico do GitHub não sustentava, e essa frase foi removida. As classificações de "parcial" e os itens não corrigidos ainda dependem da leitura de outro integrante.
