// H6a — quem administra aprova o cadastro de uma ONG antes de ela poder aceitar doações.
// Um teste por critério CA6a.* de docs/projeto.md, mais os casos de erro e de limite.
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { migrar, limparBanco, encerrar } from '../src/db.js';
import * as repo from '../src/repositorio.js';
import { ongAprovada } from './ajudantes.js';

const app = criarApp();

function emDias(dias) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

const doacaoValida = { tipo: 'Sopa', quantidade: '10 porções', validade: emDias(7) };

const publicar = () => request(app).post('/api/doacoes').send(doacaoValida);
const cadastrar = (nome) => request(app).post('/api/ongs').send({ nome });
const aprovar = (id) => request(app).post(`/api/ongs/${id}/aprovar`).send();
const listar = () => request(app).get('/api/ongs');
const aceitar = (id, ong) => request(app).post(`/api/doacoes/${id}/aceitar`).send({ ong });

describe('H6a: aprovar o cadastro de uma ONG', () => {
  beforeEach(async () => { await migrar(); await limparBanco(); });
  afterAll(async () => { await encerrar(); });

  // CA6a.1
  // Dado um nome de ONG que ainda não existe
  // Quando quem administra cadastra a ONG
  // Então ela é criada com status 'pendente' e sem data de aprovação
  it('cadastra a ONG como pendente', async () => {
    const res = await cadastrar('Amigos do Bem');

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ nome: 'Amigos do Bem', status: 'pendente', aprovada_em: null });
    expect(res.body.id).toBeTypeOf('number');
  });

  // CA6a.2
  // Dado uma ONG cadastrada e ainda pendente
  // Quando ela tenta aceitar uma doação disponível
  // Então a API recusa com 400 e a doação continua disponível
  it('recusa o aceite de uma ONG que ainda aguarda aprovação', async () => {
    await cadastrar('Amigos do Bem');
    const doacao = await publicar();

    const res = await aceitar(doacao.body.id, 'Amigos do Bem');

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/aguardando aprovação/);
    const lista = await request(app).get('/api/doacoes');
    expect(lista.body.map((d) => d.id)).toEqual([doacao.body.id]);
  });

  // CA6a.3
  // Dado uma ONG aprovada
  // Quando ela aceita uma doação disponível
  // Então a doação passa a constar como aceita em nome dela
  it('deixa uma ONG aprovada aceitar a doação', async () => {
    const ong = await cadastrar('Amigos do Bem');
    const aprovada = await aprovar(ong.body.id);
    expect(aprovada.status).toBe(200);
    expect(aprovada.body).toMatchObject({ id: ong.body.id, status: 'aprovada' });
    expect(aprovada.body.aprovada_em).toBeTruthy();

    const doacao = await publicar();
    const res = await aceitar(doacao.body.id, 'Amigos do Bem');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'aceita', ong: 'Amigos do Bem' });
  });

  // CA6a.4
  // Dado uma ONG já cadastrada
  // Quando se cadastra outra com o mesmo nome, mesmo com outra caixa ou espaços nas pontas
  // Então a API recusa com 400 e a lista continua com uma só
  it.each([
    ['igual', 'Amigos do Bem'],
    ['com outra caixa', 'AMIGOS DO BEM'],
    ['com espaços nas pontas', '  amigos do bem  ']
  ])('recusa cadastrar um nome %s ao de uma ONG já cadastrada', async (_, nome) => {
    await cadastrar('Amigos do Bem');

    const res = await cadastrar(nome);

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/já existe/);
    expect((await listar()).body).toHaveLength(1);
  });

  // CA6a.5
  // Dado um cadastro sem nome utilizável
  // Quando ele é enviado
  // Então a API recusa com 400 e nada é criado
  it.each([
    ['sem o campo nome', {}],
    ['com nome vazio', { nome: '' }],
    ['com nome só de espaços', { nome: '   ' }],
    ['com nome que não é texto', { nome: { x: 1 } }],
    ['com caractere nulo no nome', { nome: 'ONG\0Falsa' }],
    ['com nome acima do limite de 100 caracteres', { nome: 'a'.repeat(101) }]
  ])('recusa cadastrar %s', async (_, corpo) => {
    const res = await request(app).post('/api/ongs').send(corpo);

    expect(res.status).toBe(400);
    expect(res.body.erro).toBeTruthy();
    expect((await listar()).body).toEqual([]);
  });

  it('aceita um nome com exatamente 100 caracteres', async () => {
    const res = await cadastrar('a'.repeat(100));
    expect(res.status).toBe(201);
  });

  // CA6a.6
  // Dado uma ONG que já foi aprovada
  // Quando ela é aprovada de novo
  // Então a API recusa com 400 e a data da primeira aprovação não muda
  it('recusa aprovar duas vezes e mantém a data da primeira aprovação', async () => {
    const ong = await cadastrar('Amigos do Bem');
    const primeira = await aprovar(ong.body.id);

    const segunda = await aprovar(ong.body.id);

    expect(segunda.status).toBe(400);
    expect(segunda.body.erro).toMatch(/já foi aprovada/);
    const [salva] = (await listar()).body;
    expect(salva.aprovada_em).toBe(primeira.body.aprovada_em);
  });

  // CA6a.7
  // Dado uma ONG que não existe
  // Quando se tenta aprová-la, ou aceitar uma doação em nome dela
  // Então a API recusa com 400 e a mensagem diz que ela não está cadastrada
  it('recusa aprovar uma ONG que não existe', async () => {
    const res = await aprovar(999999);
    expect(res.status).toBe(400);
    expect(res.body.erro).toBe('ONG não encontrada');
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999'])(
    'recusa aprovar o id inválido %s como ONG não encontrada',
    async (id) => {
      const res = await aprovar(id);
      expect(res.status).toBe(400);
      expect(res.body.erro).toBe('ONG não encontrada');
    }
  );

  it('recusa o aceite de uma ONG que não está cadastrada', async () => {
    const doacao = await publicar();

    const res = await aceitar(doacao.body.id, 'ONG Fantasma');

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/não cadastrada/);
    const lista = await request(app).get('/api/doacoes');
    expect(lista.body).toHaveLength(1);
  });

  // CA6a.8
  // Dado ONGs pendentes e aprovadas
  // Quando se consulta a lista de ONGs
  // Então todas aparecem com o status, na ordem do cadastro
  it('lista as ONGs com o status de cada uma', async () => {
    const a = await cadastrar('Amigos do Bem');
    const b = await cadastrar('Mesa Solidária');
    await aprovar(a.body.id);

    const res = await listar();

    expect(res.status).toBe(200);
    expect(res.body.map((o) => [o.id, o.nome, o.status])).toEqual([
      [a.body.id, 'Amigos do Bem', 'aprovada'],
      [b.body.id, 'Mesa Solidária', 'pendente']
    ]);
  });

  it('devolve lista vazia quando não há ONG cadastrada', async () => {
    const res = await listar();
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  // Casos que os critérios não previam.

  it('reconhece a ONG aprovada mesmo com outra caixa e registra o nome cadastrado', async () => {
    await ongAprovada(app, 'Amigos do Bem');
    const doacao = await publicar();

    const res = await aceitar(doacao.body.id, '  amigos do bem ');

    expect(res.status).toBe(200);
    expect(res.body.ong).toBe('Amigos do Bem');
  });

  // A ordem das verificações não muda as mensagens que já existiam.
  it('mantém as mensagens de antes: doação inexistente, já aceita, retirada e vencida', async () => {
    expect((await aceitar(999999, 'ONG Fantasma')).body.erro).toBe('doação não encontrada');

    await ongAprovada(app, 'Amigos do Bem');
    const aceita = await publicar();
    await aceitar(aceita.body.id, 'Amigos do Bem');
    expect((await aceitar(aceita.body.id, 'ONG Fantasma')).body.erro).toBe('doação já foi aceita por outra ONG');

    const retirada = await publicar();
    await request(app).post(`/api/doacoes/${retirada.body.id}/retirar`).send({ motivo: 'embalagem violada' });
    expect((await aceitar(retirada.body.id, 'ONG Fantasma')).body.erro).toMatch(/retirada da lista/);

    const vencida = await repo.inserir({ tipo: 'Pão', quantidade: '5', validade: emDias(-1) });
    expect((await aceitar(vencida.id, 'ONG Fantasma')).body.erro).toMatch(/vencida/);
  });

  it('migrar pode rodar de novo sem apagar as ONGs', async () => {
    await cadastrar('Amigos do Bem');
    await migrar();
    expect((await listar()).body).toHaveLength(1);
  });
});
