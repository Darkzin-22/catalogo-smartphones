/* Testes da lógica do painel (contas das parcelas, formulário, vitrine, ajustes, rankings e cópia diária). */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../painel/produtos.js');
const A = require('../painel/ajustes.js');
const V = require('../painel/visualizacoes.js');
const I = require('../painel/imagem.js');
const C = require('../ferramentas/copia-catalogo.js');
const catalogo = require('../catalogo.json');

const CFG = catalogo.config;

test('prévia: celular acima de R$ 1.200,00 tem 10x sem juros, 21x no cartão e 18x no crediário', () => {
  const r = P.previa('1.500,00', '1.890,00', 'Celulares', CFG);
  assert.equal(r.ok, true);
  assert.deepEqual(r.pagamentos.semJuros, { n: 10, v: 15000, total: 150000 });
  assert.deepEqual(r.pagamentos.card, { n: 21, v: 8700, total: 182700 });
  assert.equal(r.pagamentos.cred.n, 18);
  assert.equal(r.pagamentos.cred.v, 10500);
  assert.equal(r.linhas.find(l => l.chave === 'cartao').texto, '21x de R$ 87,00');
});

test('prévia: R$ 1.200,00 exatos e produtos que não são celular não têm sem juros', () => {
  assert.equal(P.previa('1.200,00', '', 'Celulares', CFG).pagamentos.semJuros, undefined);
  assert.equal(P.previa('1.200,01', '', 'Celulares', CFG).pagamentos.semJuros.n, 10);
  assert.equal(P.previa('5.000,00', '6.000,00', 'Notebooks', CFG).pagamentos.semJuros, undefined);
  assert.equal(P.previa('5.000,00', '6.000,00', 'Notebooks', CFG).pagamentos.cred.n, 18);
});

test('prévia: preço inválido dá erro; a prazo vazio só tira o crediário', () => {
  assert.equal(P.previa('abc', '', 'Celulares', CFG).ok, false);
  assert.equal(P.previa('1.000,00', 'xyz', 'Celulares', CFG).ok, false);
  const r = P.previa('1.000,00', '', 'Celulares', CFG);
  assert.equal(r.ok, true);
  assert.equal(r.pagamentos.cred, undefined);
});

test('prévia segue os números mudados no painel', () => {
  const r = P.previa('2.000,00', '2.400,00', 'Celulares', { ...CFG, parcelas_cartao: 12, parcelas_prazo: 24, sem_juros_parcelas: 6, sem_juros_minimo: 300000 });
  assert.equal(r.pagamentos.card.n, 12);
  assert.equal(r.pagamentos.cred.n, 24);
  assert.equal(r.pagamentos.semJuros, undefined);
});

test('formulário vira uma linha válida para o banco', () => {
  const linha = P.lerFormulario({ nome: '  Galaxy   A36  ', categoria: 'Celulares', preco: '2.699,99', preco_prazo: '', armazenamento: '128 GB', ram: '6 GB', descricao: 'a\r\nb', visivel: true, novidade: false }, { id: 'x1', ordem: 30, foto: 'img/0123456789abcdef0123456789abcdef.webp' });
  assert.deepEqual(linha, { id: 'x1', nome: 'Galaxy A36', categoria: 'Celulares', ordem: 30, visivel: true, novidade: false, preco: 269999, preco_prazo: null, armazenamento: '128 GB', ram: '6 GB', descricao: 'a\nb', foto: 'img/0123456789abcdef0123456789abcdef.webp' });
  assert.equal(P.lerFormulario({ nome: 'x', categoria: 'Outra', preco: '1' }, { id: 'y' }).categoria, 'Celulares');
});

test('vitrine: liga, desliga e respeita o limite de 12', () => {
  assert.deepEqual(P.mudaVitrine(['a', 'b'], 'c', true), ['a', 'b', 'c']);
  assert.deepEqual(P.mudaVitrine(['a', 'b'], 'a', false), ['b']);
  const cheia = Array.from({ length: 12 }, (_, i) => 'p' + i);
  assert.equal(P.mudaVitrine(cheia, 'novo', true), null);
  assert.deepEqual(P.mudaVitrine(cheia, 'p3', true), [...cheia.filter(x => x !== 'p3'), 'p3']);
});

test('busca ignora acentos e maiúsculas; ordem troca só com o vizinho da categoria', () => {
  const lista = [{ id: '1', nome: 'CELULAR APPLE IPHONE 17', categoria: 'Celulares', ordem: 0 }, { id: '2', nome: 'Fone Bluetooth', categoria: 'Eletrônicos', ordem: 10 }, { id: '3', nome: 'Xiaomi Redmi', categoria: 'Celulares', ordem: 20 }];
  assert.deepEqual(P.busca(lista, 'iphone', '').map(p => p.id), ['1']);
  assert.deepEqual(P.busca(lista, '', 'Eletrônicos').map(p => p.id), ['2']);
  assert.deepEqual(P.trocaVizinho(lista, '1', 1).map(p => [p.id, p.ordem]).sort(), [['1', 20], ['3', 0]]);
  assert.deepEqual(P.trocaVizinho(lista, '1', -1), []);
  assert.equal(P.ordemNoFim('Celulares', lista), 30);
  assert.match(P.idNovo(), /^[A-Za-z0-9-]{1,80}$/);
});

