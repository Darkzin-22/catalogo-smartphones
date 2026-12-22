/* Cria uma página para cada produto do catalogo.json, para o link próprio de cada aparelho:
     produto/<nome>-<memória>-<código>/index.html   (foto e nome aparecem na prévia do WhatsApp; o Google lê o preço)
     img/compartilhar/<foto>.jpg                    (imagem da prévia; precisa do pacote "sharp", ver abaixo)
     sitemap.xml                                    (lista de páginas para o Google)
   Roda sozinho no GitHub Actions depois da cópia do catálogo (.github/workflows/copia-diaria.yml).
   NÃO edite nada dentro de produto/ à mão: mude aqui, em css/produto.css ou em js/ e rode:
     node ferramentas/gera-paginas.js
   Sem o "sharp" instalado as páginas saem igual; só as imagens novas de prévia ficam para a próxima vez. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Produto = require('../js/produto.js');
const Dados = require('../js/dados.js');
const FICHAS = require('../js/fichas.js');

const { SITE, esc } = Produto;
const LOGO = 'img/4d5822a4101e9d71d364989701294ce1.webp';
const GENERICA = 'compartilhar-smartphones.jpg';
const NO_MINIMO = 10;   /* menos produtos que isso é sinal de cópia com defeito: não apaga página nenhuma */

const jsonSeguro = o => JSON.stringify(o).replace(/</g, '\\u003c');
const versao = arquivo => crypto.createHash('md5').update(fs.readFileSync(path.join(__dirname, '..', arquivo))).digest('hex').slice(0, 8);
const dia = iso => (Number.isFinite(Date.parse(iso)) ? new Date(iso).toISOString().slice(0, 10) : '');

/* produtos do catalogo.json prontos para desenhar, sem os repetidos (igual ao site) */
function listaProdutos(copia) {
  const dados = Dados.monta(copia.produtos, copia.config, 'copia', '');
  if (!dados) return { itens: [], whatsapp: Dados.WA_PADRAO, regras: null };
  const datas = new Map(copia.produtos.map(p => [p.id, p.atualizado_em]));
  const vistos = new Set(), itens = [];
  for (const r of dados.pagina.items) {
    const k = Produto.chave(r);
    if (vistos.has(k)) continue;
    vistos.add(k);
    const i = Produto.item(r, { fichas: FICHAS, regras: dados.regras });
    i.data = dia(datas.get(i.id));
    itens.push(i);
  }
  return { itens, whatsapp: dados.pagina.wa, regras: dados.regras };
}

/* foto: arquivo do site (img/…) ou, enquanto a cópia não baixou, o endereço no Supabase */
const fonte = (img, base = '') => (/^https:/.test(img) ? img : `${base}/${img}`);
const imagemDaPrevia = i => { const m = /^img\/([0-9a-f]{32})\.webp$/.exec(i.img || ''); return m ? `img/compartilhar/${m[1]}.jpg` : ''; };

/* outros produtos do mesmo tipo, com preço parecido */
const parecidos = (i, itens, n = 4) => itens.filter(x => x.id !== i.id && x.cat === i.cat && x.img && x.name !== i.name)
  .sort((a, b) => Math.abs(a.price - i.price) - Math.abs(b.price - i.price) || (a.id < b.id ? -1 : 1)).slice(0, n);

function dadosParaGoogle(i, imagem) {
  const url = Produto.link(i), nome = Produto.nomeCompleto(i);
  const produto = {
    '@type': 'Product', '@id': url + '#produto', name: nome, sku: Produto.codigo(i.id), url,
    category: i.catLabel,
    description: [nome, i.ram, i.is5g ? '5G' : '', ...i.desc.slice(0, 4)].filter(Boolean).join('. ').slice(0, 900),
    offers: {
      '@type': 'Offer', url, price: (i.price / 100).toFixed(2), priceCurrency: 'BRL',
      seller: { '@type': 'MobilePhoneStore', '@id': SITE + '/#loja', name: 'Lojão do Queima' }
    }
  };
  if (i.img) produto.image = [...new Set([fonte(i.img, SITE), `${SITE}/${imagem}`])];
  if (i.brand !== 'Outras') produto.brand = { '@type': 'Brand', name: i.brand };
  if (i.facts) produto.additionalProperty = i.facts.facts.map(([k, v]) => ({ '@type': 'PropertyValue', name: k, value: v }));
  return {
    '@context': 'https://schema.org', '@graph': [produto, {
      '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Catálogo', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: i.catLabel, item: `${SITE}/#${i.cat}` },
        { '@type': 'ListItem', position: 3, name: nome, item: url }
      ]
    }]
  };
}

