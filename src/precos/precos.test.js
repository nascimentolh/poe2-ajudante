const assert = require('assert');
const { fmtPrice, refresh, state } = require('./precos');

const rates = { exalted: 1787, chaos: 4.72 };
assert.strictEqual(fmtPrice(2.5, rates), '2,5 div (≈ 4.468 ex)');
assert.strictEqual(fmtPrice(1 / 1787, rates), '1 ex');
assert.strictEqual(fmtPrice(12548, rates), '12.548 div');

// Liga nova ainda sem preços: usa os da próxima, mas sem esquecer qual é a atual. Depois volta sozinho.
(async () => {
  let novaTemPreco = false;
  const original = globalThis.fetch;
  globalThis.fetch = async url => {
    const u = new URL(url);
    if (u.pathname.endsWith('/leagues')) return Response.json([{ id: 'Nova' }, { id: 'Antiga' }]);
    const vazia = u.searchParams.get('league') === 'Nova' && !novaTemPreco;
    return Response.json({ core: { rates }, items: [{ id: 'divine', name: 'Divine Orb' }], lines: vazia ? [] : u.pathname.includes('/stash/') ? [] : [{ id: 'divine', primaryValue: 1 }] });
  };
  try {
    await refresh();
    assert.deepStrictEqual([state.error, state.ligaAtual, state.league], [null, 'Nova', 'Antiga']);
    novaTemPreco = true;
    await refresh();
    assert.deepStrictEqual([state.error, state.ligaAtual, state.league], [null, 'Nova', 'Nova']);
  } finally { globalThis.fetch = original; }
})();
