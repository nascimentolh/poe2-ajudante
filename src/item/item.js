// O item que o jogador copiou com Ctrl+D: ler o texto (inglês ou português), explicar os mods e avisar o que importa.

const RARIDADE = {
  Normal: 'Branco: base sem mods. Só vale se a base for boa para craft.',
  Magic: 'Azul: até 2 mods. Normalmente vale pouco.',
  Rare: 'Amarelo: até 6 mods. O valor depende dos mods, então confira no site de trade.',
  Unique: 'Laranja (único): mods fixos. O preço do poe.ninja costuma ser confiável.',
  Currency: 'Moeda: usada para craftar e como dinheiro nas trocas.',
  Gem: 'Gema: skill ou suporte. Coloque na barra de skills.',
};

const MOEDAS = {
  'Orb of Transmutation': 'Transforma item branco em azul (1 mod).',
  'Orb of Augmentation': 'Adiciona 1 mod a um item azul.',
  'Regal Orb': 'Transforma azul em amarelo (+1 mod).',
  'Orb of Alchemy': 'Transforma branco direto em amarelo (4 mods).',
  'Exalted Orb': 'Adiciona 1 mod a um item amarelo. É a moeda de troca mais usada.',
  'Chaos Orb': 'Troca 1 mod aleatório de um item amarelo.',
  'Divine Orb': 'Re-rola os valores dos mods. É a moeda "cara", a referência de preço.',
  'Vaal Orb': 'Corrompe o item: resultado imprevisível e o item não pode mais ser modificado.',
  'Orb of Annulment': 'Remove 1 mod aleatório.',
  'Orb of Chance': 'Chance de transformar item branco em único.',
  "Artificer's Orb": 'Adiciona um socket para runa/soul core.',
  "Gemcutter's Prism": 'Qualidade em gemas.',
  "Jeweller's Orb": 'Mais sockets de suporte em gemas.',
  "Blacksmith's Whetstone": 'Qualidade em armas.',
  "Armourer's Scrap": 'Qualidade em armaduras.',
};

// Ordem importa: a primeira regra que bater explica a linha.
const DICAS = [
  [/Corrupted/, 'Corrompido: não pode mais ser modificado com orbs.'],
  [/all Elemental Resistances/, 'Resistência a todos os elementos. Ótimo.'],
  [/(Fire|Cold|Lightning) Resistance/, 'Resistência elemental. Mantenha em 75% (o cap), porque os atos reduzem sua resistência.'],
  [/Chaos Resistance/, 'Resistência a caos. Menos urgente no começo, importa no endgame.'],
  [/maximum Life/, 'Vida máxima. Sempre bom, é sobrevivência.'],
  [/Energy Shield/, 'Escudo de Energia: absorve dano antes da vida. Ideal para casters.'],
  [/maximum Mana/, 'Mana máxima: usar mais skills sem secar.'],
  [/Mana Regeneration|Mana on Kill/, 'Recupera mana.'],
  [/Life Regeneration|Life on Kill|Leech/, 'Recupera vida.'],
  [/Movement Speed/, 'Velocidade de movimento. Em botas é prioridade.'],
  [/Level of all .*Skills|to Level of/, '+Nível de skills. Muito forte se bater com sua build.'],
  [/Spell Damage/, 'Dano de magia. Só ajuda casters.'],
  [/Attack Speed/, 'Velocidade de ataque. Só para builds de ataque.'],
  [/Cast Speed/, 'Velocidade de conjuração. Só para casters.'],
  [/Critical/, 'Crítico: chance ou dano de acerto crítico.'],
  [/Physical Damage/, 'Dano físico. Bom para ataques físicos.'],
  [/(Fire|Cold|Lightning|Chaos) Damage/, 'Dano elemental/caos. Bom se sua skill usa esse tipo.'],
  [/Accuracy/, 'Precisão: chance de acertar ataques.'],
  [/Armour/, 'Armadura: reduz dano físico de golpes.'],
  [/Evasion/, 'Evasão: chance de esquivar de ataques.'],
  [/Block/, 'Chance de bloquear.'],
  [/Spirit/, 'Espírito: recurso para manter auras, buffs e minions.'],
  [/to (Strength|Dexterity|Intelligence)|to all Attributes/, 'Atributo: requisito de gema/equipamento. Str = armadura, Dex = evasão, Int = escudo.'],
  [/Rarity of Items/, 'Raridade de itens: mais loot bom. Ajuda no farm, não na sobrevivência.'],
  [/Stun/, 'Atordoamento.'],
  [/Freeze|Chill|Ignite|Shock|Poison|Bleed/, 'Ailment (congelar, queimar, etc.).'],
  [/Flask|Charm/, 'Afeta frascos ou charms.'],
];

// Cliente em português: traduz o texto copiado para o formato em inglês antes do parse.
// pt = data/pt.json ({classes, nomes, mods}); texto em inglês passa direto.
const PT_ROTULOS = [['Classe do Item: ', 'Item Class: '], ['Raridade: ', 'Rarity: '], ['Tamanho da Pilha: ', 'Stack Size: '],
  ['Qualidade: ', 'Quality: '], ['Nível do Item: ', 'Item Level: '], ['Requer: ', 'Requires: '], ['Nível: ', 'Level: '],
  ['Encaixes: ', 'Sockets: '], ['Nível da Pedra-guia: ', 'Waystone Tier: ']];
