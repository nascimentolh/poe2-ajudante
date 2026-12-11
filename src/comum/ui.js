// Utilitários das janelas (sem Node).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const COR_RARIDADE = { Normal: '--r-normal', Magic: '--r-magic', Rare: '--r-rare', Unique: '--r-unique', Currency: '--r-currency', Gem: '--r-gem' };
const NOME_RARIDADE = { Normal: 'Normal', Magic: 'Mágico', Rare: 'Raro', Unique: 'Único', Currency: 'Moeda', Gem: 'Gema' };

// Linha de tendência a partir das variações % do poe.ninja.
function sparkline(dados, sobe) {
  const pts = (dados || []).filter(n => typeof n === 'number');
  if (pts.length < 2) return '';
  const min = Math.min(...pts), max = Math.max(...pts), amp = max - min || 1;
  const xy = pts.map((v, i) => `${(i / (pts.length - 1)) * 96},${22 - ((v - min) / amp) * 20 - 1}`).join(' ');
  return `<svg viewBox="0 0 96 22" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" class="${sobe ? 'sobe' : 'desce'}"/></svg>`;
}

// Liga recém-lançada ainda sem preços: avisa que os valores mostrados são de outra liga.
const avisoLiga = p => p.league && p.ligaAtual && p.league !== p.ligaAtual
  ? `Ainda sem preços da ${esc(p.ligaAtual)}, mostrando os da ${esc(p.league)}.` : '';

function haQuanto(iso) {
  if (!iso) return '';
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  return min < 1 ? 'agora há pouco' : min < 60 ? `há ${min} min` : `há ${Math.round(min / 60)} h`;
}
