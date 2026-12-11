const conteudo = document.getElementById('conteudo');
const acoes = document.getElementById('acoes');
let atual;

function renderItem(d) {
  atual = d;
  if (!d.item) {
    conteudo.className = 'rolagem vazio';
    conteudo.innerHTML = `<p>Não encontrei um item. Deixe o mouse em cima do item no jogo e aperte <kbd>Ctrl</kbd> <kbd>D</kbd> de novo.</p>
      <p>Funciona com o jogo em inglês ou em português.</p>`;
    acoes.hidden = true;
    return;
  }
  const i = d.item, p = d.preco;
  const rar = i.itemClass.includes('Gem') ? 'Gem' : i.rarity;
  const sobe = (p?.change ?? 0) >= 0;
  const base = i.base && i.base !== i.name ? `${esc(i.base)}, ` : '';

  let valor;
  if (p) {
    valor = `<div class="valor">
        ${p.icon ? `<img src="${esc(p.icon)}" alt="">` : ''}
        <div class="numero">${esc(p.texto)}</div>
        <div class="tendencia">${sparkline(p.spark, sobe)}${p.change != null ? `<span class="${sobe ? 'sobe' : 'desce'}">${sobe ? '+' : '−'}${Math.abs(p.change).toFixed(0)}% em 7 dias</span>` : ''}</div>
      </div>
      <div class="fonte">Preço médio no poe.ninja, liga ${esc(d.league)}, atualizado ${haQuanto(d.updated)}${p.listings ? `, ${p.listings} anúncios` : ''}.</div>`;
  } else {
    const motivo = d.error ? `Não consegui baixar os preços (${esc(d.error)}).`
      : !d.league ? 'Carregando os preços…'
      : i.rarity === 'Rare' ? 'O preço de item raro depende dos mods. Compare itens parecidos no trade.'
      : i.rarity === 'Magic' || i.rarity === 'Normal' ? 'Itens comuns e mágicos quase nunca têm valor de revenda.'
      : `Este item não aparece nos preços da liga ${esc(d.league)}.`;
    valor = `<div class="valor"><div class="numero sem">Sem preço automático</div></div><div class="fonte">${motivo}</div>`;
  }

  conteudo.className = 'rolagem';
  conteudo.innerHTML = `
    <div class="cabeca" style="--cor: var(${COR_RARIDADE[rar] || '--r-normal'})">
      <h1 class="nome">${esc(i.name)}</h1>
      <div class="base">${base}${esc(i.itemClass)}, ${esc(NOME_RARIDADE[rar] || i.rarity)}</div>
      <button class="fechar" id="fechar" aria-label="Fechar">Esc</button>
    </div>
    ${valor}
    ${avisoLiga(d) ? `<ul class="avisos"><li class="alto">${avisoLiga(d)}</li></ul>` : ''}
    ${d.avisos?.length ? `<ul class="avisos">${d.avisos.map(a => `<li class="${a.nivel}">${esc(a.texto)}</li>`).join('')}</ul>` : ''}
    ${d.moeda ? `<div class="serve"><strong>Para que serve:</strong> ${esc(d.moeda)}</div>`
      : d.raridade ? `<div class="serve">${esc(d.raridade)}</div>` : ''}
    ${d.dicas.length ? `<h2>O que este item faz</h2><dl>${d.dicas.map(t => `<dt${t.line === 'Corrupted' ? ' class="corrompido"' : ''}>${esc(t.line)}</dt><dd>${esc(t.tip)}</dd>`).join('')}</dl>` : ''}`;

  acoes.hidden = false;
  const craftavel = ['Normal', 'Magic', 'Rare'].includes(i.rarity) && !/Gem|Currency|Flask|Charm|Waystone|Map/.test(i.itemClass);
  acoes.innerHTML = `<div class="linha">${d.trade ? '<button id="trade">Abrir no trade</button>' : ''}<button class="primario" id="ia">Serve pra minha build?</button></div>
    ${d.somar || craftavel ? `<div class="linha secundaria">${d.somar ? `<button id="somar">Somar ao loot da sessão (${esc(d.somar)})</button>` : ''}${craftavel ? '<button id="craft">Vale craftar?</button>' : ''}</div>` : ''}`;
  document.getElementById('fechar').onclick = () => app.fecharOverlay();
  document.getElementById('ia').onclick = () => app.mandarIa(atual.raw, 'build');
  const somar = document.getElementById('somar');
  if (somar) somar.onclick = () => { app.sessaoSomar(); somar.disabled = true; somar.textContent = 'Somado ao loot da sessão'; };
  const craft = document.getElementById('craft');
  if (craft) craft.onclick = () => app.mandarIa(atual.raw, 'craft');
  const t = document.getElementById('trade');
  if (t) t.onclick = () => app.abrirLink(atual.trade);
  conteudo.scrollTop = 0;
}

app.on('item', renderItem);
addEventListener('keydown', e => e.key === 'Escape' && app.fecharOverlay());
