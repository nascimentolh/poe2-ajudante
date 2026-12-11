// Ponte mínima entre as janelas e o processo principal (janelas não têm acesso ao Node).
const { contextBridge, ipcRenderer } = require('electron');

const EVENTOS = ['item', 'ia-evt', 'colar-item', 'status-precos', 'aviso', 'sessao-mudou'];
contextBridge.exposeInMainWorld('app', {
  on: (canal, cb) => EVENTOS.includes(canal) && ipcRenderer.on(canal, (_, d) => cb(d)),
  fecharOverlay: () => ipcRenderer.send('fechar-overlay'),
  abrirLink: url => ipcRenderer.send('abrir-link', url),
  mandarIa: (raw, modo) => ipcRenderer.send('mandar-ia', { raw, modo }),
  sessaoSomar: () => ipcRenderer.send('sessao-somar'),
  sessaoNova: () => ipcRenderer.invoke('sessao-nova'),
  campanha: () => ipcRenderer.invoke('campanha'),
  progressoSalvar: p => ipcRenderer.invoke('progresso-salvar', p),
  defesas: v => ipcRenderer.invoke('defesas', v),
  mercado: () => ipcRenderer.invoke('mercado'),
  alertasSalvar: l => ipcRenderer.invoke('alertas-salvar', l),
  estado: () => ipcRenderer.invoke('estado'),
  salvarChave: k => ipcRenderer.invoke('salvar-chave', k),
  abrirConsole: () => ipcRenderer.invoke('abrir-console'),
  enviar: texto => ipcRenderer.invoke('ia-enviar', texto),
  novaConversa: () => ipcRenderer.invoke('ia-nova'),
  filtroPreview: () => ipcRenderer.invoke('filtro-preview'),
  filtroSalvar: cfg => ipcRenderer.invoke('filtro-salvar', cfg),
  abrirPastaFiltro: () => ipcRenderer.invoke('abrir-pasta-filtro'),
  buildExportar: () => ipcRenderer.invoke('build-exportar'),
  abrirPastaBuild: () => ipcRenderer.invoke('abrir-pasta-build'),
});
