const { app, BrowserWindow, globalShortcut, clipboard, screen, ipcMain, shell, safeStorage, Tray, Menu, Notification, nativeImage } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');
const Item = require('./item/item');
const precos = require('./precos/precos');
const Coach = require('./coach/coach');
const arvore = require('./coach/arvore');
const filtro = require('./filtro/filtro');
const PT = require('../dados/pt.json');
const CAMPANHA = require('./campanha/atos.json');
const campanha = require('./campanha/campanha');
const mercado = require('./mercado/mercado');

// Só uma instância (o app pode iniciar com o Windows e ser aberto de novo à mão).
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => mostrar());

// Envia Ctrl+C ao jogo (1 ação por tecla apertada, dentro da política da GGG).
// ponytail: PowerShell persistente + keybd_event. Se ficar lento, troque por uiohook-napi.
const ps = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', '-'], { windowsHide: true });
ps.stdin.write(`Add-Type -Name K -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);'\n`);
const z = '[UIntPtr]::Zero';
const ctrlC = () => ps.stdin.write(`[W.K]::keybd_event(0x11,0,0,${z});[W.K]::keybd_event(0x43,0,0,${z});[W.K]::keybd_event(0x43,0,2,${z});[W.K]::keybd_event(0x11,0,2,${z})\n`);

const OVERLAY_W = 420, OVERLAY_H = 600;
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
let overlay, buildWin, coach, keyFile, buildFile, tray, saindo = false;
let ultimoItem = null; // último item com preço checado no Ctrl+D, para "Somar ao loot"

// Pequenos JSONs na pasta de dados do usuário.
const arq = n => path.join(app.getPath('userData'), n);
const ler = (n, padrao) => { try { return JSON.parse(fs.readFileSync(arq(n), 'utf8')); } catch { return padrao; } };
const gravar = (n, v) => fs.writeFileSync(arq(n), JSON.stringify(v));

function mostrar() { buildWin.show(); if (buildWin.isMinimized()) buildWin.restore(); buildWin.focus(); }

// Contexto do jogo que vai junto de cada mensagem para a IA.
function contextoJogo() {
  const p = ler('progresso.json', { ato: 1, feitos: [] });
  const ato = CAMPANHA.atos.find(a => a.n === p.ato);
  const pend = (ato?.recompensas || []).filter(x => !p.feitos.includes(x.id)).map(x => x.ganho + ' (' + x.onde + ')');
  return 'Jogador no Ato ' + p.ato + ' do PoE2 1.0. Recompensas permanentes pendentes neste ato: ' + (pend.join('; ') || 'nenhuma') + '.';
}

// Chave da API guardada criptografada pelo Windows (safeStorage). Sem chave salva, usa ANTHROPIC_API_KEY.
function lerChave() {
  try { return safeStorage.decryptString(fs.readFileSync(keyFile)); } catch { return process.env.ANTHROPIC_API_KEY || ''; }
}

function statusPrecos() {
  const s = precos.state;
  return { league: s.league, ligaAtual: s.ligaAtual, updated: s.updated?.toISOString(), error: s.error, itens: s.byName.size, rates: s.rates };
}

/* ---------- Loot filter ---------- */
const filtroCaminho = () => path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2', 'PoE2 Ajudante.filter');
const cfgFile = () => path.join(app.getPath('userData'), 'filtro.json');
const lerCfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch { return { rigor: 'campanha', sons: true, auto: true, salvo: false }; } };
const itensPreco = () => [...precos.state.byName.values()];

function salvarFiltro(cfg) {
  const { texto } = filtro.gerar(itensPreco(), precos.state.rates, { ...cfg, liga: precos.state.league });
  fs.mkdirSync(path.dirname(filtroCaminho()), { recursive: true });
  fs.writeFileSync(filtroCaminho(), texto);
  fs.writeFileSync(cfgFile(), JSON.stringify({ ...cfg, salvo: true, quando: new Date().toISOString() }));
}

