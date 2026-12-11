// Gera um loot filter (.filter) do PoE2 para iniciante, com tiers montados a partir dos preços do poe.ninja.
// Ordem dos blocos importa: o primeiro Show/Hide que bater decide o visual do item.

const EQUIP = ['Body Armours', 'Boots', 'Gloves', 'Helmets', 'Bucklers', 'Crest Shields', 'Foci', 'Targes', 'Tower Shields',
  'Bows', 'Crossbows', 'Daggers', 'One Hand Maces', 'One Hand Swords', 'Quarterstaves', 'Spears', 'Talismans', 'Traps',
  'Two Hand Maces', 'Two Hand Swords', 'Sceptres', 'Staves', 'Wands', 'Quivers', 'Rings', 'Amulets', 'Belts'];
const SEMPRE = ['Stackable Currency', 'Augment', 'Omen', 'Waystones', 'Jewels', 'Tablet', 'Map Fragments', 'Pinnacle Keys',
  'Vault Keys', 'Expedition Logbook', 'Skill Gems', 'Support Gems', 'Quest Items', 'Instance Local Items'];

// Visual por tier. Cores na paleta do app; S chama atenção de longe.
const ESTILO = {
  S: { fonte: 45, texto: '255 255 255', borda: '255 80 60', fundo: '170 25 25', som: '6 300', efeito: 'Red', icone: '0 Red Star' },
  A: { fonte: 42, texto: '30 18 0', borda: '30 18 0', fundo: '217 167 74', som: '1 250', efeito: 'Orange', icone: '1 Orange Diamond' },
  B: { fonte: 38, texto: '217 167 74', borda: '217 167 74', fundo: '35 25 18', som: '2 150', efeito: 'Yellow Temp', icone: '2 Yellow Circle' },
  C: { fonte: 34, texto: '235 225 209', borda: '110 95 80', fundo: '29 22 25' },
  unico: { fonte: 40, texto: '208 138 76', borda: '208 138 76', fundo: '29 22 25', som: '3 200', efeito: 'Orange Temp', icone: '1 Orange Pentagon' },
  gema: { fonte: 36, texto: '63 184 172', borda: '63 184 172', fundo: '29 22 25', icone: '2 Cyan Triangle' },
  raro: { fonte: 36, texto: '233 217 108', borda: '120 110 50', fundo: '29 22 25' },
  comum: { fonte: 30 },
  salvar: { fonte: 32, borda: '150 150 150' },
};

const RIGOR = {
  campanha: 'Mostra quase tudo. Bom para os primeiros atos.',
  equilibrado: 'Esconde equipamento branco e azul depois do Ato 1. Raros e moedas sempre aparecem.',
  estrito: 'Esconde todo equipamento branco e azul e frascos sem qualidade. Para quem já está no fim da campanha.',
};

const lista = a => a.map(x => `"${x.replace(/"/g, '')}"`).join(' ');

function bloco(cmd, conds, estilo, sons, comentario) {
  const e = ESTILO[estilo] || {};
  const l = [`${cmd}${comentario ? ' # ' + comentario : ''}`, ...conds.map(c => '\t' + c)];
  if (cmd === 'Show') {
    if (e.fonte) l.push(`\tSetFontSize ${e.fonte}`);
    if (e.texto) l.push(`\tSetTextColor ${e.texto} 255`);
    if (e.borda) l.push(`\tSetBorderColor ${e.borda} 255`);
    if (e.fundo) l.push(`\tSetBackgroundColor ${e.fundo} 235`);
    if (e.som && sons) l.push(`\tPlayAlertSound ${e.som}`);
    if (e.efeito) l.push(`\tPlayEffect ${e.efeito}`);
    if (e.icone) l.push(`\tMinimapIcon ${e.icone}`);
  }
  return l.join('\n') + '\n';
}

// itens: [{name, cat, value(div), base?}]; rates: {exalted}
function tierDe(value, rates) {
  const ex = value * (rates.exalted || 0);
  return value >= 1 ? 'S' : ex >= 100 ? 'A' : ex >= 10 ? 'B' : null;
}

function separarTiers(itens, rates) {
  const t = { S: [], A: [], B: [] };
  for (const i of itens) {
    // Mercado quase parado gera preço falso: exige volume (exchange) ou anúncios (únicos).
    if ((i.vol != null && i.vol < 0.5) || (i.listings != null && i.listings < 3)) continue;
    const tier = tierDe(i.value, rates);
    if (tier) t[tier].push(i);
  }
  for (const k in t) t[k].sort((a, b) => b.value - a.value);
  return t;
}

