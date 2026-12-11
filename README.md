# PoE2 Ajudante

Ajudante de Path of Exile 2 para quem está começando: preço e explicação de item com `Ctrl+D`, coach de build com IA, loot filter pelos preços da liga e guia de campanha.

Não afiliado à Grinding Gear Games.

```
npm install
npm start          # abre o app
npm test           # roda os testes (*.test.js)
npm run dados      # baixa árvore, gemas e tradução pt-BR atualizadas
npm run instalador # gera dist/PoE2 Ajudante Setup.exe para passar aos amigos
npm run servidor   # servidor de preços (cache do poe.ninja), para quando distribuir
```

## Onde fica cada coisa

Cada pasta é uma funcionalidade inteira: o que roda no Node e o que aparece na tela ficam juntos.

```
src/
├─ main.js            liga tudo: janelas, atalhos, bandeja e as chamadas das telas
├─ preload.js         o que as telas podem pedir ao app (window.app)
├─ janela.html        janela principal com as abas (janela.js troca as abas)
├─ comum/             tema visual, ícone e funções de tela usadas por todos
├─ item/              Ctrl+D: lê o item (inglês ou português), explica e avisa
├─ precos/            preços do poe.ninja
├─ coach/             coach de build com IA e caminho na árvore de passivas
├─ filtro/            gerador do loot filter
├─ campanha/          atos, recompensas permanentes e "por que estou morrendo?"
└─ mercado/           loot da sessão e alertas de preço
dados/                dados do jogo gerados por `npm run dados` (não editar à mão)
scripts/              scripts de manutenção
servidor/             servidor de preços, roda fora do app
```

Convenção dentro de cada pasta:

- `<nome>.js` é a lógica e roda no Node, sem tela.
- `<nome>.test.js` é o teste dessa lógica.
- `painel.js` e `painel.css` são a aba dessa funcionalidade na janela.

Para criar uma funcionalidade nova, crie a pasta, siga a convenção e registre as chamadas no `main.js` e no `preload.js`.

## Lançar uma versão nova

```
npm version patch        # 0.1.0 vira 0.1.1 (use minor para 0.2.0)
git push --follow-tags
```

A tag dispara o CI (`.github/workflows/versao.yml`): roda os testes, gera o instalador e publica em Releases no GitHub.

## Distribuir para amigos

1. Mande o link da última Release no GitHub (ou rode `npm run instalador` e mande o `.exe` da pasta `dist/`). Como não é assinado, o Windows mostra um aviso: clique em "Mais informações" e depois em "Executar assim mesmo".
2. Cada pessoa usa a própria chave da API da Anthropic, colocada na aba do coach.
3. Com muita gente usando, suba `servidor/servidor.js` em algum lugar e coloque a URL em `SERVIDOR`, no começo de `src/precos/precos.js`, antes de gerar o instalador. O poe.ninja pede isso para apps distribuídos.
