// Aba "Campanha": trilha dos atos, recompensas permanentes, chefes, zonas e "por que estou morrendo?".
const painelCampanha = document.getElementById('campanha');
let campanha;

const ESTADO_DEFESA = { perigo: 'Perigo', atencao: 'Atenção', ok: 'Ok' };
const CAMPOS_DEFESA = [['vida', 'Vida'], ['es', 'Escudo de energia'], ['fogo', 'Resist. fogo %'], ['gelo', 'Resist. gelo %'], ['raio', 'Resist. raio %'], ['caos', 'Resist. caos %']];

async function renderCampanha() {
  campanha ??= await app.campanha();
  const { dados, progresso: p } = campanha;
  const ato = dados.atos.find(a => a.n === p.ato) || dados.atos[0];
  const feitos = a => a.recompensas.filter(r => p.feitos.includes(r.id)).length;
  const salvas = JSON.parse(localStorage.getItem('defesas') || '{}');

  painelCampanha.innerHTML = `
    <h1>Campanha</h1>
    <p class="lead">Marque o que já fez. Pontos de passiva, resistências e espírito das quests são permanentes, e o jogo não avisa quando você pula um.</p>

    <ol class="trilha" aria-label="Em que ato você está">
      ${dados.atos.map(a => {
        const completo = a.recompensas.length && feitos(a) === a.recompensas.length;
        return `<li><button data-ato="${a.n}" aria-current="${a.n === ato.n ? 'step' : 'false'}" class="${completo ? 'completo' : ''}">
          <span class="marco" aria-hidden="true"></span>
          <b>Ato ${a.n}</b><span>nível ${esc(a.nivel)}</span>
          ${a.recompensas.length ? `<span class="conta">${feitos(a)} de ${a.recompensas.length}</span>` : ''}
        </button></li>`;
      }).join('')}
    </ol>

    <p class="penalidade">${ato.penalidade
      ? `<b>${ato.penalidade}%</b> nas resistências a fogo, gelo e raio a partir do Ato ${ato.n}. A tela de personagem já mostra o valor com o desconto.`
      : '<b>Sem desconto</b> nas resistências no Ato 1. Ele começa no Ato 2 e cresce 10% por ato.'}</p>
    ${ato.confirmado ? '' : `<p class="a-confirmar">O Ato ${ato.n} é novo na versão 1.0 e ainda não tem guia confiável. O que está aqui é estimativa e vai ser atualizado.</p>`}

    <h2>Recompensas permanentes</h2>
    ${ato.recompensas.length ? `<ul class="recompensas">${ato.recompensas.map(r => `<li><label>
      <input type="checkbox" data-id="${esc(r.id)}" ${p.feitos.includes(r.id) ? 'checked' : ''}>
      <span><b>${esc(r.ganho)}</b><span class="onde">${esc(r.onde)}: ${esc(r.o_que)}</span></span>
    </label></li>`).join('')}</ul>` : '<p class="vazio">Ainda sem informação publicada para este ato.</p>'}

    ${ato.chefes.length ? `<h2>Chefes que mais matam aqui</h2>
    <ul class="chefes">${ato.chefes.map(c => `<li><b>${esc(c.nome)}</b><span class="dano">${esc(c.dano)}</span><p>${esc(c.dica)}</p></li>`).join('')}</ul>` : ''}

    <h2 id="morrendo">Por que estou morrendo?</h2>
    <p class="explica">No jogo, abra a tela de personagem (tecla <kbd>C</kbd>) e copie os números da aba de defesas.</p>
    <form class="defesas" id="f-defesas">
      ${CAMPOS_DEFESA.map(([k, nome]) => `<label>${nome}<input type="number" name="${k}" inputmode="numeric" value="${esc(salvas[k] ?? '')}"></label>`).join('')}
      <button class="primario">Verificar</button>
    </form>
    <div id="diagnostico" aria-live="polite"></div>

    <h2>Zonas em ordem</h2>
    <ol class="zonas">${ato.zonas.map(z => `<li>${esc(z)}</li>`).join('')}</ol>
    <p class="fonte">${esc(dados.fonte)}</p>`;

  painelCampanha.querySelectorAll('[data-ato]').forEach(b => b.onclick = () => salvarProgresso({ ato: Number(b.dataset.ato) }));
  painelCampanha.querySelectorAll('[data-id]').forEach(c => c.onchange = () => {
    const resto = p.feitos.filter(id => id !== c.dataset.id);
    salvarProgresso({ feitos: c.checked ? [...resto, c.dataset.id] : resto });
  });
  document.getElementById('f-defesas').onsubmit = e => { e.preventDefault(); diagnosticar(); };
  if (Object.keys(salvas).length) diagnosticar();
}

async function salvarProgresso(mudanca) {
  const rolagem = painelCampanha.scrollTop;
  Object.assign(campanha.progresso, mudanca);
  await app.progressoSalvar(campanha.progresso);
  await renderCampanha();
  painelCampanha.scrollTop = rolagem;
}

async function diagnosticar() {
  const form = new FormData(document.getElementById('f-defesas'));
  const v = {};
  for (const [k, x] of form) if (x !== '') v[k] = Number(x);
  localStorage.setItem('defesas', JSON.stringify(v));
  const alvo = document.getElementById('diagnostico');
  const r = await app.defesas(v);
  if (!r.length) { alvo.innerHTML = '<p class="vazio">Preencha pelo menos a vida e as resistências.</p>'; return; }
  const ruins = r.filter(x => x.status !== 'ok');
  alvo.innerHTML = `<ul class="diagnostico">${r.map(x => `<li class="${x.status}"><span class="estado-defesa">${ESTADO_DEFESA[x.status]}</span><b>${esc(x.titulo)}</b><p>${esc(x.texto)}</p></li>`).join('')}</ul>
    ${ruins.length ? '<button id="d-coach">Pedir um plano ao coach</button>' : '<p class="tudo-ok">Suas defesas estão boas para este ato. Se ainda morre, conte ao coach de que jeito: ele olha a build.</p>'}`;
  const b = document.getElementById('d-coach');
  if (b) b.onclick = () => {
    const linhas = r.map(x => `- ${x.titulo}`).join('\n');
    perguntarCoach(`Estou morrendo muito no Ato ${campanha.progresso.ato}. Minhas defesas:\n${linhas}\n\nO que eu troco primeiro (equipamento, passivas, frascos) para parar de morrer?`);
  };
}

document.addEventListener('aba', e => e.detail === 'campanha' && renderCampanha());
