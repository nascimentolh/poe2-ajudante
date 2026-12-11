// Transforma a build da IA (nomes de notables e gemas) num arquivo .build do Build Planner do PoE2.
// O caminho na árvore é calculado aqui (BFS), então a IA só escolhe os objetivos em ordem.
const arvore = require('../../dados/arvore.json');
const gemas = require('../../dados/gemas.json');
const { nodes } = arvore;

const norm = s => String(s || '').trim().toLowerCase();
const ehObjetivo = n => n.tipo === 'notable' || n.tipo === 'keystone';

// Menor caminho de qualquer nó já pego até qualquer alvo, andando só por nós permitidos.
function bfs(pegos, alvos, permitido) {
  const anterior = new Map();
  const fila = [...pegos];
  for (let i = 0; i < fila.length; i++) {
    const u = fila[i];
    for (const v of nodes[u].viz) {
      if (pegos.has(v) || anterior.has(v) || !(alvos.has(v) || permitido(v))) continue;
      anterior.set(v, u);
      if (alvos.has(v)) {
        const caminho = [v];
        for (let x = u; !pegos.has(x); x = anterior.get(x)) caminho.unshift(x);
        return caminho;
      }
      fila.push(v);
    }
  }
  return null;
}

function seguir(inicio, nomes, dentro) {
  const pegos = new Set([inicio]), ordem = [], faltando = [];
  const permitido = k => dentro(k) && !nodes[k].escolha && !ehObjetivo(nodes[k]);
  // Alguns notables só se alcançam atravessando outro. Keystone nunca: muda a build inteira.
  const porNotable = k => dentro(k) && !nodes[k].escolha && nodes[k].tipo !== 'keystone';
  for (const nome of nomes || []) {
    const alvos = new Set(Object.keys(nodes).filter(k => dentro(k) && ehObjetivo(nodes[k]) && norm(nodes[k].nome) === norm(nome)));
    if ([...alvos].some(k => pegos.has(k))) continue; // já ficou no caminho de outro
    const c = alvos.size && (bfs(pegos, alvos, permitido) || bfs(pegos, alvos, porNotable));
    if (!c) { faltando.push(nome); continue; }
    for (const k of c) { pegos.add(k); ordem.push(k); }
  }
  return { ordem, faltando };
}

// A IA às vezes completa o nome: "Deadeye (planejada)".
const acharAsc = (classe, nome) => classe.ascendencias.find(a => new RegExp(`^${norm(a.nome)}(?![a-z])`).test(norm(nome)));

function planejar(build) {
  const classe = arvore.classes.find(c => norm(c.nome) === norm(build.classe));
  if (!classe) throw new Error(`Classe desconhecida: ${build.classe}`);
  const asc = acharAsc(classe, build.ascendancy);
  const outrosInicios = k => nodes[k].classes && k !== classe.inicio;
  const principal = seguir(classe.inicio, build.notables_alvo, k => !nodes[k].asc && !outrosInicios(k));
  let ascend = { ordem: [], faltando: [] };
  if (asc) {
    const ini = Object.keys(nodes).find(k => nodes[k].ascInicio && nodes[k].asc === asc.id);
    if (ini) ascend = seguir(ini, build.ascendencia_notables, k => nodes[k].asc === asc.id);
  }
  return { classe, asc, principal, ascend };
}

function exportar(build) {
  const p = planejar(build);
  const escolhidos = new Set([...(build.notables_alvo || []), ...(build.ascendencia_notables || [])].map(norm));
  const alvo = k => ehObjetivo(nodes[k]) && escolhidos.has(norm(nodes[k].nome)) ? { id: nodes[k].id, additional_text: `<gold>{${nodes[k].nome}}\nObjetivo escolhido pelo seu coach.` } : nodes[k].id;
  const semGema = [];
  const skills = (build.skills || []).map(s => {
    const id = gemas.skills[s.gema];
    if (!id) { semGema.push(s.gema); return null; }
    const support_skills = s.suportes.map(n => gemas.suportes[n] || (semGema.push(n), null)).filter(Boolean);
    return { id, additional_text: s.funcao, support_skills };
  }).filter(Boolean);
  const json = {
    name: `PoE2 Ajudante: ${build.classe}${p.asc ? ' ' + p.asc.nome : ''}`,
    author: 'PoE2 Ajudante',
    description: build.resumo,
    ...(p.asc && { ascendancy: p.asc.id }),
    passives: [...p.principal.ordem, ...p.ascend.ordem].map(alvo),
    skills,
  };
  return {
    json,
    pontos: p.principal.ordem.length,
    pontosAsc: p.ascend.ordem.length,
    faltando: [...p.principal.faltando, ...p.ascend.faltando],
    semGema,
  };
}

// Listas de nomes válidos para a IA não inventar nada.
function catalogo() {
  const linhas = arvore.classes.map(c => `${c.nome}: ${c.ascendencias.map(a => a.nome).join(', ') || '(sem ascendência nesta versão)'}`);
  const notables = [...new Set(Object.values(nodes).filter(n => ehObjetivo(n) && !n.asc).map(n => n.nome))].sort();
  const ascNot = {};
  for (const n of Object.values(nodes)) if (n.asc && ehObjetivo(n)) (ascNot[n.asc] ||= new Set()).add(n.nome);
  const ascTxt = arvore.classes.flatMap(c => c.ascendencias.map(a => `${a.nome}: ${[...(ascNot[a.id] || [])].join(', ')}`));
  return [
    'CLASSES E ASCENDÊNCIAS:', ...linhas,
    '\nNOTABLES DE ASCENDÊNCIA:', ...ascTxt,
    '\nGEMAS DE SKILL:', Object.keys(gemas.skills).sort().join(', '),
    '\nGEMAS DE SUPORTE:', Object.keys(gemas.suportes).sort().join(', '),
    '\nNOTABLES E KEYSTONES DA ÁRVORE:', notables.join(', '),
  ].join('\n');
}

const validar = b => ({
  gemas: (b.skills || []).flatMap(s => [s.gema, ...s.suportes]).filter(n => !gemas.skills[n] && !gemas.suportes[n]),
  notables: (b.notables_alvo || []).filter(n => !Object.values(nodes).some(x => ehObjetivo(x) && !x.asc && norm(x.nome) === norm(n))),
});

module.exports = { planejar, exportar, catalogo, validar };
