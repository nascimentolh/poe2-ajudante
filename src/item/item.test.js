// Ler, explicar e avisar sobre itens copiados do jogo (inglês e português).
const assert = require('assert');
const { parseItem, traduzirPt, explain, avisos, tradeUrl } = require('./item');
const pt = require('../../dados/pt.json');

const rates = { exalted: 1787, chaos: 4.72 };
const unico = `Item Class: Body Armours
Rarity: Unique
Kingsguard
Conjurer Mantle
--------
Energy Shield: 120
--------
+30 to maximum Life
+25% to Fire Resistance
--------
Corrupted`;

const i = parseItem(unico);
assert.deepStrictEqual([i.itemClass, i.rarity, i.name, i.base], ['Body Armours', 'Unique', 'Kingsguard', 'Conjurer Mantle']);
const d = explain(i).map(x => x.tip);
assert(d.some(t => t.startsWith('Vida')) && d.some(t => t.startsWith('Resistência elemental')) && d.some(t => t.startsWith('Corrompido')));
assert(tradeUrl(i, 'Standard').includes(encodeURIComponent('"name":"Kingsguard"')));

const moeda = parseItem('Item Class: Stackable Currency\r\nRarity: Currency\r\nExalted Orb\r\n--------\r\nStack Size: 3/20');
assert.strictEqual(moeda.name, 'Exalted Orb');
assert.strictEqual(parseItem('texto qualquer'), null);

// Avisos de iniciante
const bota = parseItem('Item Class: Boots\nRarity: Magic\nRunning Boots\n--------\n+20 to maximum Life');
assert(avisos(bota, undefined, rates).some(a => a.texto.startsWith('Bota sem velocidade')));
assert(avisos(i, { value: 1.2 }, rates)[0].nivel === 'alto');

// Cliente em português
const textoPt = 'Classe do Item: Peitorais\nRaridade: Raro\nCasca Sombria\nManto de Conjurador\n--------\nNível do Item: 40\n--------\n+30 de vida máxima\n+25% à resistência a dano de fogo\n--------\nCorrompido';
const itPt = parseItem(traduzirPt(textoPt, pt));
assert.deepStrictEqual([itPt.itemClass, itPt.rarity, itPt.base], ['Body Armours', 'Rare', 'Conjurer Mantle']);
assert(itPt.lines.includes('+30 to maximum Life') && itPt.lines.includes('+25% to Fire Resistance') && itPt.lines.includes('Corrupted'));
assert.strictEqual(parseItem(traduzirPt('Classe do Item: Moedas Empilháveis\nRaridade: Moeda\nOrbe Divino', pt)).name, 'Divine Orb');
assert.strictEqual(traduzirPt(unico, pt), unico);
