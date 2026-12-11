// Caminho na árvore oficial e validação de nomes vindos da IA.
const assert = require('assert');
const { exportar, validar } = require('./arvore');

const build = { classe: 'Witch', ascendancy: 'Infernalist', nome: 'Teste', skills: [], notables_alvo: [], ascendencia_notables: [] };
const r = exportar(build);
assert.strictEqual(r.json.ascendancy, 'Witch1');
assert.deepStrictEqual(validar({ skills: [{ gema: 'Nome Inventado', suportes: [] }], notables_alvo: ['Xyz'] }), { gemas: ['Nome Inventado'], notables: ['Xyz'] });
