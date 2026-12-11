// Preços do poe.ninja (PoE2). Os dados deles atualizam ~1x/hora, então buscamos 1x/hora.
// Para distribuir o app, o poe.ninja pede um servidor próprio no meio: suba servidor/servidor.js e coloque a URL em SERVIDOR.

const SERVIDOR = process.env.POE2_SERVIDOR || ''; // ex.: 'https://precos.seudominio.com'
const BASE = (SERVIDOR || 'https://poe.ninja') + '/poe2/api/economy';
const UA = 'poe2-ajudante/0.1 (uso pessoal; sem contato)';
const CX_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores',
  'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks'];
const UNIQUE_TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms',
  'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];

// ligaAtual: a liga do jogo agora. league: a liga de onde vieram os preços (outra, se a atual ainda não tem).
const state = { ligaAtual: null, league: null, rates: {}, byName: new Map(), updated: null, error: null };

async function get(path) {
  const r = await fetch(BASE + path, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`poe.ninja ${r.status} em ${path}`);
  return r.json();
}

const q = (league, type) => `?league=${encodeURIComponent(league)}&type=${type}`;

async function refresh() {
  try {
    // Usa a primeira liga (a atual) que já tenha preços. Liga recém-lançada pode vir vazia.
    const leagues = process.env.POE2_LEAGUE ? [{ id: process.env.POE2_LEAGUE }] : await get('/leagues');
    state.ligaAtual = leagues[0]?.id || null;
    let league, cur;
    for (const { id } of leagues) {
      cur = await get('/exchange/current/overview' + q(id, 'Currency'));
      if (cur.lines.length) { league = id; break; }
    }
    if (!league) throw new Error('nenhuma liga com preços no poe.ninja');

    const byName = new Map();
    for (const type of CX_TYPES) {
      const j = type === 'Currency' ? cur : await get('/exchange/current/overview' + q(league, type));
      const meta = new Map(j.items.map(i => [i.id, i]));
      for (const l of j.lines) {
        const m = meta.get(l.id);
        if (m) byName.set(m.name.toLowerCase(), { name: m.name, cat: type, value: l.primaryValue, vol: l.volumePrimaryValue, icon: m.image, change: l.sparkline?.totalChange, spark: l.sparkline?.data });
      }
    }
    for (const type of UNIQUE_TYPES) {
      const j = await get('/stash/current/item/overview' + q(league, type));
      for (const l of j.lines || []) {
        const k = l.name.toLowerCase();
        // Variantes do mesmo único: fica a mais barata (estimativa conservadora).
        if (!byName.has(k) || byName.get(k).value > l.primaryValue)
          byName.set(k, { name: l.name, base: l.baseType, cat: 'Unique', value: l.primaryValue, icon: l.icon, change: l.sparkLine?.totalChange, spark: l.sparkLine?.data, listings: l.listingCount });
      }
    }
    Object.assign(state, { league, rates: cur.core.rates, byName, updated: new Date(), error: null });
  } catch (e) {
    state.error = e.message;
  }
}

const lookup = name => state.byName.get((name || '').toLowerCase());

// value em divines; rates = core.rates do poe.ninja (ex: {exalted: 1787, chaos: 4.72})
function fmtPrice(value, rates) {
  const r = n => n.toLocaleString('pt-BR', { maximumFractionDigits: n >= 10 ? 0 : 2 });
  const ex = rates.exalted ? value * rates.exalted : null;
  if (value >= 1) return `${r(value)} div` + (ex && value < 10 ? ` (≈ ${r(ex)} ex)` : '');
  if (ex != null) return `${r(ex)} ex`;
  return `${r(value)} div`;
}

module.exports = { fmtPrice, state, refresh, lookup };
