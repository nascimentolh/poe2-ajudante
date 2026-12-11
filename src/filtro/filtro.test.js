// Tiers por preço, gemas brutas por nível e blocos válidos.
const assert = require('assert');
const { gerar } = require('./filtro');

const itens = [
  { name: 'Divine Orb', cat: 'Currency', value: 1 },
  { name: 'Exalted Orb', cat: 'Currency', value: 1 / 1787 },
  { name: 'Perfect Vision Rune', cat: 'Runes', value: 0.07 },
  { name: 'Uncut Skill Gem (Level 20)', cat: 'UncutGems', value: 0.02 },
  { name: 'Kingsguard', base: 'Conjurer Mantle', cat: 'Unique', value: 2 },
];
const f = gerar(itens, { exalted: 1787 }, { rigor: 'estrito', sons: false, liga: 'X' });
assert.deepStrictEqual(f.tiers.S.map(i => i.name), ['Kingsguard', 'Divine Orb']);
assert(f.texto.includes('BaseType == "Divine Orb"') && !f.texto.includes('"Exalted Orb"'));
assert(f.texto.includes('BaseType == "Uncut Skill Gem"\n\tGemLevel >= 20'));
assert(f.texto.includes('Rarity Unique\n\tBaseType == "Conjurer Mantle"'));
assert(!f.texto.includes('PlayAlertSound'));
assert(/^Hide # equipamento branco e azul$/m.test(f.texto));
assert(f.texto.trimEnd().endsWith('Show # resto'));
