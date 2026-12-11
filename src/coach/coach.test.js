// Conversa salva por uma versão anterior do app continua, e falha não deixa mensagem duplicada. Sem rede.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { criar } = require('./coach');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coach-'));
const arquivo = path.join(dir, 'build.json');
// Blocos de texto seguidos (citações da web) são a mesma frase.
fs.writeFileSync(arquivo, JSON.stringify({ build: null, messages: [
  { role: 'user', content: [{ type: 'text', text: 'oi' }] },
  { role: 'assistant', content: [{ type: 'text', text: 'Use ' }, { type: 'text', text: 'arco.' }] },
] }));

(async () => {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, init) => {
    pedidos.push({ corpo: JSON.parse(init.body), beta: new Headers(init.headers).get('anthropic-beta') });
    return Response.json({ type: 'error', error: { type: 'invalid_request_error', message: 'teste' } }, { status: 400 });
  };
  try {
    const coach = criar(arquivo, 'sk-ant-teste');
    assert.strictEqual(coach.historico()[1].texto, 'Use arco.');
    await assert.rejects(coach.enviar('primeira'));
    await assert.rejects(coach.enviar('segunda'));
    const { corpo, beta } = pedidos.at(-1);
    assert.strictEqual(corpo.thinking.block_binding.prefix_mismatch_behavior, 'drop_block');
    assert(beta.includes('thinking-binding-controls-2026-08-01'));
    assert.strictEqual(corpo.messages.length, 3);
  } finally { globalThis.fetch = original; fs.rmSync(dir, { recursive: true }); }
})();