const ICONES = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-wa" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></symbol><symbol id="i-comp" viewBox="0 0 24 24"><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol><symbol id="i-arr" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></symbol><symbol id="i-phone" viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 18.6h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></symbol></svg>`;
const SEM_FOTO = '<div class="ph"><svg><use href="#i-phone"/></svg><span>Foto em breve</span></div>';

function pagina(i, itens, { whatsapp, imagem, v }) {
  const nome = Produto.nomeCompleto(i), url = Produto.link(i);
  const espec = [i.ram, i.is5g ? '5G' : '', i.nfc ? 'NFC' : ''].filter(Boolean).join(', ');
  const descricao = `${nome}${espec ? ' (' + espec + ')' : ''}: veja o preço à vista e as parcelas no cartão e no crediário. Peça seu orçamento pelo WhatsApp. Lojão do Queima, Palmeira (PR).`;
  const outros = parecidos(i, itens);
  const wa = 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(Produto.waTexto(i));
  const previa = `${SITE}/${imagem}`;
  const ficha = Produto.fichaHtml(i, 'h2'), destaques = Produto.destaquesHtml(i, 'h2');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(nome)} em Palmeira (PR) | Lojão do Queima</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Lojão do Queima">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(nome)} | Lojão do Queima">
<meta property="og:description" content="${esc([espec, 'Veja o preço e as parcelas. Orçamento pelo WhatsApp.'].filter(Boolean).join(' · '))}">
<meta property="og:image" content="${previa}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(nome)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#08080a">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700;800;900&amp;family=Inter:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="/css/produto.css?v=${v.css}">
<script type="application/ld+json">${jsonSeguro(dadosParaGoogle(i, imagem))}</script>
<script defer src="/config.js"></script><script defer src="/js/regras.js"></script><script defer src="/js/produto.js?v=${v.produto}"></script><script defer src="/js/estatisticas.js"></script><script defer src="/js/pagina-produto.js?v=${v.pagina}"></script>
</head><body data-id="${esc(i.id)}">
${ICONES}
<header class="topo"><a href="/" aria-label="Lojão do Queima, catálogo"><img src="/${LOGO}" width="249" height="150" alt="Lojão do Queima · Lojas Grupo DC"></a><a class="btn-o sm" href="/#${i.cat}">Ver todos os ${esc(i.catLabel.toLowerCase())}<svg><use href="#i-arr"/></svg></a></header>
<main>
<article class="prod">
<div class="foto">${i.img ? `<img src="${esc(fonte(i.img))}" alt="${esc(nome)}" fetchpriority="high">` : SEM_FOTO}</div>
<div class="info">
<div><span class="marca">${esc(i.brand === 'Outras' ? i.catLabel : i.brand)}</span>
<h1 id="nome">${esc(i.name)}</h1></div>
<div class="chips" id="chips">${Produto.chipsHtml(i)}</div>
<p class="aviso" id="aviso" role="status" hidden></p>
<div class="payt" id="pagamento">${Produto.pagamentoHtml(i)}</div>
<p class="nota" id="nota">Simulação. Confirme as condições e os valores finais na loja.</p>
<div class="acoes"><a class="btn" id="wa" href="${esc(wa)}" data-pid="${esc(i.id)}" target="_blank" rel="noopener"><svg><use href="#i-wa"/></svg><span>Pedir orçamento<i> pelo WhatsApp</i></span></a>
<button class="btn-o" id="comp" type="button"><svg><use href="#i-comp"/></svg><span aria-live="polite">Compartilhar</span></button></div>
${ficha ? `<section id="ficha">${ficha}</section>` : ''}
<section id="destaques"${destaques ? '' : ' hidden'}>${destaques}</section>
</div>
</article>
${outros.length ? `<section class="outros"><h2>Veja também</h2><ul>${outros.map(o => `<li><a href="${Produto.caminho(o)}"><span class="mini"><img src="${esc(fonte(o.img))}" alt="" loading="lazy"></span><b>${esc(o.name)}</b><small>${esc([o.storage, o.is5g ? '5G' : ''].filter(Boolean).join(' · ') || o.brand)}</small></a></li>`).join('')}</ul></section>` : ''}
</main>
<footer><p>Lojão do Queima · Lojas Grupo DC, desde 2009, em Palmeira (PR).</p><p>As imagens podem não representar todas as cores ou versões. Consulte disponibilidade, cores e condições com a loja.</p><p><a href="/">Ver o catálogo completo</a></p></footer>
</body></html>
`;
}

function mapaDoSite(itens) {
  const ultima = itens.map(i => i.data).filter(Boolean).sort().pop() || '';
  const linha = (loc, data) => `<url><loc>${loc}</loc>${data ? `<lastmod>${data}</lastmod>` : ''}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[linha(SITE + '/', ultima), ...itens.map(i => linha(Produto.link(i), i.data))].join('\n')}\n</urlset>\n`;
}

/* imagem da prévia (1200×630): a foto do aparelho no meio, ela mesma desfocada no fundo e o logo no canto */
async function criaImagem(sharp, foto, logo, destino) {
  const L = 1200, A = 630, H = 598;
  const fundo = await sharp(foto).resize(L, A, { fit: 'cover' }).blur(38).modulate({ brightness: 0.42, saturation: 1.25 }).toBuffer();
  const meio = await sharp(foto).resize({ height: H, width: 760, fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = meio.info;
  const cantos = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="30" ry="30"/></svg>`);
  const recorte = await sharp(meio.data).composite([{ input: cantos, blend: 'dest-in' }]).png().toBuffer();
  await sharp(fundo).composite([
    { input: recorte, left: Math.round((L - w) / 2), top: Math.round((A - h) / 2) },
    { input: logo, left: 36, top: A - 150 - 30 }
  ]).flatten({ background: '#08080a' }).jpeg({ quality: 80, mozjpeg: true }).toFile(destino);
}

