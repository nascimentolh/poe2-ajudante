// Montador de build com IA (Claude). Conversa contínua; a build atual fica salva em disco e a IA atualiza via tool.
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const arvore = require('./arvore');

const SYSTEM = `Você é um coach de Path of Exile 2 (versão 1.0: campanha de 6 atos, sem interlúdios) para um jogador que está aprendendo. Responda sempre em português do Brasil, direto e simples, explicando os termos do jogo.

Objetivo: montar e evoluir uma build PRÓPRIA do jogador, sem copiar build pronta. Ela parte do estilo de jogo dele (corpo a corpo ou distância, magia ou ataque, minions, rápido ou tanque, etc.) e se ajusta conforme ele joga.

Como trabalhar:
- Se ainda não souber o estilo, a classe ou o nível dele, pergunte (no máximo 3 perguntas por vez).
- O jogo muda a cada liga (a liga atual é "Conquerors of Wraeclast"). Use web_search para confirmar mecânicas, gemas, ascendências e mudanças de patch antes de recomendar algo que pode ter mudado. Não invente nomes de gemas nem de passivas.
- Quando ele mandar um item (texto copiado do jogo), avalie se serve para a build dele e por quê.
- Quando ele contar o que está acontecendo ("morro muito", "mato devagar", "subi pro nível 30"), ajuste a build e explique a mudança.
- Dê os próximos passos concretos: qual gema usar, qual suporte, quais passivas pegar nos próximos níveis e o que procurar em equipamento.
- Seja proativo com avisos de iniciante: antecipe o que vai matar o jogador (resistências antes de bosses e atos novos, vida baixa, gemas sem upar, frascos), e coloque esses avisos em alertas.
- Use SOMENTE nomes de classe, ascendência, gema, suporte e notable que estão nas listas de dados do jogo abaixo, escritos exatamente igual (em inglês). Em notables_alvo, escolha os notables/keystones em ordem de prioridade: o app calcula o caminho na árvore e gera o arquivo para o Build Planner dentro do jogo.
- Sempre que decidir ou mudar algo da build, chame a ferramenta atualizar_build com o estado COMPLETO e atualizado.`;

const CAMPOS = ['resumo', 'classe', 'ascendancy', 'nivel', 'estilo', 'skills', 'passivas_proximas', 'equipamento_prioridades', 'proximos_passos', 'alertas', 'notables_alvo', 'ascendencia_notables'];
const lista = { type: 'array', items: { type: 'string' } };
const TOOL = {
  name: 'atualizar_build',
  description: 'Salva o estado completo e atual da build do jogador. Chame sempre que algo da build for decidido ou mudar.',
  strict: true,
  eager_input_streaming: true,
  input_schema: {
    type: 'object', additionalProperties: false, required: CAMPOS,
    properties: {
      resumo: { type: 'string', description: 'Ideia da build em 1-2 frases' },
      classe: { type: 'string' },
      ascendancy: { type: 'string', description: 'Ascendência escolhida ou planejada: só o nome exato da lista, sem comentários; vazio se ainda não' },
      nivel: { type: 'integer' },
      estilo: { type: 'string', description: 'Estilo de jogo do jogador' },
      skills: {
        type: 'array', items: {
          type: 'object', additionalProperties: false, required: ['gema', 'suportes', 'funcao'],
          properties: { gema: { type: 'string' }, suportes: lista, funcao: { type: 'string' } },
        },
      },
      passivas_proximas: { ...lista, description: 'Passivas/notables para pegar a seguir, em ordem' },
      equipamento_prioridades: { ...lista, description: 'Stats a procurar em equipamento, em ordem' },
      proximos_passos: lista,
      notables_alvo: { ...lista, description: 'Notables/keystones da árvore principal, em ordem de prioridade (nomes exatos da lista)' },
      ascendencia_notables: { ...lista, description: 'Notables da ascendência, em ordem (nomes exatos da lista); vazio se ainda não tem ascendência' },
      alertas: { ...lista, description: 'Avisos importantes para AGORA, curtos (ex.: resistência baixa para o próximo ato, gema desatualizada, falta de defesa). Vazio se não houver.' },
    },
  },
};

// eager_input_streaming desliga a validação do servidor: validamos aqui.
const valido = i => i && typeof i === 'object' && CAMPOS.every(k => k in i) && Array.isArray(i.skills);

// A API divide o texto em blocos a cada citação da web: blocos seguidos são a mesma frase.
function juntarTexto(content) {
  let out = '', antes = null;
  for (const b of content) {
    if (b.type === 'text') out += (out && antes !== 'text' ? '\n\n' : '') + b.text;
    antes = b.type;
  }
  return out;
}

