/* O index.html é gerado por um script fora do repositório. Estes testes avisam se uma nova geração
   perder os consertos de aparência feitos em dezembro de 2026 (menu, janela do produto, preços,
   busca, vitrine, rodapé, fundo personalizado) ou os do painel (aviso de mudanças, nomes inteiros). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const pagina = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const painelCss = fs.readFileSync(path.join(raiz, 'painel', 'painel.css'), 'utf8');
const painelJs = fs.readFileSync(path.join(raiz, 'painel', 'painel.js'), 'utf8');
const ajustes = fs.readFileSync(path.join(raiz, 'painel', 'ajustes.js'), 'utf8');

test('menu do celular: botão "Falar no WhatsApp" com tamanho próprio e sem ser espremido', () => {
  assert.match(pagina, /\.mmenu>\*\{flex-shrink:0\}/);
  assert.match(pagina, /\.mmenu a\.btn-wa\{[^}]*padding:16px 26px\}/);
  assert.match(pagina, /\.hdr:has\(~ \.mmenu\.open\)\{background:var\(--black\)/);
});

test('janela do produto: X escuro visível sobre fotos claras e preços/botão cabendo em celular estreito', () => {
  assert.match(pagina, /\.pd \.ico\.close\{background:rgba\(20,20,26,\.6\);color:#fff\}/);
  assert.match(pagina, /@media \(max-width:380px\)\{\s*\.pd-cta \.anel-w\{min-width:0\}/);
  assert.match(pagina, /\.pd-cta \.btn\{min-width:0;white-space:normal/);
});

test('preços: "R$" nunca fica separado do número, mas a mensagem do WhatsApp continua com espaço comum', () => {
  assert.ok(pagina.includes("const money = c => 'R$\\u00a0' + brl.format(c/100);"));
  const produto = require('../js/produto.js');
  assert.equal(produto.precoTexto(499999), 'R$ 4.999,99');
  assert.equal(produto.money(499999), 'R$\u00a04.999,99');
  assert.ok(pagina.includes("label:'Até R$\\u00a01.500'"));
  assert.match(pagina, /\[data-regra="minimo"\]\{white-space:nowrap\}/);
});

test('busca do catálogo: sugestões com fundo firme e por cima dos cartões durante a animação', () => {
  assert.match(pagina, /\.tb \.sugg\{background:rgba\(22,22,28,\.97\)\}/);
  assert.match(pagina, /#sugg\.open\{view-transition-name:sugestoes\}/);
});

test('vitrine, marcas e rodapé: toque de 44px nas abinhas, botões alinhados e rodapé livre do botão verde', () => {
  assert.match(pagina, /\.hs-tab\{padding:18px 0 26px\}/);
  assert.match(pagina, /\.brand-copy \.hs-act\{justify-content:flex-start\}/);
  assert.match(pagina, /\.foot\{padding-bottom:calc\(104px \+ env\(safe-area-inset-bottom,0px\)\)\}/);
  assert.match(pagina, /\.copy::after\{content:"";position:absolute/);
});

test('fundo personalizado: pílulas da marca e rodapé legíveis (só quando há fundo escolhido)', () => {
  assert.match(pagina, /html\.com-fundo \.brand-stat span\{background:rgba\(8,8,12,\.62\)\}/);
  assert.match(pagina, /html\.com-fundo \.brand-copy \.lead,html\.com-fundo \.foot\{text-shadow:/);
});

test('painel: "Parcelas e vitrine" avisa antes de perder mudanças não salvas', () => {
  assert.match(ajustes, /Painel\.podeSairDosAjustes = \(\) =>/);
  assert.match(ajustes, /addEventListener\('beforeunload'/);
  assert.match(painelJs, /abaAtual === 'ajustes' && id !== 'ajustes' && Painel\.podeSairDosAjustes/);
  assert.match(painelJs, /abaAtual === 'ajustes' && Painel\.podeSairDosAjustes && !Painel\.podeSairDosAjustes\(\)\) return;/);
});

test('painel: nomes da vitrine e dos rankings em até 3 linhas, sem cortar em 1', () => {
  assert.match(painelCss, /\.vitrine-nome b\{[^}]*-webkit-line-clamp:3/);
  assert.match(painelCss, /\.rank-texto b\{[^}]*-webkit-line-clamp:3/);
  assert.doesNotMatch(painelCss, /\.vitrine-nome b\{[^}]*white-space:nowrap/);
});