test('ajustes: lê taxa, parcelas e WhatsApp; recusa valores estranhos', () => {
  const ok = A.lerAjustes({ taxa: '17,90', parcelas_cartao: '21', parcelas_prazo: '18', sem_juros_parcelas: '10', sem_juros_minimo: '1.200,00', whatsapp: '55 42 9825-4273' });
  assert.deepEqual(ok, { ok: true, dados: { taxa_cartao: 0.179, parcelas_cartao: 21, parcelas_prazo: 18, sem_juros_parcelas: 10, sem_juros_minimo: 120000, whatsapp: '554298254273' } });
  assert.equal(A.lerAjustes({ ...ok.dados, taxa: '120', sem_juros_minimo: '1.200,00' }).ok, false);
  assert.equal(A.lerAjustes({ taxa: '17,9', parcelas_cartao: '0', parcelas_prazo: '18', sem_juros_parcelas: '10', sem_juros_minimo: '1.200,00', whatsapp: '554298254273' }).ok, false);
  assert.equal(A.lerAjustes({ taxa: '17,9', parcelas_cartao: '21', parcelas_prazo: '18', sem_juros_parcelas: '0', sem_juros_minimo: '1.200,00', whatsapp: '554298254273' }).dados.sem_juros_parcelas, 0);
  assert.equal(A.lerAjustes({ taxa: '17,9', parcelas_cartao: '21', parcelas_prazo: '18', sem_juros_parcelas: '10', sem_juros_minimo: '1.200,00', whatsapp: '123' }).ok, false);
  assert.deepEqual(A.moveNaLista(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(A.moveNaLista(['a', 'b'], 0, -1), ['a', 'b']);
});

test('visualizações: rankings juntam nome e foto e ordenam por pedidos e vistas', () => {
  const produtos = [{ id: 'a', nome: 'A', foto: 'img/0123456789abcdef0123456789abcdef.webp' }, { id: 'b', nome: 'B', foto: '' }];
  const r = V.rankings([{ id: 'a', vistas: 10, pessoas: 8, pedidos: 1 }, { id: 'b', vistas: 4, pessoas: 4, pedidos: 3 }, { id: 'z', vistas: 1, pessoas: 1, pedidos: 0 }, { id: 5 }], produtos);
  assert.deepEqual(r.vistos.map(i => i.id), ['a', 'b', 'z']);
  assert.deepEqual(r.pedidos.map(i => i.id), ['b', 'a']);
  assert.equal(r.vistos[2].nome, 'Produto apagado');
  const SUPA = 'https://fntmadcezfzfgjusfsns.supabase.co';
  assert.equal(V.fotoSegura('img/0123456789abcdef0123456789abcdef.webp', SUPA), '../img/0123456789abcdef0123456789abcdef.webp');
  assert.equal(V.fotoSegura(SUPA + '/storage/v1/object/public/fotos/celulares/x/1.webp', SUPA), SUPA + '/storage/v1/object/public/fotos/celulares/x/1.webp');
  assert.equal(V.fotoSegura('javascript:alert(1)', SUPA), null);
  assert.equal(V.fotoSegura('https://outro.site/x.webp', SUPA), null);
});

test('caminho da foto nova fica dentro de celulares/ e passa na regra do banco', () => {
  const c = I.caminhoFoto('7e4b88f7-91da-49a8-a3ac-e7ee8277bd29', 1765450000123, 'image/webp');
  assert.equal(c, 'celulares/7e4b88f7-91da-49a8-a3ac-e7ee8277bd29/1765450000123.webp');
  assert.match('https://fntmadcezfzfgjusfsns.supabase.co/storage/v1/object/public/fotos/' + c, /^https:\/\/[a-z0-9]{20}\.supabase\.co\/storage\/v1\/object\/public\/fotos\/celulares\/[A-Za-z0-9_/-]+\.(webp|png|jpe?g)$/);
  assert.equal(I.caminhoFoto('../../x', 1, 'image/png'), 'celulares/x/1.png');
});

test('cópia diária: monta o catalogo.json e troca fotos baixadas pelo arquivo local', () => {
  const SUPA = 'https://fntmadcezfzfgjusfsns.supabase.co';
  const url = SUPA + '/storage/v1/object/public/fotos/celulares/a/1.webp';
  assert.equal(C.fotoDoSupabase(url, SUPA), true);
  assert.equal(C.fotoDoSupabase(SUPA + '/storage/v1/object/public/fotos/produtos/a/1.webp', SUPA), false);
  assert.match(C.nomeLocal(Buffer.from('x')), /^img\/[0-9a-f]{32}\.webp$/);
  const copia = C.montaCopia([{ id: 'b', ordem: 20, visivel: true, preco: 100, foto: url }, { id: 'a', ordem: 10, visivel: true, preco: 200, foto: '' }, { id: 'c', visivel: false }], { taxa_cartao: '0.179', vitrine: ['a'], id: 1 }, new Map([[url, 'img/0123456789abcdef0123456789abcdef.webp']]));
  assert.deepEqual(copia.produtos.map(p => p.id), ['a', 'b']);
  assert.equal(copia.produtos[1].foto, 'img/0123456789abcdef0123456789abcdef.webp');
  assert.equal(copia.config.taxa_cartao, 0.179);
  assert.equal(copia.config.id, undefined);
  assert.deepEqual(C.leConfigJs("supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_k'"), { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'sb_publishable_k' });
});

test('catalogo.json tem os produtos com preços, a vitrine e o WhatsApp da loja', () => {
  assert.ok(catalogo.produtos.length >= 50, 'só ' + catalogo.produtos.length + ' produtos');
  assert.ok(catalogo.produtos.every(p => Number.isSafeInteger(p.preco) && p.preco > 0));
  assert.ok(catalogo.config.vitrine.length >= 1 && catalogo.config.vitrine.length <= 12);
  assert.equal(catalogo.config.whatsapp, '554298254273');
});
