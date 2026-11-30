// Camada de dados do Prato Cheio — acesso ao banco.
// A conexão e o schema estão em src/db.js.
//
// Marcador de parâmetro é `?` (SQL parametrizado evita injeção):
//   const { rows } = await query('SELECT * FROM doacoes WHERE id = ?', [id]);
import { query } from './db.js';
import { STATUS, STATUS_ONG } from './status.js';

// Hora atual em UTC, no formato 'AAAA-MM-DD HH:MM:SS' usado em todas as marcas de hora.
// Gerada aqui, e não com datetime('now'), para o SQL deste arquivo valer igual no
// SQLite e no PostgreSQL: a troca de banco do ADR 0003 fica contida em src/db.js.
function agora() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

// Insere a doação e devolve a linha criada.
// O status 'disponivel' vem do DEFAULT do schema.
export async function inserir({ tipo, quantidade, validade, doador }) {
  const { rows } = await query(
    `INSERT INTO doacoes (tipo, quantidade, validade, criada_em, doador)
     VALUES (?, ?, ?, ?, ?)
     RETURNING *`,
    [tipo, quantidade, validade, agora(), doador ?? null]
  );
  return rows[0];
}

// Devolve as doações disponíveis e ainda dentro da janela de retirada (RN2), da mais
// antiga para a mais recente. `hoje` chega pronto da camada de regra, no fuso local.
export async function listarDisponiveis(hoje) {
  const { rows } = await query(
    `SELECT * FROM doacoes
      WHERE status = ? AND validade >= ?
      ORDER BY id`,
    [STATUS.DISPONIVEL, hoje]
  );
  return rows;
}

// H4a — doações que passaram da validade sem nenhuma ONG aceitar, da que venceu por último
// para a mais antiga. "Vencida" não é um status: a doação continua 'disponivel' no banco, e
// é a data que a separa da lista acima.
export async function listarVencidasSemAceite(hoje) {
  const { rows } = await query(
    `SELECT * FROM doacoes
      WHERE status = ? AND validade < ?
      ORDER BY validade DESC, id`,
    [STATUS.DISPONIVEL, hoje]
  );
  return rows;
}

// H4b — todas as doações de um doador, em qualquer status, da mais recente para a mais
// antiga. O nome é comparado sem diferenciar maiúsculas de minúsculas; os espaços das
// pontas já foram tirados na gravação e na consulta, em doacoes.js.
export async function listarPorDoador(nome) {
  const { rows } = await query(
    `SELECT * FROM doacoes WHERE LOWER(doador) = LOWER(?) ORDER BY id DESC`,
    [nome]
  );
  return rows;
}

// Devolve as doações aceitas cuja coleta ainda não foi confirmada.
export async function listarAguardandoColeta() {
  const { rows } = await query(
    `SELECT * FROM doacoes WHERE status = ? ORDER BY aceita_em, id`,
    [STATUS.ACEITA]
  );
  return rows;
}

// Busca uma doação pelo id. Devolve undefined se não existir.
export async function buscarPorId(id) {
  const { rows } = await query(`SELECT * FROM doacoes WHERE id = ?`, [id]);
  return rows[0];
}

// Marca a doação como aceita pela ONG e devolve a linha atualizada.
//
// O `AND status = 'disponivel'` é o que garante a RNI2 no próprio banco: se duas
// ONGs aceitarem a mesma doação ao mesmo tempo, só a primeira encontra a linha
// disponível. Para a segunda o UPDATE não casa com nenhuma linha e devolve vazio,
// em vez de sobrescrever a ONG que já havia registrado o aceite.
export async function aceitar(id, ong) {
  const { rows } = await query(
    `UPDATE doacoes
        SET status = ?, ong = ?, aceita_em = ?
      WHERE id = ? AND status = ?
     RETURNING *`,
    [STATUS.ACEITA, ong, agora(), id, STATUS.DISPONIVEL]
  );
  return rows[0];
}

// H6b — os dados de que o relatório semanal precisa, sem agrupar.
// O agrupamento por semana fica em doacoes.js de propósito (ADR 0006): as funções de
// data do SQLite e do PostgreSQL são diferentes, e esta consulta funciona igual nos dois.
export async function listarParaRelatorio() {
  const { rows } = await query(
    `SELECT criada_em, status, validade, coletada_em FROM doacoes ORDER BY criada_em`
  );
  return rows;
}

// H6c — retira uma doação denunciada como imprópria e devolve a linha atualizada.
// Só vale para doação ainda não entregue (disponível ou aceita). A condição fica no
// próprio UPDATE pelo mesmo motivo do aceite: uma retirada e uma confirmação de coleta
// simultâneas não podem ambas vencer.
export async function retirar(id, motivo) {
  const { rows } = await query(
    `UPDATE doacoes
        SET status = ?, motivo_retirada = ?, retirada_em = ?
      WHERE id = ? AND status IN (?, ?)
     RETURNING *`,
    [STATUS.RETIRADA, motivo, agora(), id, STATUS.DISPONIVEL, STATUS.ACEITA]
  );
  return rows[0];
}

// Confirma a coleta de uma doação aceita e devolve a linha atualizada.
// Mesma proteção do aceite: a condição de status fica no próprio UPDATE, então uma
// segunda confirmação não regrava a hora da primeira.
export async function coletar(id) {
  const { rows } = await query(
    `UPDATE doacoes
        SET status = ?, coletada_em = ?
      WHERE id = ? AND status = ?
     RETURNING *`,
    [STATUS.COLETADA, agora(), id, STATUS.ACEITA]
  );
  return rows[0];
}

// --- H6a: cadastro e aprovação de ONGs ------------------------------------------------

// Cadastra a ONG como pendente. Devolve a linha criada, ou undefined se já existe uma ONG
// com esse nome (sem diferenciar caixa): o ON CONFLICT deixa o índice único decidir, sem
// uma leitura antes que dois cadastros simultâneos poderiam furar.
export async function inserirOng(nome) {
  const { rows } = await query(
    `INSERT INTO ongs (nome, status, criada_em)
     VALUES (?, ?, ?)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [nome, STATUS_ONG.PENDENTE, agora()]
  );
  return rows[0];
}

// Todas as ONGs, da mais antiga para a mais recente, com o status de cada uma.
export async function listarOngs() {
  const { rows } = await query(`SELECT * FROM ongs ORDER BY id`);
  return rows;
}

export async function buscarOngPorId(id) {
  const { rows } = await query(`SELECT * FROM ongs WHERE id = ?`, [id]);
  return rows[0];
}

// Busca pelo nome, sem diferenciar caixa. Devolve undefined se não existir.
export async function buscarOngPorNome(nome) {
  const { rows } = await query(`SELECT * FROM ongs WHERE lower(nome) = lower(?)`, [nome]);
  return rows[0];
}

// Aprova a ONG e devolve a linha atualizada. A condição de status fica no próprio UPDATE,
// como no aceite: uma segunda aprovação não encontra linha e não regrava a data da primeira.
export async function aprovarOng(id) {
  const { rows } = await query(
    `UPDATE ongs
        SET status = ?, aprovada_em = ?
      WHERE id = ? AND status = ?
     RETURNING *`,
    [STATUS_ONG.APROVADA, agora(), id, STATUS_ONG.PENDENTE]
  );
  return rows[0];
}
