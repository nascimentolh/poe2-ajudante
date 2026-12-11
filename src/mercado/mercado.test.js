const assert = require('assert');
const { resumoSessao } = require('./mercado');

const inicio = Date.parse('2026-12-11T16:00:00Z');
const em = min => new Date(inicio + min * 60000).toISOString();
const s = { inicio: em(0), itens: [{ nome: 'A', valor: 1, quando: em(10) }, { nome: 'B', valor: 2, quando: em(70) }, { nome: 'C', valor: 1, quando: em(80) }] };
const r = resumoSessao(s, v => String(v), inicio + 120 * 60000);
assert.strictEqual(r.total, '4');
assert.strictEqual(r.porHora, '2');
assert.deepStrictEqual(r.barras.map(b => b.valor), [1, 3, 0]);
assert.strictEqual(r.itens[0].nome, 'C');