const PT_RARIDADE = { Normal: 'Normal', 'Mágico': 'Magic', Raro: 'Rare', 'Único': 'Unique', Moeda: 'Currency', Gema: 'Gem' };
const PT_LINHAS = { Corrompido: 'Corrupted', Espelhado: 'Mirrored', 'Corrompido Duas Vezes': 'Twice Corrupted' };

function traduzirPt(texto, pt) {
  if (!texto || !pt || !/^Classe do Item: /m.test(texto)) return texto;
  return texto.replace(/\r/g, '').split('\n').map(l => {
    for (const [de, para] of PT_ROTULOS) {
      if (!l.startsWith(de)) continue;
      const v = l.slice(de.length);
      return para + (de === 'Classe do Item: ' ? pt.classes[v] || v : de === 'Raridade: ' ? PT_RARIDADE[v] || v : v);
    }
    if (PT_LINHAS[l]) return PT_LINHAS[l];
    if (/^Sem Identificação/.test(l)) return 'Unidentified';
    if (pt.nomes[l]) return pt.nomes[l];
    const sup = l.match(/^(.*) Superior$/);
    if (sup && pt.nomes[sup[1]]) return pt.nomes[sup[1]];
    // Mod: troca números por # e procura o modelo; depois devolve os números na ordem.
    const nums = [];
    const modelo = l.replace(/[+-]?\d+(?:[.,]\d+)?/g, m => (nums.push(m), '#'));
    const ref = nums.length && pt.mods[modelo];
    if (ref) { let i = 0; return ref.replace(/#/g, () => nums[i++] ?? '#'); }
    return l;
  }).join('\n');
}

function parseItem(text) {
  if (!text || !/^Item Class: /m.test(text)) return null;
  const blocos = text.replace(/\r/g, '').split(/\n-{8}\n/).map(b => b.split('\n').filter(Boolean));
  const head = blocos[0];
  const get = k => (head.find(l => l.startsWith(k + ': ')) || '').slice(k.length + 2);
  const rarity = get('Rarity');
  const nomes = head.filter(l => !l.includes(': '));
  return {
    itemClass: get('Item Class'),
    rarity,
    name: nomes[0] || '',
    base: nomes[1] || (rarity === 'Normal' ? nomes[0] : ''),
    lines: blocos.slice(1).flat(),
  };
}

function explain(item) {
  const dicas = [];
  for (const line of item.lines) {
    const hit = DICAS.find(([re]) => re.test(line));
    if (hit) dicas.push({ line, tip: hit[1] });
  }
  return dicas;
}

// Avisos de iniciante sobre o item. nivel: 'alto' (dinheiro), 'bom' (use), 'info'.
// p = entrada de preço do poe.ninja (ou undefined); rates = core.rates.
function avisos(item, p, rates = {}) {
  const a = [];
  const txt = item.lines.join('\n');
  const ex = p ? p.value * (rates.exalted || 0) : 0;
  if (p && p.value >= 1) a.push({ nivel: 'alto', texto: 'Muito valioso. Não venda para o NPC: troque na Currency Exchange ou anuncie no trade.' });
  else if (ex >= 10) a.push({ nivel: 'alto', texto: 'Vale alguma coisa. Guarde no baú em vez de vender para o NPC.' });
  if (/^Unidentified$/m.test(txt)) a.push({ nivel: 'info', texto: 'Não identificado. Use um Scroll of Wisdom para ver os mods antes de decidir.' });
  if (/^Uncut .+ Gem$/.test(item.base || item.name)) a.push({ nivel: 'bom', texto: 'Gema bruta: nunca jogue fora. Ela vira uma skill nova ou um suporte à sua escolha.' });
  if (item.itemClass === 'Boots' && item.rarity !== 'Normal' && !/Movement Speed/.test(txt))
    a.push({ nivel: 'info', texto: 'Bota sem velocidade de movimento. Assim que achar uma com, troque: faz muita diferença.' });
  if (item.itemClass === 'Boots' && /Movement Speed/.test(txt)) a.push({ nivel: 'bom', texto: 'Bota com velocidade de movimento. Ótima para usar enquanto sobe de nível.' });
  const defesa = item.lines.filter(l => /maximum Life|Resistance/.test(l)).length;
  if (item.rarity === 'Rare' && defesa >= 3) a.push({ nivel: 'bom', texto: `Tem ${defesa} mods de vida/resistência. Bom candidato para você usar.` });
  if (item.rarity === 'Unique' && !p) a.push({ nivel: 'info', texto: 'Único sem preço de mercado. Pode ser ótimo para subir de nível: vale testar.' });
  if (item.itemClass === 'Waystones') a.push({ nivel: 'info', texto: 'Waystone abre mapas no endgame (Atlas). Guarde, principalmente as de tier alto.' });
  if (/Flask/.test(item.itemClass) && /^Quality: /m.test(txt)) a.push({ nivel: 'info', texto: 'Frasco com qualidade: se não for usar, desmonte na bancada para ganhar moeda de qualidade.' });
  return a;
}

// ponytail: link com ?q= montado na mão. Se o trade2 ignorar o q, o usuário refaz o filtro lá.
function tradeUrl(item, league) {
  const query = { status: { option: 'online' } };
  if (item.rarity === 'Unique') Object.assign(query, { name: item.name, type: item.base });
  else if (item.base) query.type = item.base;
  else query.term = item.name;
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify({ query }))}`;
}

module.exports = { parseItem, traduzirPt, explain, avisos, tradeUrl, RARIDADE, MOEDAS };
