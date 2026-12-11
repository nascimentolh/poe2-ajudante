// Aba "Loot filter" da janela principal.
const painelFiltro = document.getElementById('filtro');
const TIERS = [
  ['S', 'Pare tudo e pegue', 'Vale 1 divine ou mais. Toca som forte e mostra estrela vermelha no minimapa.'],
  ['A', 'Valioso', 'Vale 100 exalted ou mais. Feixe laranja e som.'],
  ['B', 'Vale guardar', 'Vale 10 exalted ou mais. Destaque dourado.'],
];
const NOMES_RIGOR = { campanha: 'Campanha', equilibrado: 'Equilibrado', estrito: 'Estrito' };

async function renderFiltro(msg) {
  const d = await app.filtroPreview();
  const c = d.cfg;
  const liga = d.precos.league;
  painelFiltro.innerHTML = `
    <h1>Seu loot filter</h1>
    <p class="lead">Destaca no chão o que vale dinheiro agora${liga ? `, pelos preços da liga ${esc(liga)}` : ''}, e esconde o lixo conforme o rigor que você escolher. Moedas, gemas e itens novos da liga nunca somem.</p>
    ${avisoLiga(d.precos) && `<p class="aviso-liga">${avisoLiga(d.precos)}</p>`}

    <fieldset class="rigores"><legend>Quanto esconder</legend>
      ${Object.entries(d.rigor).map(([k, desc]) => `<label class="rigor"><input type="radio" name="rigor" value="${k}" ${c.rigor === k ? 'checked' : ''}>
        <b>${NOMES_RIGOR[k]}</b><span>${esc(desc)}</span></label>`).join('')}
    </fieldset>
    <div class="opcoes">
      <label><input type="checkbox" id="f-sons" ${c.sons ? 'checked' : ''}> Tocar som quando cair item valioso</label>
      <label><input type="checkbox" id="f-auto" ${c.auto ? 'checked' : ''}> Atualizar o filtro sozinho a cada hora, quando os preços mudarem</label>
    </div>
    <div class="salvar">
      <button class="primario" id="f-salvar" ${liga ? '' : 'disabled'}>${c.salvo ? 'Atualizar filtro no jogo' : 'Salvar filtro no jogo'}</button>
      <span id="f-msg">${msg || (c.quando ? `<span class="ok">Último salvamento ${haQuanto(c.quando)}.</span>` : liga ? '' : 'Carregando preços…')}</span>
    </div>

    <h2>Como ativar no jogo</h2>
    <ol class="passos">
      <li>No jogo, aperte <kbd>Esc</kbd> e abra <b>Options</b>.</li>
      <li>Vá na aba <b>UI</b> e role até o campo do filtro de itens.</li>
      <li>Escolha <b>PoE2 Ajudante</b> na lista. Se ele não aparecer, clique no ícone de recarregar ao lado.</li>
    </ol>

    <h2>O que vale a pena pegar agora</h2>
    ${TIERS.map(([t, rotulo, desc]) => {
      const tier = d.tiers[t];
      return `<div class="tier"><div class="tier-cabeca"><span class="drop ${t}">${rotulo}</span><p>${desc}</p></div>
        ${tier.total ? `<ul class="itens">${tier.itens.map(i => `<li>${i.icon ? `<img src="${esc(i.icon)}" alt="">` : '<span></span>'}<span>${esc(i.nome)}</span><span class="p">${esc(i.preco)}</span></li>`).join('')}</ul>
          ${tier.total > tier.itens.length ? `<p class="mais">E mais ${tier.total - tier.itens.length} itens neste nível.</p>` : ''}`
          : '<p class="mais">Nenhum item neste nível agora.</p>'}</div>`;
    }).join('')}`;

  document.getElementById('f-salvar').onclick = async () => {
    const cfg = {
      rigor: painelFiltro.querySelector('input[name=rigor]:checked').value,
      sons: document.getElementById('f-sons').checked,
      auto: document.getElementById('f-auto').checked,
    };
    const r = await app.filtroSalvar(cfg);
    renderFiltro(r.ok ? '<span class="ok">Filtro salvo. Agora selecione no jogo (passos abaixo).</span> <button id="f-pasta">Mostrar arquivo</button>'
      : `<span class="erro">${esc(r.erro)}</span>`);
  };
  painelFiltro.addEventListener('click', e => { if (e.target.id === 'f-pasta') app.abrirPastaFiltro(); }, { once: true });
}

document.addEventListener('aba', e => e.detail === 'filtro' && renderFiltro());
app.on('status-precos', () => { if (!painelFiltro.hidden) renderFiltro(); });
