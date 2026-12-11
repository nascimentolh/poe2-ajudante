const assert = require('assert');
const { avaliarDefesas } = require('./campanha');

const r = avaliarDefesas({ ato: 3, vida: 500, fogo: 75, gelo: 60, raio: 20, caos: -30 });
assert.deepStrictEqual(r.map(x => x.status), ['perigo', 'perigo', 'perigo', 'atencao', 'ok']);
assert(r.find(x => x.titulo.includes('fogo')).texto.includes('cai para 65%'));
