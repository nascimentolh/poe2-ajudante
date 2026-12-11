// Campanha: atos, recompensas permanentes e o checklist "por que estou morrendo?".

// "Por que estou morrendo?": compara as defesas da tela de personagem com referências do ato.
// Resistências já vêm com a penalidade do ato (o jogo mostra o valor final).
// ponytail: vida de referência é aproximada; ajuste VIDA_REF quando tiver dados do 1.0.
const VIDA_REF = { 1: 250, 2: 500, 3: 900, 4: 1300, 5: 1800, 6: 2200 };
function avaliarDefesas({ ato = 1, vida = 0, es = 0, fogo, gelo, raio, caos }) {
  const out = [];
  const alvo = ato <= 2 ? 50 : 75;
  for (const [nome, v] of [['fogo', fogo], ['gelo', gelo], ['raio', raio]]) {
    if (v == null || Number.isNaN(v)) continue;
    const prox = ato < 6 ? ` No Ato ${ato + 1} ela cai para ${v - 10}%.` : '';
    if (v >= alvo) out.push({ status: 'ok', titulo: `Resistência a ${nome}: ${v}%`, texto: `Boa para o Ato ${ato}.${v - 10 < alvo ? prox : ''}` });
    else if (v >= alvo - 25) out.push({ status: 'atencao', titulo: `Resistência a ${nome}: ${v}%`, texto: `Abaixo do ideal (${alvo}%). Procure ${nome} em anéis, botas e cinto.${prox}` });
    else out.push({ status: 'perigo', titulo: `Resistência a ${nome}: ${v}%`, texto: `Muito baixa: dano de ${nome} vai te matar rápido. Prioridade número 1 no equipamento.${prox}` });
  }
  if (caos != null && !Number.isNaN(caos)) {
    if (ato >= 3 && caos < -20) out.push({ status: 'perigo', titulo: `Resistência a caos: ${caos}%`, texto: 'Negativa demais para o Ato 3 em diante (veneno e caos, como a Viper Napuatzi). Procure caos em algum item.' });
    else out.push({ status: ato >= 3 && caos < 0 ? 'atencao' : 'ok', titulo: `Resistência a caos: ${caos}%`, texto: ato >= 3 && caos < 0 ? 'Um pouco de resistência a caos já ajuda muito daqui pra frente.' : 'Sem urgência por enquanto.' });
  }
  const total = vida + es, ref = VIDA_REF[ato] || 2200;
  if (total) out.push(total >= ref
    ? { status: 'ok', titulo: `Vida + escudo: ${total}`, texto: `Bom para o Ato ${ato} (referência aproximada: ${ref}).` }
    : { status: total >= ref * 0.7 ? 'atencao' : 'perigo', titulo: `Vida + escudo: ${total}`, texto: `Pouco para o Ato ${ato} (referência aproximada: ${ref}). Pegue nós de vida na árvore e vida no equipamento.` });
  const ordem = { perigo: 0, atencao: 1, ok: 2 };
  return out.sort((a, b) => ordem[a.status] - ordem[b.status]);
}

module.exports = { avaliarDefesas };
