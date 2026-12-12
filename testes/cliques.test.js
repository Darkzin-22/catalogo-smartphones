/* O index.html é gerado por um script fora do repositório. Estes testes avisam se uma nova geração
   perder os consertos de cliques e rolagem (janela do celular, menu, vitrine) feitos em dezembro de 2026. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pagina = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const site = fs.readFileSync(path.join(__dirname, '..', 'js', 'site.js'), 'utf8');

test('janela aberta trava a página de trás e o Voltar do celular fecha a janela', () => {
  assert.match(pagina, /html\.trava-rolagem\{overflow:hidden/);
  assert.match(pagina, /\.pd-s,\.pd-b,\.qs \.sugg\{overscroll-behavior:contain\}/);
  assert.match(site, /classList\.toggle\('trava-rolagem'/);
  assert.match(site, /history\.pushState\(\{ janela: 1 \}/);
  assert.match(site, /addEventListener\('popstate'/);
});

test('fechar a janela depois de ir para #samsung, #apple… não joga a página para o começo da seção', () => {
  /* 'auto' tem de voltar só depois da volta do histórico; trocado na hora, a página pulava milhares de px */
  assert.match(site, /setTimeout\(\(\) => \{ try \{ history\.scrollRestoration = 'auto'; \}/);
  assert.doesNotMatch(site, /\{ try \{ history\.scrollRestoration = 'auto'; \} catch \(e\) \{ \/\* segue \*\/ \} \}\s*\n\s*\}\);/);
});

test('menu do celular: X do cabeçalho por cima do menu e menu que rola', () => {
  assert.match(pagina, /\.hdr\{z-index:86\}/);
  assert.match(pagina, /\.mmenu\{overflow-y:auto/);
});

test('detalhe do celular: X acompanha a rolagem, abre no topo e no computador a coluna rola', () => {
  assert.match(pagina, /\.pd \.close\{position:sticky/);
  assert.match(pagina, /if \(!pd\.open\) \{ pd\.showModal\(\); pd\.querySelector\('\.pd-b'\)\.scrollTop = 0; pd\.querySelector\('\.pd-s'\)\.scrollTop = 0; \}/);
  assert.match(pagina, /\.pd-s\{grid-template-rows:minmax\(0,1fr\)\}\.pd-b>\*\{flex-shrink:0\}/);
});

test('vitrine do topo: só troca de destaque quando o dedo desliza mais para o lado do que para cima', () => {
  assert.match(pagina, /Math\.abs\(dx\) > 50 && Math\.abs\(dx\) > Math\.abs\(dy\)/);
});
