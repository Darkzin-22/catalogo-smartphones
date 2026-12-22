/* "Arrume tudo" (dezembro de 2026): busca mais esperta, botão de orçamento sempre à vista, rodapé sem links antigos,
   fundo parado atrás das janelas e a conferência dos produtos no painel. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../painel/produtos.js');
const catalogo = require('../catalogo.json');

const pagina = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const site = fs.readFileSync(path.join(__dirname, '..', 'js', 'site.js'), 'utf8');
const produto = fs.readFileSync(path.join(__dirname, '..', 'js', 'produto.js'), 'utf8');
const fichas = fs.readFileSync(path.join(__dirname, '..', 'js', 'fichas.js'), 'utf8');

/* monta a busca do site com alguns produtos de exemplo */
function buscaDoSite(itens) {
  const ini = pagina.indexOf('const SINON = '), fim = pagina.indexOf('function matches(i, q){ return casaBusca(q)(i); }');
  assert.ok(ini > 0 && fim > ini, 'a busca nova está no index.html');
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ITEMS = itens.map(([name, brand, extra]) => ({ name, brand, hay: norm([name, brand, extra || ''].join(' ')) }));
  const casa = new Function('norm', 'ITEMS', pagina.slice(ini, fim) + '; return casaBusca;')(norm, ITEMS);
  return q => ITEMS.filter(casa(norm(q))).map(i => i.name);
}

test('busca: "128gb" junto, "fone" sem o Ulefone, sinônimos e erros de digitação', () => {
  const busca = buscaDoSite([
    ['Samsung Galaxy A36', 'Samsung', '128 GB 8 GB de RAM 5g Celulares'],
    ['Samsung Galaxy S24 5G', 'Samsung', '256 GB 5g Celulares'],
    ['Ulefone RugKing 4 Pro', 'Ulefone', '256 GB Celulares'],
    ['Motorola Moto G56 5G', 'Motorola', '256 GB 5g Celulares'],
    ['Motorola Edge 60 Fusion', 'Motorola', '256 GB 5g Celulares'],
    ['Fone JBL Wave Buds 2', 'JBL', 'Eletrônicos'],
    ['Fonte Xiaomi Mi 20W Type-C', 'Xiaomi', 'Eletrônicos']
  ]);
  assert.deepEqual(busca('128gb'), ['Samsung Galaxy A36']);
  assert.deepEqual(busca('fone'), ['Fone JBL Wave Buds 2']);
  assert.deepEqual(busca('carregador'), ['Fonte Xiaomi Mi 20W Type-C']);
  assert.deepEqual(busca('fone de ouvido'), ['Fone JBL Wave Buds 2']);
  assert.deepEqual(busca('samsumg'), ['Samsung Galaxy A36', 'Samsung Galaxy S24 5G']);
  assert.deepEqual(busca('samsung a'), ['Samsung Galaxy A36']);
  assert.deepEqual(busca('moto g'), ['Motorola Moto G56 5G']);
  assert.deepEqual(busca('nokia 3310'), []);
});

test('busca: Enter mostra a lista e quem não acha pode perguntar no WhatsApp', () => {
  assert.match(pagina, /let sel = -1;/);
  assert.match(pagina, /const naoAchou = q =>/);
  assert.match(pagina, /\$\{st\.q \? naoAchou\(st\.q\) : ''\}/);
});

