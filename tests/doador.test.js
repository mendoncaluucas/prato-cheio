import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { migrar, limparBanco, encerrar, colunas } from '../src/db.js';
import * as repo from '../src/repositorio.js';

const app = criarApp();

// Datas relativas ao dia da execução, pelo mesmo motivo dos outros arquivos de teste.
function emDias(dias) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

const VALIDADE_FUTURA = emDias(7);

function publicar(doador) {
  const corpo = { tipo: 'Sopa', quantidade: '10 porções', validade: VALIDADE_FUTURA };
  if (doador !== undefined) corpo.doador = doador;
  return request(app).post('/api/doacoes').send(corpo);
}

function minhas(nome) {
  return request(app).get(`/api/doadores/${encodeURIComponent(nome)}/doacoes`);
}

// Pela API não dá para publicar com validade no passado (RNI1), então a doação que
// venceu é gravada direto pelo repositório, como em tests/doacoes.test.js.
function publicadaQueVenceu(doador) {
  return repo.inserir({ tipo: 'Pão', quantidade: '5', validade: emDias(-1), doador });
}

describe('acompanhar as próprias doações (H4b)', () => {
  beforeEach(async () => { await migrar(); await limparBanco(); });
  afterAll(async () => { await encerrar(); });

  // CA4b.1
  // Dado um doador que publicou uma doação informando o nome
  // Quando ele consulta as suas doações
  // Então a doação aparece, com status 'disponivel'
  it('mostra na lista do doador a doação que ele publicou', async () => {
    const criada = await publicar('Padaria Central');
    expect(criada.status).toBe(201);

    const res = await minhas('Padaria Central');
    expect(res.status).toBe(200);
    expect(res.body.map((d) => d.id)).toEqual([criada.body.id]);
    expect(res.body[0].status).toBe('disponivel');
    expect(res.body[0].vencida_sem_aceite).toBe(false);
  });

  // CA4b.2
  // Dado doações de dois doadores diferentes
  // Quando um deles consulta as suas doações
  // Então só as dele aparecem
  it('não mostra a doação de outro doador nem a que não tem doador', async () => {
    const minha = await publicar('Padaria Central');
    await publicar('Mercado Sul');
    await publicar();

    const res = await minhas('Padaria Central');
    expect(res.body.map((d) => d.id)).toEqual([minha.body.id]);
  });

  // CA4b.3
  // Dado uma doação do doador que passou da validade sem aceite
  // Quando ele consulta as suas doações
  // Então ela vem marcada como vencida sem aceite, e as dentro do prazo não
  it('marca como vencida sem aceite a doação que passou da validade', async () => {
    const vencida = await publicadaQueVenceu('Padaria Central');
    const viva = await publicar('Padaria Central');

    const res = await minhas('Padaria Central');
    const porId = Object.fromEntries(res.body.map((d) => [d.id, d]));
    expect(porId[vencida.id].vencida_sem_aceite).toBe(true);
    expect(porId[vencida.id].status).toBe('disponivel');
    expect(porId[viva.body.id].vencida_sem_aceite).toBe(false);
  });

  // CA4b.4
  // Dado doações do doador aceita, coletada e retirada
  // Quando ele consulta as suas doações
  // Então cada uma vem com o status certo, a ONG e o motivo da retirada, e nenhuma
  // conta como vencida sem aceite, mesmo com a validade passada
  it('mostra aceita, coletada e retirada com o status, a ONG e o motivo', async () => {
    const aceita = await publicadaQueVenceu('Padaria Central');
    await repo.aceitar(aceita.id, 'ONG Aceita');

    const coletada = await publicadaQueVenceu('Padaria Central');
    await repo.aceitar(coletada.id, 'ONG Coletou');
    await repo.coletar(coletada.id);

    const retirada = await publicadaQueVenceu('Padaria Central');
    await request(app).post(`/api/doacoes/${retirada.id}/retirar`).send({ motivo: 'embalagem violada' });

    const res = await minhas('Padaria Central');
    const porId = Object.fromEntries(res.body.map((d) => [d.id, d]));
    expect(porId[aceita.id]).toMatchObject({ status: 'aceita', ong: 'ONG Aceita', vencida_sem_aceite: false });
    expect(porId[coletada.id]).toMatchObject({ status: 'coletada', ong: 'ONG Coletou', vencida_sem_aceite: false });
    expect(porId[retirada.id]).toMatchObject({
      status: 'retirada', motivo_retirada: 'embalagem violada', vencida_sem_aceite: false
    });
  });

  // CA4b.5
  // Dado um doador que publicou como "Padaria Central"
  // Quando ele consulta com o nome em maiúsculas e com espaços nas pontas
  // Então encontra a mesma doação
  it('encontra o doador com o nome em outras maiúsculas e com espaços nas pontas', async () => {
    const criada = await publicar('Padaria Central');

    const res = await minhas('  PADARIA central ');
    expect(res.status).toBe(200);
    expect(res.body.map((d) => d.id)).toEqual([criada.body.id]);
  });

  // CA4b.5, na publicação
  // Dado um doador que publica com espaços nas pontas do nome
  // Quando a doação é gravada
  // Então o nome fica sem os espaços
  it('grava o nome do doador sem os espaços das pontas', async () => {
    const criada = await publicar('  Padaria Central  ');
    expect(criada.body.doador).toBe('Padaria Central');
  });

  // CA4b.6
  // Dado um doador que ainda não publicou nada
  // Quando ele consulta as suas doações
  // Então a API responde 200 com lista vazia, e não erro
  it('responde 200 com lista vazia para o doador sem doações', async () => {
    await publicar('Mercado Sul');

    const res = await minhas('Padaria Central');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  // CA4b.7
  // Dado um nome só com espaços, grande demais ou com caractere nulo
  // Quando o doador consulta
  // Então a API recusa com 400 e uma mensagem
  it.each([
    ['só com espaços', '   '],
    ['com mais de 100 caracteres', 'a'.repeat(101)],
    ['com caractere nulo', 'Padaria\0Central']
  ])('recusa com 400 o nome %s', async (_descricao, nome) => {
    const res = await minhas(nome);
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/nome/);
  });

  // CA4b.8
  // Dado um doador publicando sem informar o nome
  // Quando envia tipo, quantidade e validade válidos
  // Então a doação é criada normalmente (H1), com o doador ausente
  it('continua aceitando a publicação sem doador', async () => {
    const semCampo = await publicar();
    expect(semCampo.status).toBe(201);
    expect(semCampo.body.doador).toBeNull();

    // Nome vazio ou só com espaços vale como não informado.
    const vazio = await publicar('   ');
    expect(vazio.status).toBe(201);
    expect(vazio.body.doador).toBeNull();
  });

  // Casos que os critérios acima não cobrem.

  // Dado um doador que não é texto, tem caractere nulo ou passa do tamanho máximo
  // Quando publica
  // Então a API recusa com 400 e a doação não é criada
  it.each([
    ['um número', 42],
    ['um objeto', { nome: 'x' }],
    ['com caractere nulo', 'Padaria\0Central'],
    ['com mais de 100 caracteres', 'a'.repeat(101)]
  ])('recusa na publicação o doador %s', async (_descricao, doador) => {
    const res = await publicar(doador);
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/doador/);

    expect((await request(app).get('/api/doacoes')).body).toEqual([]);
  });

  // Dado um doador com duas doações publicadas em momentos diferentes
  // Quando ele consulta
  // Então a mais recente vem primeiro
  it('ordena da doação mais recente para a mais antiga', async () => {
    const primeira = await publicar('Padaria Central');
    const segunda = await publicar('Padaria Central');

    const res = await minhas('Padaria Central');
    expect(res.body.map((d) => d.id)).toEqual([segunda.body.id, primeira.body.id]);
  });

  // Dado um schema já migrado
  // Quando a migração roda de novo
  // Então a coluna doador existe e a segunda execução não falha
  it('migra a coluna doador de forma idempotente', async () => {
    await migrar();
    await migrar();
    expect(await colunas()).toContain('doador');
  });
});
