// Aba "Mercado": loot da sessão (somado pelo Ctrl+D) e alertas de preço.
const painelMercado = document.getElementById('mercado');
let mercado;

const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

async function renderMercado(msgAlerta = '') {
  mercado = await app.mercado();
  const { sessao: s, alertas, nomes, precos } = mercado;
  const max = Math.max(...s.barras.map(b => b.valor), 0) || 1;

  painelMercado.innerHTML = `
    <h1>Mercado</h1>
    <p class="lead">Quanto você está fazendo nesta sessão e os itens que você está de olho.</p>
    ${avisoLiga(precos) && `<p class="aviso-liga">${avisoLiga(precos)}</p>`}

    <h2>Loot da sessão</h2>
    ${s.qtd ? `
      <div class="sessao">
        <div>
          <p class="total">${esc(s.total)}</p>
          <p class="ritmo">${s.qtd} ${s.qtd === 1 ? 'item somado' : 'itens somados'} desde ${hora(s.inicio)}, cerca de <b>${esc(s.porHora)} por hora</b>.</p>
        </div>
        <div class="barras" role="img" aria-label="Valor somado em cada hora de jogo">
          ${s.barras.map(b => `<div class="barra" title="${b.h}ª hora: ${esc(b.texto)}">
            <span class="v">${b.valor ? esc(b.texto) : ''}</span>
            <span class="coluna" style="height: ${Math.max(2, Math.round((b.valor / max) * 84))}px"></span>
            <span class="h">${b.h}ª h</span></div>`).join('')}
        </div>
      </div>
      <ul class="recentes">${s.itens.map(i => `<li>${i.icon ? `<img src="${esc(i.icon)}" alt="">` : '<span></span>'}<span>${esc(i.nome)}</span><span class="quando">${hora(i.quando)}</span><span class="p">${esc(i.texto)}</span></li>`).join('')}</ul>
      <button id="m-nova">Começar sessão nova</button>`
    : `<p class="vazio">Nada somado ainda. No jogo, aperte <kbd>Ctrl</kbd> <kbd>D</kbd> num item com preço e clique em <b>Somar ao loot</b>.</p>`}

    <h2>Alertas de preço</h2>
    <p class="explica">O Windows avisa quando o preço passar do valor que você escolher. Os preços atualizam uma vez por hora.</p>
    <form class="novo-alerta" id="f-alerta">
      <label class="nome">Item<input name="nome" list="m-nomes" placeholder="Ex.: Divine Orb" autocomplete="off" required></label>
      <label>Avisar quando<select name="op"><option value="acima">subir acima de</option><option value="abaixo">cair abaixo de</option></select></label>
      <label>Valor em exalted<input name="valorEx" type="number" min="0" step="any" required></label>
      <button class="primario">Criar alerta</button>
      <datalist id="m-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    </form>
    <p class="msg-alerta" aria-live="polite">${msgAlerta}</p>
    ${alertas.length ? `<ul class="alertas-preco">${alertas.map((a, i) => `<li class="${a.disparado ? 'bateu' : ''}">
      ${a.atual?.icon ? `<img src="${esc(a.atual.icon)}" alt="">` : '<span></span>'}
      <div><b>${esc(a.nome)}</b><span>Avisa se ${a.op === 'acima' ? 'subir acima' : 'cair abaixo'} de ${a.valorEx} ex. ${a.disparado ? 'Já bateu.' : ''}</span></div>
      <span class="p">${a.atual ? esc(a.atual.texto) : 'sem preço'}</span>
      <button data-remover="${i}" aria-label="Remover alerta de ${esc(a.nome)}">Remover</button>
    </li>`).join('')}</ul>` : ''}
    ${precos.league ? '' : '<p class="explica">Carregando os preços…</p>'}`;

  document.getElementById('m-nova')?.addEventListener('click', async () => { await app.sessaoNova(); renderMercado(); });
  document.getElementById('f-alerta').onsubmit = async e => {
    e.preventDefault();
    const a = Object.fromEntries(new FormData(e.target));
    if (!nomes.includes(a.nome)) return renderMercado('<span class="erro">Esse item não está nos preços da liga. Escolha um nome da lista.</span>');
    await app.alertasSalvar([...alertas, a]);
    renderMercado(`<span class="ok">Alerta criado para ${esc(a.nome)}.</span>`);
  };
  painelMercado.querySelectorAll('[data-remover]').forEach(b => b.onclick = async () => {
    await app.alertasSalvar(alertas.filter((_, i) => i !== Number(b.dataset.remover)));
    renderMercado();
  });
}

document.addEventListener('aba', e => e.detail === 'mercado' && renderMercado());
app.on('sessao-mudou', () => abaAtiva() === 'mercado' && renderMercado());
app.on('status-precos', () => abaAtiva() === 'mercado' && renderMercado());