module.exports = { listaProdutos, pagina, mapaDoSite, dadosParaGoogle, parecidos, imagemDaPrevia, GENERICA };

async function principal() {
  const raiz = path.join(__dirname, '..');
  const copia = JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo.json'), 'utf8'));
  const { itens, whatsapp } = listaProdutos(copia);
  if (itens.length < NO_MINIMO) { console.log(`Só ${itens.length} produtos no catalogo.json: as páginas ficam como estão.`); return; }

  /* imagens das prévias: cria só as que faltam e apaga as que ninguém usa mais */
  let sharp = null;
  try { sharp = require('sharp'); } catch (e) { console.log('Sem o "sharp": imagens novas de prévia ficam para depois.'); }
  const pastaImg = path.join(raiz, 'img', 'compartilhar');
  fs.mkdirSync(pastaImg, { recursive: true });
  const logo = fs.readFileSync(path.join(raiz, LOGO));
  const usadas = new Set();
  let novas = 0;
  for (const i of itens) {
    const rel = imagemDaPrevia(i);
    if (!rel) continue;
    usadas.add(path.basename(rel));
    const destino = path.join(raiz, rel), foto = path.join(raiz, i.img);
    if (fs.existsSync(destino) || !sharp || !fs.existsSync(foto)) continue;
    try { await criaImagem(sharp, foto, logo, destino); novas++; } catch (e) { fs.rmSync(destino, { force: true }); console.log('Prévia não criada para', i.name, '-', e.message); }
  }
  for (const f of fs.readdirSync(pastaImg)) if (!usadas.has(f)) fs.rmSync(path.join(pastaImg, f));

  /* páginas */
  const v = { css: versao('css/produto.css'), produto: versao('js/produto.js'), pagina: versao('js/pagina-produto.js') };
  const pasta = path.join(raiz, 'produto');
  fs.mkdirSync(pasta, { recursive: true });
  const nomes = new Set();
  for (const i of itens) {
    const nome = Produto.slug(i), rel = imagemDaPrevia(i);
    nomes.add(nome);
    const imagem = rel && fs.existsSync(path.join(raiz, rel)) ? rel : GENERICA;
    fs.mkdirSync(path.join(pasta, nome), { recursive: true });
    fs.writeFileSync(path.join(pasta, nome, 'index.html'), pagina(i, itens, { whatsapp, imagem, v }));
  }
  for (const f of fs.readdirSync(pasta)) if (!nomes.has(f)) fs.rmSync(path.join(pasta, f), { recursive: true });
  fs.writeFileSync(path.join(raiz, 'sitemap.xml'), mapaDoSite(itens));
  console.log(`${nomes.size} páginas de produto, ${novas} imagens novas de prévia, sitemap.xml pronto.`);
}

if (require.main === module) principal().catch(e => { console.error('Páginas falharam:', e.message); process.exit(1); });
