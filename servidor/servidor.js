// Servidor de preços: repassa a API do poe.ninja com cache de 1 hora.
// O poe.ninja pede que apps distribuídos não chamem a API deles direto de cada máquina.
// Uso: node servidor/servidor.js (porta em PORT, padrão 8787). Sem dependências.
const http = require('http');

const NINJA = 'https://poe.ninja';
const HORA = 60 * 60 * 1000;
const cache = new Map(); // url -> { quando, status, corpo }

// ponytail: cache em memória; reinício zera. Se rodar várias instâncias, troque por Redis.
http.createServer(async (req, res) => {
  if (req.method !== 'GET' || !req.url.startsWith('/poe2/api/economy/')) { res.writeHead(404).end(); return; }
  let c = cache.get(req.url);
  if (!c || Date.now() - c.quando > HORA) {
    try {
      const r = await fetch(NINJA + req.url, { headers: { 'User-Agent': 'poe2-ajudante-servidor/0.1' } });
      const novo = { quando: Date.now(), status: r.status, corpo: await r.text() };
      if (r.ok) cache.set(req.url, novo);
      if (r.ok || !c) c = novo; // erro do poe.ninja: mantém o cache antigo
    } catch (e) {
      if (!c) { res.writeHead(502).end(JSON.stringify({ erro: e.message })); return; }
      // poe.ninja fora do ar: serve o cache antigo
    }
  }
  res.writeHead(c.status, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=600' }).end(c.corpo);
}).listen(process.env.PORT || 8787, () => console.log(`Servidor de preços na porta ${process.env.PORT || 8787}`));
