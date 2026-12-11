// Caminho na árvore oficial e validação de nomes vindos da IA.
const assert = require('assert');
const { exportar, validar } = require('./arvore');

const build = { classe: 'Witch', ascendancy: 'Infernalist', nome: 'Teste', skills: [], notables_alvo: [], ascendencia_notables: [] };
const r = exportar(build);
assert.strictEqual(r.json.ascendancy, 'Witch1');
assert.deepStrictEqual(validar({ skills: [{ gema: 'Nome Inventado', suportes: [] }], notables_alvo: ['Xyz'] }), { gemas: ['Nome Inventado'], notables: ['Xyz'] });

// Eagle Eye só se alcança por outro notable; a ascendência pode vir com comentário da IA.
const arqueiro = exportar({
  classe: 'Ranger', ascendancy: 'Deadeye (planejada, Ato 2)', skills: [],
  notables_alvo: ['Feathered Fletching', 'Eagle Eye'], ascendencia_notables: ['Endless Munitions'],
});
assert.deepStrictEqual(arqueiro.faltando, []);
assert(arqueiro.json.ascendancy && arqueiro.pontosAsc > 0);