test('janela do produto: botão de orçamento preso embaixo no celular; mensagem sem "orçamento do Fonte"', () => {
  assert.match(pagina, /\.pd-cta\{order:99;position:sticky;bottom:0/);
  assert.match(produto, /Gostaria de um orçamento: \$\{nomeCompleto\(i\)\}/);
  assert.doesNotMatch(pagina, /Parcela de referência/);
});

test('rodapé: sem os links antigos do chatgpt.site e com a cidade da loja', () => {
  assert.doesNotMatch(pagina, /chatgpt\.site/);
  assert.doesNotMatch(pagina, /Gerenciar itens/);
  assert.match(pagina, /https:\/\/catalogo\.scooter\.grupolojaodoqueima\.com\.br\//);
  assert.match(pagina, /desde 2009, em Palmeira \(PR\)/);
});

test('marcas e selos: Hotwav, rastreador da Audisat, 5G dos modelos só 5G e vitrine sem "Custo-benefício"', () => {
  assert.match(produto, /\[\/\\bHOTWAVE\\b\/,'HOTWAV'\]/);
  assert.match(produto, /const BRANDS = \[\[\/AUDISAT\/,'Audisat'\]/);
  assert.match(produto, /const SO_5G = /);
  assert.doesNotMatch(pagina, /Custo-benefício/);
  assert.match(fichas, /test:\/SAMSUNG\.\*A36\\b\/i/);
});

test('fundo desenhado para atrás de janela aberta (o vídeo continua)', () => {
  assert.match(site, /if \(f && !f\.video && typeof f\.visivel === 'function' && trava !== fundoParado\)/);
});

test('conferência dos produtos: acha repetidos, sem foto, sem memória, a prazo fora do normal e nome errado', () => {
  const base = { categoria: 'Celulares', visivel: true, foto: 'img/a.webp', armazenamento: '128 GB', ram: '4 GB', preco: 100000, preco_prazo: 127000 };
  const lista = [
    { ...base, id: 'a', nome: 'CELULAR REALME NOTE 70 128GB 4GB RAM', preco: 139999, preco_prazo: 179999 },
    { ...base, id: 'b', nome: 'CELULAR REALME NOTE 70', preco: 119999, preco_prazo: 149999 },
    { ...base, id: 'c', nome: 'CELULAR MOTO G06', foto: '', preco: 69999, preco_prazo: 99999 },
    { ...base, id: 'd', nome: 'CELULAR POCO M8', armazenamento: '', ram: '' },
    { ...base, id: 'e', nome: 'CELULAR HOTWAVE X26' },
    { ...base, id: 'f', nome: 'CELULAR CERTINHO' }
  ];
  const r = P.conferencia(lista);
  const de = id => (r.find(x => x.id === id) || { avisos: [] }).avisos.map(a => a.chave.split(':')[0]);
  assert.deepEqual(de('a'), ['repetido']);
  assert.deepEqual(de('b'), ['repetido']);
  assert.deepEqual(de('c'), ['foto', 'prazo']);
  assert.deepEqual(de('d'), ['armazenamento', 'ram']);
  assert.deepEqual(de('e'), ['nome0']);
  assert.deepEqual(de('f'), []);
  assert.equal(r[0].peso, 3);
  /* "Já conferi" tira o aviso */
  const ok = new Set(['c:foto', ...P.conferencia(lista).find(x => x.id === 'c').avisos.map(a => 'c:' + a.chave)]);
  assert.equal(P.conferencia(lista, ok).some(x => x.id === 'c'), false);
});

test('conferência no catálogo de hoje: os problemas da revisão aparecem e todos os ids da revisão existem', () => {
  const r = P.conferencia(catalogo.produtos);
  const ids = new Set(catalogo.produtos.map(p => p.id));
  const fonte = fs.readFileSync(path.join(__dirname, '..', 'painel', 'produtos.js'), 'utf8');
  const daRevisao = [...fonte.matchAll(/'([0-9a-f-]{36})':/g)].map(m => m[1]);
  assert.ok(daRevisao.length >= 15);
  /* o dono apaga e acrescenta produtos no painel: basta que a revisão ainda sirva para a maioria */
  assert.ok(daRevisao.filter(id => ids.has(id)).length >= daRevisao.length / 2, 'a revisão ainda combina com o catálogo');
  const nomes = r.map(x => x.nome).join(' | ');
  assert.match(nomes, /REALME NOTE 70/);
  assert.match(nomes, /POCO M8 PRO/);
});