function gerar(itens, rates, { rigor = 'campanha', sons = true, liga = '' } = {}) {
  const tiers = separarTiers(itens, rates);
  const out = [`# Filtro do PoE2 Ajudante (${rigor}). Gerado em ${new Date().toISOString().slice(0, 16)} com preços do poe.ninja, liga ${liga}.\n# Não afiliado à Grinding Gear Games.\n`];
  const add = (...a) => out.push(bloco(...a));

  // 1. Valiosos por preço (moedas, runas, soul cores, omens, essências, fragmentos, gemas brutas)
  for (const tier of ['S', 'A', 'B']) {
    const simples = [], gemas = new Map();
    for (const i of tiers[tier].filter(x => x.cat !== 'Unique')) {
      const m = i.name.match(/^(Uncut .+ Gem) \(Level (\d+)\)$/);
      if (m) (gemas.get(m[1]) || gemas.set(m[1], []).get(m[1])).push(+m[2]);
      else if (!/\(Level \d+\)/.test(i.name)) simples.push(i.name);
    }
    if (simples.length) add('Show', [`BaseType == ${lista(simples)}`], tier, sons, `tier ${tier}`);
    for (const [base, niveis] of gemas) add('Show', [`BaseType == "${base}"`, `GemLevel >= ${Math.min(...niveis)}`], tier, sons, `gema bruta tier ${tier}`);
  }

  // 2. Únicos: bases com único caro ganham destaque; todo único aparece.
  for (const tier of ['S', 'A']) {
    const bases = [...new Set(tiers[tier].filter(x => x.cat === 'Unique' && x.base).map(x => x.base))];
    if (bases.length) add('Show', ['Rarity Unique', `BaseType == ${lista(bases)}`], tier, sons, `único tier ${tier}`);
  }
  add('Show', ['Rarity Unique'], 'unico', sons, 'todos os únicos');

  // 3. Ouro, gemas e itens que sempre interessam
  add('Show', ['BaseType == "Gold"', 'StackSize >= 500'], 'B', false, 'pilha grande de ouro');
  add('Show', ['BaseType == "Gold"'], 'comum', false, 'ouro');
  add('Show', ['BaseType "Uncut"'], 'gema', sons, 'gemas brutas');
  add('Show', [`Class == ${lista(['Skill Gems', 'Support Gems'])}`], 'gema', false, 'gemas');
  add('Show', [`Class == ${lista(SEMPRE)}`], 'C', false, 'moedas e itens de progressão');

  // 4. Raros sempre aparecem: são o equipamento do iniciante
  add('Show', ['Rarity Rare', `Class == ${lista(EQUIP)}`], 'raro', false, 'raros');

  // 5. Branco/azul com qualidade ou socket: desmonte na bancada para ganhar moeda de qualidade
  if (rigor !== 'estrito') {
    add('Show', ['Rarity Normal Magic', 'Quality >= 1', 'AreaLevel <= 64', `Class == ${lista(EQUIP)}`], 'salvar', false, 'desmontar: qualidade');
    add('Show', ['Rarity Normal Magic', 'Sockets >= 1', 'AreaLevel <= 64', `Class == ${lista(EQUIP)}`], 'salvar', false, 'desmontar: socket');
  }

  // 6. Frascos e charms
  if (rigor === 'estrito') add('Hide', ['Rarity Normal Magic', 'Quality < 1', 'AreaLevel >= 30', `Class == ${lista(['Life Flasks', 'Mana Flasks'])}`], null, false, 'frascos sem qualidade');
  add('Show', [`Class == ${lista(['Life Flasks', 'Mana Flasks', 'Charms'])}`], 'comum', false, 'frascos e charms');

  // 7. Branco/azul comum
  const equip = `Class == ${lista(EQUIP)}`;
  if (rigor === 'estrito') add('Hide', ['Rarity Normal Magic', equip], null, false, 'equipamento branco e azul');
  if (rigor === 'equilibrado') {
    add('Show', ['Rarity Normal Magic', 'AreaLevel <= 15', equip], 'comum', false, 'começo do Ato 1');
    add('Hide', ['Rarity Normal Magic', equip], null, false, 'equipamento branco e azul');
  }

  // 8. Todo o resto aparece (itens novos da liga nunca somem por engano)
  add('Show', [], null, false, 'resto');
  return { texto: out.join('\n'), tiers };
}

module.exports = { gerar, separarTiers, tierDe, RIGOR };
