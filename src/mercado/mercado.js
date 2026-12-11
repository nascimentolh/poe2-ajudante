// Mercado: resumo do loot da sessão. Valores em divines; fmt formata para a tela.

const novaSessao = () => ({ inicio: new Date().toISOString(), itens: [] });

// ponytail: mostra só as últimas 12 horas; sessão esquecida aberta por dias fica com média baixa até o jogador recomeçar.
function resumoSessao(s, fmt, agora = Date.now()) {
  const inicio = new Date(s.inicio).getTime();
  const total = s.itens.reduce((t, i) => t + i.valor, 0);
  const horas = Math.max((agora - inicio) / 3.6e6, 1 / 60);
  const porHora = [];
  for (const i of s.itens) { const h = Math.floor((new Date(i.quando) - inicio) / 3.6e6); porHora[h] = (porHora[h] || 0) + i.valor; }
  const barras = Array.from({ length: Math.floor(horas) + 1 }, (_, h) => ({ h: h + 1, valor: porHora[h] || 0, texto: fmt(porHora[h] || 0) })).slice(-12);
  return {
    inicio: s.inicio, total: fmt(total), porHora: fmt(total / horas), qtd: s.itens.length, barras,
    itens: s.itens.slice(-8).reverse().map(i => ({ nome: i.nome, texto: fmt(i.valor), quando: i.quando })),
  };
}

module.exports = { novaSessao, resumoSessao };
