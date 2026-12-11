const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/dados.js');
const CAT = require('./catalogo-artifact.json');
const URLSB = 'https://fntmadcezfzfgjusfsns.supabase.co';
const cfg = { supabaseUrl: URLSB, supabaseKey: 'sb_publishable_x' };

const pagina = { ...CAT, items: CAT.items.map(i => ({ ...i, img: i.img ? i.img.replace(/^\/_blob\/([0-9a-f]{32})$/, 'img/$1.webp') : '' })) };
const linhas = D.paraLinhas(pagina, '2026-12-09T15:00:00Z');
const configBanco = { id: 1, fundo: 'silver-silk', fundo_cor: 'branco', fundo_intensidade: '0.80', fundo_velocidade: 1, vitrine: CAT.featured, whatsapp: '554298254273',
  taxa_cartao: '0.1790', parcelas_cartao: 21, parcelas_prazo: 18, sem_juros_parcelas: 10, sem_juros_minimo: 120000, atualizado_em: '2026-12-09T15:00:00Z' };

function falsoFetch(rotas) {
  const pedidos = [];
  const f = async (url, op) => {
    pedidos.push({ url, op });
    for (const [trecho, resp] of rotas) if (url.includes(trecho)) {
      if (resp instanceof Error) throw resp;
      if (typeof resp === 'function') return resp();
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(resp)) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  f.pedidos = pedidos;
  return f;
}

test('ida e volta: página → linhas do banco → página mantém todos os produtos, preços, fotos e textos', () => {
  const r = D.monta(linhas, configBanco, 'supabase', URLSB);
  assert.equal(r.pagina.items.length, 105);
  for (let k = 0; k < 105; k++) {
    const a = pagina.items[k], b = r.pagina.items[k];
    for (const campo of ['id', 'name', 'category', 'price', 'price_term', 'description', 'storage_info', 'ram_info', 'img']) assert.deepEqual(b[campo], a[campo] || (campo === 'img' ? '' : a[campo]), `${a.name} ${campo}`);
    assert.equal(!!b.nw, !!a.nw);
  }
  assert.deepEqual(r.pagina.featured, CAT.featured);
  assert.equal(r.pagina.stamp, '9 de dezembro de 2026');
  assert.equal(r.pagina.wa, '554298254273');
  assert.equal(r.regras.taxa_cartao, 0.179);
  assert.deepEqual(r.fundo, { id: 'silver-silk', cor: 'branco', intensidade: 0.8, velocidade: 1 });
});

test('foto de fora do site ou de outro projeto não entra na página', () => {
  assert.equal(D.fotoSegura('https://malicioso.com/a.webp', URLSB), '');
  assert.equal(D.fotoSegura('javascript:alert(1)', URLSB), '');
  assert.equal(D.fotoSegura('https://aaaaaaaaaaaaaaaaaaaa.supabase.co/storage/v1/object/public/fotos/celulares/x/1.webp', URLSB), '');
  assert.equal(D.fotoSegura(URLSB + '/storage/v1/object/public/fotos/produtos/x/1.webp', URLSB), '', 'só a pasta celulares');
  const ok = URLSB + '/storage/v1/object/public/fotos/celulares/moto-g86/1765000000000.webp';
  assert.equal(D.fotoSegura(ok, URLSB), ok);
  assert.equal(D.fotoSegura('img/28b6ad7cee948459374b468f563d42d2.webp', URLSB), 'img/28b6ad7cee948459374b468f563d42d2.webp');
});

test('produto escondido, sem preço ou de categoria estranha fica fora; vitrine só com ids que existem', () => {
  const l = [{ ...linhas[0], visivel: false }, { ...linhas[1], preco: 0 }, { ...linhas[2], categoria: 'Carros' }, ...linhas.slice(3)];
  const r = D.monta(l, { ...configBanco, vitrine: ['nao-existe', linhas[5].id] }, 'supabase', URLSB);
  assert.equal(r.pagina.items.length, 102);
  assert.deepEqual(r.pagina.featured, [linhas[5].id]);
  assert.equal(D.monta([], configBanco, 'supabase', URLSB), null);
});

test('ordem: segue a coluna ordem do banco', () => {
  const l = linhas.map((p, k) => ({ ...p, ordem: 1000 - k }));
  const r = D.monta(l, configBanco, 'supabase', URLSB);
  assert.equal(r.pagina.items[0].id, linhas[104].id);
});

test('carrega do Supabase quando ele responde', async () => {
  const f = falsoFetch([['cel_produtos', linhas], ['cel_config', [configBanco]]]);
  const r = await D.carregaCatalogo({ fetch: f, cfg });
  assert.equal(r.origem, 'supabase');
  assert.equal(r.pagina.items.length, 105);
  assert.ok(f.pedidos.every(p => p.op && p.op.headers.apikey === 'sb_publishable_x'));
  assert.ok(f.pedidos[0].url.includes('visivel=eq.true'));
});

test('Supabase fora do ar, sem tabelas ou vazio: usa a cópia catalogo.json', async () => {
  const copia = { config: configBanco, produtos: linhas };
  for (const sb of [new Error('rede'), { ok: false }, []]) {
    const rotas = sb && sb.ok === false ? [['catalogo.json', copia]] : [['cel_produtos', sb], ['cel_config', [configBanco]], ['catalogo.json', copia]];
    const r = await D.carregaCatalogo({ fetch: falsoFetch(rotas), cfg });
    assert.equal(r.origem, 'copia');
    assert.equal(r.pagina.items.length, 105);
  }
});

test('Supabase demorando: desiste no tempo limite e usa a cópia', async () => {
  const lento = () => new Promise(() => {});
  const r = await D.carregaCatalogo({ fetch: falsoFetch([['cel_produtos', lento], ['cel_config', lento], ['catalogo.json', { config: configBanco, produtos: linhas }]]), cfg, tempoLimite: 50 });
  assert.equal(r.origem, 'copia');
});

test('nada responde: devolve null e a página usa a lista embutida', async () => {
  const r = await D.carregaCatalogo({ fetch: falsoFetch([]), cfg });
  assert.equal(r, null);
  const e = D.doEmbutido(CAT);
  assert.equal(e.pagina.items.length, 105);
  assert.equal(e.fundo.id, 'original');
});

test('data por extenso no horário de Brasília', () => {
  assert.equal(D.dataPorExtenso('2026-12-11T02:00:00Z'), '10 de dezembro de 2026');
  assert.equal(D.dataPorExtenso('2026-12-11T03:00:00Z'), '11 de dezembro de 2026');
  assert.equal(D.dataPorExtenso('x'), '');
});
