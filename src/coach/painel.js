const log = document.getElementById('log');
const composer = document.getElementById('composer');
const ficha = document.getElementById('ficha');
const md = txt => DOMPurify.sanitize(marked.parse(txt || ''));
let precos = {}, enviando = false, aviso = '';

const ESTILOS = [
  ['Magia de longe', 'Gosto de jogar de longe, usando magias.'],
  ['Corpo a corpo resistente', 'Gosto de ir pro corpo a corpo e aguentar porrada.'],
  ['Exército de minions', 'Quero jogar com minions lutando por mim.'],
  ['Arco e velocidade', 'Gosto de arco e de jogar rápido, me movendo muito.'],
  ['Ainda não sei', 'Ainda não sei meu estilo. Me ajuda a escolher com perguntas simples?'],
];

/* ---------- Ficha ---------- */
const ol = a => (a?.length ? `<ol>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p class="vazia">Nada por enquanto.</p>');
function renderFicha(b) {
  if (!b) {
    ficha.innerHTML = `<p class="vazia"><strong>Sua ficha de build</strong>Ela aparece aqui assim que você e a IA decidirem a classe e as primeiras skills, e se atualiza conforme você joga.</p>`;
    return;
  }
  const sub = [b.ascendancy && `Ascendência ${b.ascendancy}`, b.nivel && `nível ${b.nivel}`].filter(Boolean).join(', ');
  ficha.innerHTML = `
    <p class="rotulo">Sua build</p>
    <h1>${esc(b.classe)}</h1>
    ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
    <p class="resumo">${esc(b.resumo)}</p>
    <p class="estilo">Estilo: ${esc(b.estilo)}</p>
    ${b.alertas?.length ? `<ul class="alertas" aria-label="Alertas">${b.alertas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <h2>Skills e suportes</h2>
    ${b.skills.map(s => `<div class="skill"><span class="gema"></span>
      <div><div class="nome-gema">${esc(s.gema)}</div><div class="funcao">${esc(s.funcao)}</div></div>
      ${s.suportes.length ? `<ul class="links">${s.suportes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`).join('')}
    <h2>Próximas passivas</h2>${ol(b.passivas_proximas)}
    <h2>O que procurar em equipamento</h2>${ol(b.equipamento_prioridades)}
    <h2>Próximos passos</h2>${ol(b.proximos_passos)}
    <div class="exportar">
      <button class="primario" id="exportar">Enviar para o jogo</button>
      <p id="exportar-msg">Cria a build no <b>Build Planner</b> do PoE2: as passivas e gemas aparecem marcadas dentro do jogo.</p>
    </div>`;
  document.getElementById('exportar').onclick = async () => {
    const r = await app.buildExportar();
    const m = document.getElementById('exportar-msg');
    m.innerHTML = r.ok
      ? `<span class="ok">Pronto: ${r.pontos} pontos na árvore${r.pontosAsc ? ` e ${r.pontosAsc} na ascendência` : ''}.</span> No jogo, abra a árvore de passivas e escolha <b>PoE2 Ajudante</b> no Build Planner.${r.faltando.length ? `<br><span class="erro">Não encontrei: ${esc(r.faltando.join(', '))}.</span>` : ''} <button class="link" id="ver-build">Mostrar arquivo</button>`
      : `<span class="erro">${esc(r.erro)}</span>`;
    document.getElementById('ver-build')?.addEventListener('click', () => app.abrirPastaBuild());
  };
}

/* ---------- Conversa ---------- */
function rolar() { log.scrollTop = log.scrollHeight; }
function addMsg(quem, texto) {
  log.querySelector('.boas-vindas')?.remove();
  const el = document.createElement('div');
  el.className = 'msg ' + quem;
  if (quem === 'eu') { const d = document.createElement('div'); d.textContent = texto; el.appendChild(d); }
  else el.innerHTML = md(texto);
  log.appendChild(el); rolar();
  return el;
}
function boasVindas() {
  log.innerHTML = `<section class="boas-vindas">
    <h1>Vamos montar a sua build.</h1>
    <p>Nada de copiar build pronta. Conte como você gosta de jogar e a IA monta uma build do seu jeito, ajustando conforme você evolui.</p>
    <div class="estilos">${ESTILOS.map(([r], i) => `<button data-i="${i}">${esc(r)}</button>`).join('')}</div>
    <p class="dica-atalho">No jogo, passe o mouse num item e aperte <kbd>Ctrl</kbd> <kbd>D</kbd> para ver o preço e o que ele faz.</p>
  </section>`;
  log.querySelectorAll('.estilos button').forEach(b => b.onclick = () => enviar(ESTILOS[b.dataset.i][1] + ' Estou começando agora no PoE2.'));
}

async function enviar(texto) {
  if (enviando || !texto.trim()) return;
  if (!temChave) { document.getElementById('k')?.focus(); return; }
  enviando = true; renderComposer();
  addMsg('eu', texto);
  const el = addMsg('ia', '');
  const estado = document.createElement('div');
  estado.className = 'estado'; estado.textContent = 'Pensando…';
  el.appendChild(estado); rolar();

  let acumulado = '', agendado = false, acabou = false;
  const pintar = () => { agendado = false; if (acabou) return; el.innerHTML = md(acumulado); el.appendChild(estado); rolar(); };
  ouvinte = evt => {
    if (evt.tipo === 'texto') { acumulado += evt.delta; estado.textContent = 'Escrevendo…'; }
    if (evt.tipo === 'status') estado.textContent = evt.texto;
    if (!agendado) { agendado = true; requestAnimationFrame(pintar); }
  };

  const r = await app.enviar(texto);
  ouvinte = null; acabou = true; // um quadro já agendado não pode repintar por cima da resposta final
  if (r.erro) {
    el.className = 'msg ia erro'; el.textContent = r.erro;
    if (r.semChave) temChave = false;
  } else {
    el.innerHTML = md(r.texto || acumulado);
  }
  renderFicha(r.build);
  enviando = false; renderComposer(); rolar();
}

/* ---------- Composer / chave ---------- */
let temChave = false, ouvinte = null;
app.on('ia-evt', evt => ouvinte?.(evt));

function barra() {
  const p = precos.error ? `<span class="erro">Preços indisponíveis: ${esc(precos.error)}</span>`
    : precos.league ? `Preços da liga ${esc(precos.league)}, atualizados ${haQuanto(precos.updated)}${avisoLiga(precos) && `. ${avisoLiga(precos)}`}` : 'Carregando preços…';
  return `<div class="barra"><span>${aviso ? `<span class="erro">${esc(aviso)}</span>` : p}</span>
    <span><button id="nova">Nova conversa</button> &nbsp; <button id="trocar">Chave da API</button></span></div>`;
}

function renderComposer() {
  if (!temChave) {
    composer.innerHTML = `<div class="chave">
      <h2>Conecte a IA</h2>
      <p>O montador de build usa a API da Anthropic. Cole sua chave abaixo. Ela fica guardada criptografada só neste computador.</p>
      <form id="fk"><input id="k" type="password" placeholder="sk-ant-..." autocomplete="off" aria-label="Chave da API da Anthropic">
        <button class="primario">Salvar chave</button><button type="button" id="criar">Criar uma chave</button></form>
      <p class="erro" id="ke" hidden></p></div>${barra()}`;
    document.getElementById('fk').onsubmit = async e => {
      e.preventDefault();
      const r = await app.salvarChave(document.getElementById('k').value);
      if (!r.ok) { const ke = document.getElementById('ke'); ke.hidden = false; ke.textContent = r.erro; return; }
      temChave = true; renderComposer();
    };
    document.getElementById('criar').onclick = () => app.abrirConsole();
  } else {
    const rascunho = document.getElementById('t')?.value || '';
    composer.innerHTML = `<form class="caixa" id="f">
        <textarea id="t" rows="1" placeholder="${enviando ? 'Aguarde a resposta…' : 'Ex.: subi pro nível 20 e estou morrendo no Ato 2'}" aria-label="Mensagem para a IA"></textarea>
        <button class="primario" id="b" ${enviando ? 'disabled' : ''}>Enviar</button>
      </form>${barra()}`;
    const t = document.getElementById('t');
    t.value = rascunho;
    const ajusta = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
    t.oninput = ajusta; ajusta();
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); document.getElementById('f').requestSubmit(); } };
    document.getElementById('f').onsubmit = e => { e.preventDefault(); const v = t.value; t.value = ''; enviar(v); };
    if (!enviando) t.focus();
  }
  document.getElementById('nova').onclick = async () => { if (enviando) return; await app.novaConversa(); boasVindas(); };
  document.getElementById('trocar').onclick = () => { temChave = false; renderComposer(); };
}

// Preenche a pergunta no chat (o jogador revisa e envia). Usado pelo overlay e pelas outras abas.
function perguntarCoach(texto, selecionar = 0) {
  trocarAba('coach');
  if (!temChave) return; // o painel da chave já aparece no lugar do chat
  const t = document.getElementById('t');
  t.value = texto;
  t.dispatchEvent(new Event('input')); t.focus(); t.setSelectionRange(0, selecionar);
}
const PERGUNTA_ITEM = {
  build: 'Esse item serve pra minha build?',
  craft: 'Vale a pena craftar neste item? Me diz quais moedas usar, em que ordem, quanto custa mais ou menos e se compensa ou se é melhor vender ou largar.',
};
app.on('colar-item', ({ raw, modo }) => {
  const p = PERGUNTA_ITEM[modo] || PERGUNTA_ITEM.build;
  perguntarCoach(p + '\n\n' + raw, p.length);
});
app.on('status-precos', p => { precos = p; renderComposer(); });
app.on('aviso', a => { aviso = a; renderComposer(); });

app.estado().then(s => {
  temChave = s.temChave; precos = s.precos;
  renderFicha(s.build);
  if (s.historico.length) s.historico.forEach(m => addMsg(m.quem, m.texto)); else boasVindas();
  renderComposer();
});
