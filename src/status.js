// Situações possíveis de uma doação. O valor é o que fica gravado na coluna `status`.
export const STATUS = Object.freeze({
  DISPONIVEL: 'disponivel',
  ACEITA: 'aceita',
  COLETADA: 'coletada',
  RETIRADA: 'retirada'
});

// H6a — situações possíveis do cadastro de uma ONG, gravadas na coluna `status` de `ongs`.
export const STATUS_ONG = Object.freeze({
  PENDENTE: 'pendente',
  APROVADA: 'aprovada'
});