const CATALOGO = arvore.catalogo();
const PREFIXO =/^\[Build salva atualmente\]\n.*?\n\n/s;

function criar(arquivo, apiKey, contexto = () => '') {
  const client = new Anthropic(apiKey ? { apiKey } : {});
  const store = fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, 'utf8')) : { build: null, messages: [] };
  const salvar = () => fs.writeFileSync(arquivo, JSON.stringify(store));

  // ponytail: histórico cresce sem compactação; o botão "Nova conversa" zera as mensagens e mantém a build.
  // onEvt({tipo:'texto', delta}) a cada pedaço de texto; onEvt({tipo:'status', texto}) quando pesquisa na web.
  async function enviar(texto, onEvt = () => {}) {
    const antes = store.messages.length;
    store.messages.push({
      role: 'user',
      content: [{ type: 'text', text: `[Build salva atualmente]\n${JSON.stringify(store.build)}\n${contexto()}\n\n${texto}` }],
    });
    const respostas = [];
    for (let i = 0; i < 10; i++) {
      if (i > 0) onEvt({ tipo: 'texto', delta: '\n\n' });
      const stream = client.beta.messages.stream({
        model: 'claude-opus-5-5',
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01', 'thinking-binding-controls-2026-08-01'],
        // Atualizar o app muda prompt, ferramentas ou dados do jogo. Sem isto, a API recusa (400) toda conversa salva antes.
        thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } },
        fallbacks: 'default',
        output_config: { effort: 'high' },
        cache_control: { type: 'ephemeral' },
        system: [
          { type: 'text', text: SYSTEM },
          { type: 'text', text: 'DADOS DO JOGO (versão atual, export oficial):\n' + CATALOGO, cache_control: { type: 'ephemeral', ttl: '1h' } },
        ],
        tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }, TOOL],
        messages: store.messages,
      });
      stream.on('text', delta => onEvt({ tipo: 'texto', delta }));
      stream.on('streamEvent', ev => {
        const b = ev.type === 'content_block_start' && ev.content_block;
        if (b?.type === 'server_tool_use') onEvt({ tipo: 'status', texto: 'Consultando o patch atual na web…' });
        if (b?.type === 'tool_use') onEvt({ tipo: 'status', texto: 'Atualizando sua ficha de build…' });
      });
      const resp = await stream.finalMessage().catch(e => {
        if (store.messages.length === antes + 1) store.messages.pop(); // nada respondido: não duplicar ao reenviar
        throw e;
      });

      store.messages.push({ role: 'assistant', content: resp.content });
      const dito = juntarTexto(resp.content);
      if (dito) respostas.push(dito);
      salvar();

      if (resp.stop_reason === 'pause_turn') continue;
      if (resp.stop_reason === 'refusal') respostas.push('(A IA não respondeu este pedido.)');
      if (resp.stop_reason === 'max_tokens') respostas.push('(Resposta cortada por tamanho.)');
      if (resp.stop_reason !== 'tool_use') break;

      const results = resp.content.filter(b => b.type === 'tool_use').map(b => {
        if (b.name !== TOOL.name || !valido(b.input))
          return { type: 'tool_result', tool_use_id: b.id, is_error: true, content: 'Entrada inválida: envie todos os campos.' };
        // Nomes fora dos dados do jogo não viram build: a IA corrige e chama de novo.
        const v = arvore.validar(b.input);
        if (v.gemas.length || v.notables.length)
          return { type: 'tool_result', tool_use_id: b.id, is_error: true, content: `Nomes que não existem nos dados do jogo: ${[...v.gemas, ...v.notables].join(', ')}. Use nomes exatos das listas e chame de novo.` };
        store.build = b.input;
        return { type: 'tool_result', tool_use_id: b.id, content: 'Build salva.' };
      });
      store.messages.push({ role: 'user', content: results });
      salvar();
    }
    return { texto: respostas.join('\n\n'), build: store.build };
  }

  function novaConversa() { store.messages = []; salvar(); }

  // Histórico legível para reabrir o app e ver a conversa.
  function historico() {
    const out = [];
    for (const m of store.messages) {
      const texto = juntarTexto(m.content || []);
      if (!texto) continue;
      if (m.role === 'user') out.push({ quem: 'eu', texto: texto.replace(PREFIXO, '') });
      else if (out.at(-1)?.quem === 'ia') out.at(-1).texto += '\n\n' + texto;
      else out.push({ quem: 'ia', texto });
    }
    return out;
  }

  return { enviar, novaConversa, historico, get build() { return store.build; } };
}

module.exports = { criar };