/* ---------- Alertas de preço ---------- */
function checarAlertas() {
  const alertas = ler('alertas.json', []);
  const ex = v => v * (precos.state.rates.exalted || 0);
  for (const a of alertas) {
    const p = precos.lookup(a.nome);
    if (!p) continue;
    const bateu = a.op === 'acima' ? ex(p.value) >= a.valorEx : ex(p.value) <= a.valorEx;
    if (bateu && !a.disparado) {
      new Notification({ title: 'Alerta de preço: ' + a.nome, body: 'Agora vale ' + precos.fmtPrice(p.value, precos.state.rates) + ' (' + a.op + ' de ' + a.valorEx + ' ex).' }).show();
      a.disparado = new Date().toISOString();
    }
    if (!bateu) delete a.disparado; // rearma quando volta
  }
  gravar('alertas.json', alertas);
}

async function atualizarPrecos() {
  await precos.refresh();
  if (!precos.state.error) checarAlertas();
  const cfg = lerCfg();
  if (cfg.salvo && cfg.auto && !precos.state.error) { try { salvarFiltro(cfg); } catch {} }
  buildWin?.webContents.send('status-precos', statusPrecos());
}

function abrirJanelas() {
  overlay = new BrowserWindow({
    width: OVERLAY_W, height: OVERLAY_H, show: false, frame: false, transparent: true, skipTaskbar: true,
    resizable: false, webPreferences,
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.loadFile(path.join(__dirname, 'item', 'overlay.html'));
  overlay.on('blur', () => overlay.hide());

  buildWin = new BrowserWindow({
    show: !process.argv.includes('--oculto'),
    width: 1180, height: 820, minWidth: 760, minHeight: 560, backgroundColor: '#1d1619',
    title: 'PoE2 Ajudante', autoHideMenuBar: true, webPreferences,
  });
  buildWin.setMenu(null);
  buildWin.loadFile(path.join(__dirname, 'janela.html'));
  // Fechar a janela só esconde: o app fica na bandeja com o Ctrl+D ativo.
  buildWin.on('close', e => {
    if (saindo) return;
    e.preventDefault();
    buildWin.hide();
    if (!ler('ui.json', {}).avisouBandeja) {
      new Notification({ title: 'PoE2 Ajudante continua aberto', body: 'Ele fica no ícone perto do relógio. Ctrl+D segue funcionando no jogo.' }).show();
      gravar('ui.json', { ...ler('ui.json', {}), avisouBandeja: true });
    }
  });
}

function criarBandeja() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'comum', 'icone.png')).resize({ width: 16, height: 16 }));
  tray.setToolTip('PoE2 Ajudante');
  tray.on('click', mostrar);
  const menu = () => Menu.buildFromTemplate([
    { label: 'Abrir PoE2 Ajudante', click: mostrar },
    { label: 'Iniciar com o Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin,
      click: i => { app.setLoginItemSettings({ openAtLogin: i.checked, args: ['--oculto'] }); tray.setContextMenu(menu()); } },
    { type: 'separator' },
    { label: 'Sair', click: () => { saindo = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu());
}

async function checarItem() {
  ultimoItem = null;
  clipboard.writeText('');
  ctrlC();
  let texto = '';
  for (let i = 0; i < 20 && !texto; i++) {
    await new Promise(r => setTimeout(r, 25));
    texto = clipboard.readText();
  }
  const item = Item.parseItem(Item.traduzirPt(texto, PT));
  const s = precos.state;
  const dados = { item, raw: texto, ...statusPrecos() };
  if (item) {
    const p = precos.lookup(item.name) || precos.lookup(item.base);
    const pilha = Number(item.lines.find(l => l.startsWith('Stack Size: '))?.match(/\d+/)?.[0]) || 1;
    ultimoItem = p && { nome: item.name, valor: p.value * pilha };
    dados.somar = ultimoItem && precos.fmtPrice(ultimoItem.valor, s.rates);
    dados.preco = p && { texto: precos.fmtPrice(p.value, s.rates), icon: p.icon, change: p.change, listings: p.listings, spark: p.spark };
    dados.raridade = Item.RARIDADE[item.rarity] || (item.itemClass.includes('Gem') ? Item.RARIDADE.Gem : '');
    dados.moeda = Item.MOEDAS[item.name];
    dados.dicas = Item.explain(item);
    dados.avisos = Item.avisos(item, p, s.rates);
    if (s.ligaAtual) dados.trade = Item.tradeUrl(item, s.ligaAtual);
  }
  const { x, y } = screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint({ x, y }).workArea;
  overlay.setPosition(
    Math.round(Math.min(x + 24, wa.x + wa.width - OVERLAY_W)),
    Math.round(Math.max(wa.y, Math.min(y - 120, wa.y + wa.height - OVERLAY_H))),
  );
  overlay.webContents.send('item', dados);
  overlay.show();
}

app.whenReady().then(() => {
  keyFile = path.join(app.getPath('userData'), 'chave.bin');
  buildFile = path.join(app.getPath('userData'), 'build.json');
  coach = Coach.criar(buildFile, lerChave(), contextoJogo);
  abrirJanelas();
  criarBandeja();
  globalShortcut.register('CommandOrControl+Shift+D', mostrar);
  atualizarPrecos();
  setInterval(atualizarPrecos, 60 * 60 * 1000);
  if (!globalShortcut.register('CommandOrControl+D', checarItem))
    buildWin.webContents.once('did-finish-load', () => buildWin.webContents.send('aviso', 'O atalho Ctrl+D já está em uso por outro programa (ex.: outro price checker). Feche-o e reabra o app.'));
});

ipcMain.on('fechar-overlay', () => overlay.hide());
ipcMain.on('abrir-link', (_, url) => { if (/^https:\/\/(www\.)?pathofexile\.com\//.test(url)) shell.openExternal(url); });
ipcMain.on('mandar-ia', (_, d) => {
  overlay.hide();
  mostrar();
  buildWin.webContents.send('colar-item', d);
});

/* ---------- Campanha ---------- */
ipcMain.handle('campanha', () => ({ dados: CAMPANHA, progresso: ler('progresso.json', { ato: 1, feitos: [] }) }));
ipcMain.handle('defesas', (_, v) => campanha.avaliarDefesas({ ...v, ato: ler('progresso.json', { ato: 1 }).ato }));
ipcMain.handle('progresso-salvar', (_, p) => gravar('progresso.json', { ato: Number(p.ato) || 1, feitos: (p.feitos || []).map(String) }));

/* ---------- Mercado: alertas e loot da sessão ---------- */
ipcMain.handle('mercado', () => {
  const fmt = v => precos.fmtPrice(v, precos.state.rates);
  const atual = n => { const p = precos.lookup(n); return p && { texto: fmt(p.value), icon: p.icon }; };
  const sessao = mercado.resumoSessao(ler('sessao.json', mercado.novaSessao()), fmt);
  sessao.itens.forEach(i => { i.icon = atual(i.nome)?.icon; });
  return {
    sessao,
    alertas: ler('alertas.json', []).map(a => ({ ...a, atual: atual(a.nome) })),
    nomes: [...new Set([...precos.state.byName.values()].map(i => i.name))].sort(),
    precos: statusPrecos(),
  };
});
ipcMain.handle('alertas-salvar', (_, lista) => {
  gravar('alertas.json', (lista || []).map(a => ({ nome: String(a.nome), op: a.op === 'abaixo' ? 'abaixo' : 'acima', valorEx: Number(a.valorEx) || 0, ...(a.disparado && { disparado: String(a.disparado) }) })));
  if (precos.state.league) checarAlertas(); // avisa na hora se o alerta novo já bateu
});
ipcMain.on('sessao-somar', () => {
  if (!ultimoItem) return;
  const s = ler('sessao.json', mercado.novaSessao());
  s.itens.push({ ...ultimoItem, quando: new Date().toISOString() });
  ultimoItem = null; // um clique, uma soma
  gravar('sessao.json', s);
  buildWin.webContents.send('sessao-mudou');
});
ipcMain.handle('sessao-nova', () => gravar('sessao.json', mercado.novaSessao()));
ipcMain.handle('estado', () => ({ build: coach.build, historico: coach.historico(), temChave: !!lerChave(), precos: statusPrecos() }));
ipcMain.handle('salvar-chave', (_, k) => {
  k = String(k || '').trim();
  if (!k.startsWith('sk-ant-')) return { ok: false, erro: 'Essa não parece uma chave da Anthropic. Ela começa com "sk-ant-".' };
  fs.writeFileSync(keyFile, safeStorage.encryptString(k));
  coach = Coach.criar(buildFile, k, contextoJogo);
  return { ok: true };
});
ipcMain.handle('ia-nova', () => coach.novaConversa());
ipcMain.handle('ia-enviar', async (e, texto) => {
  try {
    return await coach.enviar(texto, evt => e.sender.send('ia-evt', evt));
  } catch (err) {
    const msg = err instanceof Anthropic.AuthenticationError ? 'A chave da API foi recusada. Confira a chave em Configurações.'
      : err instanceof Anthropic.RateLimitError ? 'Muitas mensagens em pouco tempo. Espere um minuto e envie de novo.'
      : err instanceof Anthropic.APIConnectionError ? 'Sem conexão com a Anthropic. Verifique a internet e envie de novo.'
      : `Não deu para falar com a IA: ${err.message}`;
    return { erro: msg, semChave: err instanceof Anthropic.AuthenticationError || !lerChave(), build: coach.build };
  }
});
ipcMain.handle('filtro-preview', () => {
  const { tiers } = filtro.gerar(itensPreco(), precos.state.rates, {});
  const fmt = i => ({ nome: i.cat === 'Unique' ? `${i.name} (${i.base})` : i.name, icon: i.icon, preco: precos.fmtPrice(i.value, precos.state.rates) });
  return {
    tiers: Object.fromEntries(Object.entries(tiers).map(([k, v]) => [k, { total: v.length, itens: v.slice(0, 10).map(fmt) }])),
    rigor: filtro.RIGOR, cfg: lerCfg(), caminho: filtroCaminho(), precos: statusPrecos(),
  };
});
ipcMain.handle('filtro-salvar', (_, cfg) => {
  if (!precos.state.league) return { ok: false, erro: 'Os preços ainda estão carregando. Tente de novo em alguns segundos.' };
  try { salvarFiltro({ rigor: cfg.rigor, sons: !!cfg.sons, auto: !!cfg.auto }); return { ok: true, caminho: filtroCaminho() }; }
  catch (e) { return { ok: false, erro: `Não consegui salvar o filtro: ${e.message}` }; }
});
// Build Planner do PoE2: o jogo vigia esta pasta e carrega os .build sozinho.
ipcMain.handle('build-exportar', () => {
  const b = coach.build;
  if (!b) return { ok: false, erro: 'Ainda não há build. Converse com a IA primeiro.' };
  try {
    const r = arvore.exportar(b);
    const dir = path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2', 'BuildPlanner');
    fs.mkdirSync(dir, { recursive: true });
    const arquivo = path.join(dir, 'PoE2 Ajudante.build');
    fs.writeFileSync(arquivo, JSON.stringify(r.json, null, 4));
    return { ok: true, arquivo, pontos: r.pontos, pontosAsc: r.pontosAsc, faltando: [...r.faltando, ...r.semGema] };
  } catch (e) { return { ok: false, erro: `Não consegui gerar o arquivo: ${e.message}` }; }
});
ipcMain.handle('abrir-pasta-build', () => shell.showItemInFolder(path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2', 'BuildPlanner', 'PoE2 Ajudante.build')));
ipcMain.handle('abrir-pasta-filtro', () => shell.showItemInFolder(filtroCaminho()));
ipcMain.handle('abrir-console', () => shell.openExternal('https://platform.claude.com/settings/keys'));

app.on('before-quit', () => { saindo = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); ps.kill(); });
