// Troca de abas da janela principal. Cada painel escuta o evento 'aba' para se desenhar quando aparece.
const abas = [...document.querySelectorAll('[role=tab]')];
function trocarAba(qual) {
  for (const a of abas) {
    const ativo = a.getAttribute('aria-controls') === qual;
    a.setAttribute('aria-selected', ativo);
    document.getElementById(a.getAttribute('aria-controls')).hidden = !ativo;
  }
  document.dispatchEvent(new CustomEvent('aba', { detail: qual }));
}
for (const a of abas) a.onclick = () => trocarAba(a.getAttribute('aria-controls'));
const abaAtiva = () => abas.find(a => a.getAttribute('aria-selected') === 'true').getAttribute('aria-controls');
