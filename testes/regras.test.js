const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/regras.js');
const CAT = require('./catalogo-artifact.json');

/* regras antigas da página (copiadas do catálogo antes do painel), para provar que o cartão não mudou */
function antigas(i) {
  const out = {};
  if (i.isPhone) {
    if (i.price > 0) { const p = Math.round(i.price * 1000 / (821 * 21)); if (p > 0) out.card = { n: 21, v: p, total: p * 21 }; }
    if (Number.isSafeInteger(i.term) && i.term >= 18) out.cred = { n: 18, v: Math.round(i.term / 18), total: i.term };
  } else {
    if (i.price > 0) { const p = Math.round(i.price * 13920 / 239999); if (p > 0) out.card = { n: 21, v: p, total: p * 21 }; }
  }
  return out;
}

test('cartão: 21x com 17,90% sobre o valor à vista (iguais às da página antiga)', () => {
  let diferentes = 0;
  for (const r of CAT.items) {
    const celular = r.category === 'Celulares';
    const novo = R.pagamentos({ preco: r.price, prazo: r.price_term, celular });
    const velho = antigas({ isPhone: celular, price: r.price, term: r.price_term });
    if (celular) assert.deepEqual(novo.card, velho.card, r.name);
    else if (Math.abs(novo.card.v - velho.card.v) > 1) diferentes++;
  }
  assert.equal(diferentes, 0);
});

test('exemplo à mão: R$ 2.399,99 no cartão = 21x de R$ 139,20', () => {
  assert.equal(R.parcelaCartao(239999), 13920);
  assert.equal(R.pagamentos({ preco: 239999, prazo: 299999, celular: true }).card.total, 13920 * 21);
});

test('a prazo: celulares em 18x, iguais às da página antiga', () => {
  for (const r of CAT.items.filter(r => r.category === 'Celulares')) {
    const novo = R.pagamentos({ preco: r.price, prazo: r.price_term, celular: true });
    assert.deepEqual(novo.cred, antigas({ isPhone: true, price: r.price, term: r.price_term }).cred, r.name);
  }
});

test('a prazo: demais produtos também em até 18x', () => {
  const p = R.pagamentos({ preco: 159999, prazo: 199999, celular: false });
  assert.equal(p.cred.n, 18);
  assert.equal(p.cred.v, Math.round(199999 / 18));
  assert.equal(p.cred.ref, true);
});

test('sem juros: só celulares acima de R$ 1.200,00, em 10x sem acréscimos', () => {
  assert.equal(R.pagamentos({ preco: 120000, prazo: 150000, celular: true }).semJuros, undefined, 'exatamente 1.200 não é acima');
  assert.deepEqual(R.pagamentos({ preco: 120001, prazo: 150000, celular: true }).semJuros, { n: 10, v: 12000, total: 120000 });
  assert.deepEqual(R.pagamentos({ preco: 239999, prazo: 299999, celular: true }).semJuros, { n: 10, v: 23999, total: 239990 });
  assert.equal(R.pagamentos({ preco: 529999, prazo: 689999, celular: false }).semJuros, undefined, 'notebook não entra');
  for (const r of CAT.items) {
    const s = R.pagamentos({ preco: r.price, prazo: r.price_term, celular: r.category === 'Celulares' }).semJuros;
    if (s) assert.ok(s.total <= r.price && r.price - s.total < 10, r.name);
  }
  const n = CAT.items.filter(r => r.category === 'Celulares' && R.pagamentos({ preco: r.price, celular: true }).semJuros).length;
  assert.equal(n, 64);
});

test('configuração vinda do painel muda as contas; valores estranhos voltam ao padrão', () => {
  const p = R.pagamentos({ preco: 300000, prazo: 360000, celular: true }, { parcelas_cartao: 12, taxa_cartao: 0.1, parcelas_prazo: 12, sem_juros_parcelas: 5, sem_juros_minimo: 200000 });
  assert.equal(p.card.n, 12);
  assert.equal(p.card.v, Math.round(300000 / 0.9 / 12));
  assert.equal(p.cred.v, 30000);
  assert.deepEqual(p.semJuros, { n: 5, v: 60000, total: 300000 });
  assert.deepEqual(R.normalizaConfig({ taxa_cartao: 2, parcelas_cartao: 0, parcelas_prazo: 'x', sem_juros_parcelas: 99, sem_juros_minimo: -1 }), R.PADRAO);
  assert.equal(R.pagamentos({ preco: 300000, celular: true }, { sem_juros_parcelas: 0 }).semJuros, undefined, '0 desliga o sem juros');
});

test('leitura de preço digitado', () => {
  assert.equal(R.paraCentavos('R$ 1.299,99'), 129999);
  assert.equal(R.paraCentavos('1299,9'), 129990);
  assert.equal(R.paraCentavos('1299'), 129900);
  assert.equal(R.paraCentavos('12,999'), null);
  assert.equal(R.paraCentavos('abc'), null);
  assert.equal(R.paraCentavos('0'), null);
  assert.equal(R.centavosParaTexto(129999), '1.299,99');
  assert.equal(R.brl(13920), 'R$ 139,20');
  assert.equal(R.taxaTexto(0.179), '17,90%');
});
