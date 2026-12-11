const test = require('node:test');
const assert = require('node:assert/strict');
const { criaEstat, origem } = require('../js/estatisticas.js');

const memoria = (ini = {}) => { const m = new Map(Object.entries(ini)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const cfg = { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'k' };

test('origem da visita', () => {
  assert.equal(origem('', '?utm_source=whatsapp'), 'whatsapp');
  assert.equal(origem('https://l.instagram.com/', ''), 'instagram');
  assert.equal(origem('https://www.google.com/', ''), 'google');
  assert.equal(origem('https://smartphones.grupolojaodoqueima.com.br/x', '', 'smartphones.grupolojaodoqueima.com.br'), 'direto');
  assert.equal(origem('', ''), 'direto');
});

test('visita, aparelho aberto uma vez só por visita, pedido no WhatsApp e envio em lote', () => {
  const enviados = [];
  const e = criaEstat({ fetch: (url, op) => { enviados.push({ url, corpo: JSON.parse(op.body) }); return Promise.resolve(); }, storage: memoria(), cfg, ambiente: { celular: true } });
  e.iniciar({ fundo: 'obsidian-flow' });
  e.evento('produto', 'id-1', null, { umaVez: true });
  e.evento('produto', 'id-1', null, { umaVez: true });
  e.evento('whatsapp', 'id-1', { produto: 'id-1' });
  assert.equal(e.pendentes, 3);
  e.enviar();
  assert.equal(enviados.length, 1);
  assert.ok(enviados[0].url.endsWith('/rest/v1/rpc/cel_registrar_eventos'));
  const lote = enviados[0].corpo.lote;
  assert.deepEqual(lote.map(x => x.tipo), ['visita', 'produto', 'whatsapp']);
  assert.equal(lote[0].detalhe.dispositivo, 'celular');
  assert.equal(lote[0].detalhe.fundo, 'obsidian-flow');
  assert.ok(lote.every(x => x.visitante === lote[0].visitante && x.visita === lote[0].visita));
});

test('aparelho do dono não é contado', () => {
  const enviados = [];
  const e = criaEstat({ fetch: () => { enviados.push(1); return Promise.resolve(); }, storage: memoria({ cat_dono: '1' }), cfg });
  e.iniciar();
  e.evento('produto', 'x');
  e.enviar();
  assert.equal(enviados.length, 0);
});

test('depois de meia hora parada começa uma visita nova e a visita é registrada de novo', () => {
  let t = 1e12;
  const st = memoria();
  const e = criaEstat({ fetch: () => Promise.resolve(), storage: st, cfg, agora: () => t });
  e.iniciar();
  const v1 = JSON.parse(st.getItem('cel_visita')).id;
  t += 31 * 60 * 1000;
  e.evento('produto', 'x');
  const v2 = JSON.parse(st.getItem('cel_visita')).id;
  assert.notEqual(v1, v2);
  assert.equal(e.pendentes, 3);
});

test('sem Supabase configurado nada sai do navegador', () => {
  let chamou = false;
  const e = criaEstat({ fetch: () => { chamou = true; }, storage: memoria(), cfg: {} });
  e.iniciar();
  e.enviar();
  assert.equal(chamou, false);
  assert.equal(e.pendentes, 0);
});
