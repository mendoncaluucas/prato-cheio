// Apoio dos testes: cadastra e aprova uma ONG pela API, porque a regra da H6a só deixa
// aceitar doação uma ONG aprovada. `alvo` é o app do supertest ou a URL base do servidor.
import request from 'supertest';

export async function ongAprovada(alvo, nome) {
  const criada = await request(alvo).post('/api/ongs').send({ nome });
  await request(alvo).post(`/api/ongs/${criada.body.id}/aprovar`).send();
  return criada.body;
}
