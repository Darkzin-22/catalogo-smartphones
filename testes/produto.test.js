/* Link próprio, botão Compartilhar, página de cada aparelho e dados para o Google. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Produto = require('../js/produto.js');
const Gera = require('../ferramentas/gera-paginas.js');
const { criaEstat } = require('../js/estatisticas.js');
const catalogo = require('../catalogo.json');

const raiz = path.join(__dirname, '..');
const le = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const { itens, whatsapp } = Gera.listaProdutos(catalogo);
const v = { css: 'x', produto: 'x', pagina: 'x' };
const pagina = i => Gera.pagina(i, itens, { whatsapp, imagem: Gera.imagemDaPrevia(i) || Gera.GENERICA, v });
const google = html => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);

test('link: cada produto tem um endereço só dele, e o código no fim acha o produto mesmo se o nome mudar', () => {
  const slugs = itens.map(Produto.slug);
  assert.equal(new Set(slugs).size, itens.length);
  assert.equal(new Set(itens.map(i => Produto.codigo(i.id))).size, itens.length);
  for (const i of itens) {
    assert.match(Produto.slug(i), /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(Produto.codigoDoLink(Produto.slug(i)), Produto.codigo(i.id));
    assert.equal(Produto.codigoDoLink('nome-antigo-' + Produto.codigo(i.id) + '/'), Produto.codigo(i.id));
  }
  assert.equal(Produto.codigoDoLink(''), '');
  assert.equal(Produto.codigoDoLink('<script>'), '');
});

test('página do aparelho: título com a cidade, preço certo, WhatsApp da loja e nada de preço na prévia', () => {
  for (const i of itens) {
    const h = pagina(i), linha = catalogo.produtos.find(p => p.id === i.id);
    assert.ok(h.includes(`<title>${Produto.esc(Produto.nomeCompleto(i))} em Palmeira (PR) | Lojão do Queima</title>`));
    assert.ok(h.includes(Produto.money(linha.preco)), 'preço de ' + i.name);
    assert.ok(h.includes('https://wa.me/554298254273?text='));
    assert.equal(/<meta (?:property="og:|name="description")[^>]*R\$/.test(h), false, 'o preço pode mudar e a prévia fica guardada no WhatsApp');
    const [produto] = google(h)['@graph'];
    assert.equal(produto.offers.price, (linha.preco / 100).toFixed(2));
    assert.equal(produto.offers.priceCurrency, 'BRL');
    assert.equal(produto.offers.availability, undefined, 'o site não promete estoque');
    assert.equal(produto.name, Produto.nomeCompleto(i));
  }
});

test('página do aparelho: texto do painel nunca vira código', () => {
  const mau = Produto.item({ id: 'abcdef12-0000', name: 'CELULAR "><img src=x onerror=alert(1)>', category: 'Celulares', price: 100000, price_term: null, storage_info: '</script><b>', ram_info: '', description: '• </script><script>alert(1)</script>', img: '' }, {});
  const h = Gera.pagina(mau, [], { whatsapp, imagem: Gera.GENERICA, v });
  assert.doesNotMatch(h, /<img src=x/i);
  assert.doesNotMatch(h, /<script>alert/);
  assert.equal(google(h)['@graph'][0]['@type'], 'Product');
});

test('páginas no repositório: uma para cada produto, com imagem que existe, e o mapa do site completo', () => {
  const pastas = fs.readdirSync(path.join(raiz, 'produto')).sort();
  assert.deepEqual(pastas, itens.map(Produto.slug).sort(), 'rode: node ferramentas/gera-paginas.js');
  const mapa = le('sitemap.xml');
  assert.equal((mapa.match(/<loc>/g) || []).length, itens.length + 1);
  for (const i of itens) {
    assert.ok(mapa.includes(`<loc>${Produto.link(i)}</loc>`));
    const img = /og:image" content="https:\/\/smartphones\.grupolojaodoqueima\.com\.br\/([^"]+)"/.exec(le(`produto/${Produto.slug(i)}/index.html`))[1];
    assert.ok(fs.statSync(path.join(raiz, img)).size < 600 * 1024, 'prévia leve: ' + img);
  }
  assert.match(le('robots.txt'), /Sitemap: https:\/\/smartphones\.grupolojaodoqueima\.com\.br\/sitemap\.xml/);
  assert.match(le('robots.txt'), /Disallow: \/painel\//);
});

test('página inicial: cidade no título, um título só e os dados da loja para o Google', () => {
  const h = le('index.html');
  assert.match(h, /<title>Celulares em Palmeira \(PR\) \| Lojão do Queima<\/title>/);
  assert.equal((h.match(/<title>/g) || []).length, 1);
  const loja = google(h)['@graph'].find(x => x['@type'] === 'MobilePhoneStore');
  assert.equal(loja.address.addressLocality, 'Palmeira');
  assert.equal(loja.address.streetAddress, undefined, 'endereço e horário só quando o dono informar');
  assert.equal(loja.telephone.replace(/\D/g, ''), '554298254273');
});

test('compartilhar: texto com o preço de agora; no computador copia o link', async () => {
  const i = itens.find(x => /iPhone 16e/.test(x.name));
  assert.equal(Produto.compartilhaTexto(i), `Apple iPhone 16e 128 GB por ${Produto.precoTexto(i.price)} à vista no Lojão do Queima`);
  let copiado = '';
  assert.equal(await Produto.compartilhar(i, { clipboard: { writeText: async t => { copiado = t; } } }), 'copiado');
  assert.equal(copiado, Produto.link(i));
  assert.equal(await Produto.compartilhar(i, {}), 'falhou');
});

test('botão verde do WhatsApp no celular espera a vitrine passar', () => {
  const h = le('index.html');
  assert.match(h, /classList\.toggle\('espera', esp\)/);
  /* já nasce escondido: com internet lenta ele piscava por cima da parcela antes de a página terminar de carregar */
  assert.match(h, /class=\\"fab espera\\"/);
  assert.match(h, /fabEsp = true/);
  assert.match(h, /@media \(max-width:860px\)\{[^@]*\.fab\.espera\{opacity:0;visibility:hidden/);
});

test('estatísticas: passar da página do aparelho para o catálogo não conta outra visita', () => {
  const guarda = new Map(), storage = { getItem: k => (guarda.has(k) ? guarda.get(k) : null), setItem: (k, x) => guarda.set(k, x) };
  const abre = referrer => { const e = criaEstat({ fetch() {}, storage, cfg: {}, ambiente: { referrer, busca: '', host: 'loja.com', celular: true } }); e.iniciar({}); return e.pendentes; };
  assert.equal(abre('https://l.instagram.com/'), 1);
  assert.equal(abre('https://loja.com/produto/x/'), 0);
  assert.equal(abre('https://google.com/'), 1);
});
