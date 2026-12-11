// Baixa e compacta os dados do jogo usados pelo app. Rode a cada patch: `npm run dados`.
// Árvore de passivas: export oficial da GGG (github.com/grindinggear/poe2-skilltree-export).
// IDs das gemas: dump comunitário RePoE (repoe-fork.github.io/poe2).
const fs = require('fs');
const path = require('path');

const ARVORE = 'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/master/data.json';
const BASES = 'https://repoe-fork.github.io/poe2/base_items.min.json';
const UA = { headers: { 'User-Agent': 'poe2-ajudante/0.1 (uso pessoal)' } };

async function json(url) {
  const r = await fetch(url, UA);
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r.json();
}

async function main() {
  const [t, bases] = await Promise.all([json(ARVORE), json(BASES)]);

  // Grafo não-direcionado com só o que o planner usa.
  const nodes = {};
  for (const [k, n] of Object.entries(t.nodes)) {
    if (k === 'root' || !n.id) continue;
    nodes[k] = {
      id: n.id, nome: n.name || '',
      tipo: n.isKeystone ? 'keystone' : n.isNotable ? 'notable' : n.isJewelSocket ? 'joia' : n.classStartIndex ? 'inicio' : 'pequeno',
      ...(n.ascendancyId && { asc: n.ascendancyId }),
      ...(n.isAscendancyStart && { ascInicio: true }),
      ...(n.classStartIndex && { classes: n.classStartIndex }),
      ...(n.isMultipleChoiceOption && { escolha: true }),
      ...(n.stats?.length && { stats: n.stats }),
      viz: [],
    };
  }
  for (const [k, n] of Object.entries(t.nodes)) {
    if (!nodes[k]) continue;
    for (const o of n.out || []) if (nodes[o]) { nodes[k].viz.push(o); nodes[o].viz.push(k); }
  }
  for (const n of Object.values(nodes)) {
    n.viz = [...new Set(n.viz)];
    if (n.tipo === 'pequeno') delete n.stats;
  }
  const classes = t.classes.map((c, i) => ({
    nome: c.name,
    inicio: Object.keys(nodes).find(k => nodes[k].classes?.includes(i)),
    ascendencias: (c.ascendancies || []).filter(a => a.name).map(a => ({ id: a.id, nome: a.name })),
  }));

  const gemas = { skills: {}, suportes: {} };
  for (const [id, b] of Object.entries(bases)) {
    if (!id.startsWith('Metadata/Items/Gems/') || b.release_state !== 'released') continue;
    if (b.item_class === 'Active Skill Gem') gemas.skills[b.name] = id;
    if (b.item_class === 'Support Skill Gem') gemas.suportes[b.name] = id;
  }

  // Cliente em português: tabelas pt -> en do Exiled Exchange 2 e do Sidekick (ambos MIT).
  const EE2 = 'https://raw.githubusercontent.com/Kvan7/Exiled-Exchange-2/master/renderer/public/data/pt/';
  const SK = 'https://raw.githubusercontent.com/Sidekick-Poe/Sidekick/main/data/poe2/';
  const ndjson = async url => (await (await fetch(url, UA)).text()).split('\n').filter(Boolean).map(l => JSON.parse(l));
  const [itensPt, statsPt, classesPt, classesEn] = await Promise.all([
    ndjson(EE2 + 'items.ndjson'), ndjson(EE2 + 'stats.ndjson'), json(SK + 'pt/item-classes.json'), json(SK + 'en/item-classes.json'),
  ]);
  const pt = { nomes: {}, mods: {}, classes: {} };
  for (const i of itensPt) if (i.name !== i.refName) pt.nomes[i.name] = i.refName;
  for (const s of statsPt) for (const m of s.matchers || []) if (!m.negate && !(m.string in pt.mods)) pt.mods[m.string] = s.ref;
  const en = new Map(classesEn.map(c => [c.id, c.name]));
  for (const c of classesPt) if (en.has(c.id)) pt.classes[c.name] = en.get(c.id);

  const dir = path.join(__dirname, '..', 'dados');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'arvore.json'), JSON.stringify({ classes, nodes }));
  fs.writeFileSync(path.join(dir, 'gemas.json'), JSON.stringify(gemas));
  fs.writeFileSync(path.join(dir, 'pt.json'), JSON.stringify(pt));
  console.log(`pt-BR: ${Object.keys(pt.nomes).length} nomes, ${Object.keys(pt.mods).length} mods, ${Object.keys(pt.classes).length} classes`);
  console.log(`árvore: ${Object.keys(nodes).length} nós, ${classes.length} classes; gemas: ${Object.keys(gemas.skills).length} skills, ${Object.keys(gemas.suportes).length} suportes`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
