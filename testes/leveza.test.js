/* O index.html é gerado por um script fora do repositório. Estes testes avisam se uma nova geração
   perder os consertos de leveza (site sem travar no celular) feitos em dezembro de 2026.
   Cada teste diz o que o conserto evita; os números medidos estão nas mensagens dos commits. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pagina = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fundo = fs.readFileSync(path.join(__dirname, '..', 'painel', 'fundo.js'), 'utf8');

test('rolagem: o cabeçalho muda só a barra do catálogo, e só quando o valor muda', () => {
  /* mudar --hdr-off na raiz recalculava o estilo da página inteira a cada troca de sentido da rolagem */
  assert.doesNotMatch(pagina, /root\.style\.setProperty\('--hdr-off'/);
  assert.match(pagina, /if \(v !== hdrOff\) \{ hdrOff = v; \$\('tb'\)\.style\.setProperty\('--hdr-off', v\); \}/);
});

test('cartões sem camada 3D fixa: a inclinação só existe no computador, com o mouse em cima', () => {
  assert.match(pagina, /\.pc,\.tier\{transform:none;isolation:isolate\}/);
  assert.match(pagina, /\.tag\.red,\.terms,\.pd-s\{-webkit-backdrop-filter:none;backdrop-filter:none\}/);
});

test('animações que rodam sozinhas usam só transform/opacity (não pesam no processador)', () => {
  /* anel pulsando dos botões de WhatsApp: fab, vitrine e detalhe */
  assert.match(pagina, /@keyframes anel-o\{/);
  assert.match(pagina, /@keyframes anel-s\{/);
  assert.match(pagina, /<span class="anel-w"><i class="anel" aria-hidden="true"><\/i><a class="btn"/);
  assert.match(pagina, /class=\\"fab(?: espera)?\\"[^>]*>\\u003ci class=\\"anel\\" aria-hidden=\\"true\\">/);
  assert.match(pagina, /\\u003cdiv class=\\"pd-cta\\">\\u003cspan class=\\"anel-w\\">\\u003ci class=\\"anel\\"/);
  /* brilho do letreiro, barra de tempo da vitrine e brilho da faixa de condições */
  assert.match(pagina, /<i class="mq-sh"><i>/);
  assert.match(pagina, /@keyframes mq-sh\{/);
  assert.match(pagina, /@keyframes prog-x\{/);
  assert.match(pagina, /@keyframes sheen-x\{/);
});

test('enfeites param quando saem da tela ou quando uma janela está aberta', () => {
  assert.match(pagina, /\.hero\.off \.hs-media/);
  assert.match(pagina, /\.terms\.off::before/);
  assert.match(pagina, /\.marq\.off \.mq-sh/);
  assert.match(pagina, /off\.observe\(el\)/);
  assert.match(pagina, /html\.trava-rolagem \.aura i/);
  /* a vitrine não troca de destaque sozinha enquanto está fora da tela */
  assert.match(pagina, /!hold && !fora/);
});

test('partes longe da tela ficam em espera (content-visibility) sem mudar a altura da página', () => {
  assert.match(pagina, /\.cv\{content-visibility:auto;contain-intrinsic-height:auto var\(--cv-h,1200px\)\}/);
  assert.match(pagina, /#novidades, #brands > section, #faixas, #pagamento, footer\.foot/);
  /* a altura reservada é só a do conteúdo (sem padding e borda), senão a página fica mais alta */
  assert.match(pagina, /parseFloat\(s\.paddingTop\) - parseFloat\(s\.paddingBottom\)/);
});

test('painel: a aba Fundo mostra o original, os de alta definição e os 20 vídeos; cada miniatura só toca quando está na tela', () => {
  assert.match(fundo, /\[ORIGINAL, \.\.\.\(HD\(\) \? F\.hd : \[\]\)\]\.map\(cartao\)/);
  assert.match(fundo, /F\.videos\.map\(cartao\)/);
  assert.doesNotMatch(fundo, /F\.lista/);
  /* a miniatura nasce parada (sem baixar o vídeo) e o observador liga só as que aparecem */
  assert.match(fundo, /if \(!ctl\) return;\s*ctl\.visivel\(false\);/);
  assert.match(fundo, /if \(olhando\) olhando\.observe\(li\); else ctl\.visivel\(true\);/);
});
