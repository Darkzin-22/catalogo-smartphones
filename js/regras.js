/* Regras de preço do catálogo de celulares, usadas pelo site, pelo painel e pelos testes. Valores em centavos.
   Cartão: o valor à vista em até 21x com a taxa da maquininha (17,90%): total no cartão = à vista ÷ (1 − taxa).
   Crediário (a prazo): o valor a prazo dividido em até 18x.
   Sem juros: celulares acima de R$ 1.200,00 podem pagar o valor à vista em até 10x, sem juros e sem acréscimos.
   Os números ficam no banco (tabela cel_config) e podem ser mudados no painel; aqui estão os padrões. */
(function (raiz) {
  const PADRAO = Object.freeze({
    taxa_cartao: 0.179,
    parcelas_cartao: 21,
    parcelas_prazo: 18,
    sem_juros_parcelas: 10,
    sem_juros_minimo: 120000
  });

  const inteiro = (v, min, max, padrao) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= min && n <= max ? n : padrao;
  };

  /* aceita só números que fazem sentido; o que vier estranho volta para o padrão */
  function normalizaConfig(cfg) {
    const c = cfg || {};
    const taxa = Number(c.taxa_cartao);
    return {
      taxa_cartao: Number.isFinite(taxa) && taxa >= 0 && taxa < 1 ? taxa : PADRAO.taxa_cartao,
      parcelas_cartao: inteiro(c.parcelas_cartao, 1, 48, PADRAO.parcelas_cartao),
      parcelas_prazo: inteiro(c.parcelas_prazo, 1, 48, PADRAO.parcelas_prazo),
      sem_juros_parcelas: inteiro(c.sem_juros_parcelas, 0, 24, PADRAO.sem_juros_parcelas),
      sem_juros_minimo: inteiro(c.sem_juros_minimo, 0, 100000000, PADRAO.sem_juros_minimo)
    };
  }

  const parcelaCartao = (preco, taxa = PADRAO.taxa_cartao, n = PADRAO.parcelas_cartao) => Math.round(preco / (1 - taxa) / n);
  const parcelaPrazo = (prazo, n = PADRAO.parcelas_prazo) => Math.round(prazo / n);
  /* sem acréscimos: a soma das parcelas nunca passa do valor à vista */
  const parcelaSemJuros = (preco, n = PADRAO.sem_juros_parcelas) => Math.floor(preco / n);

  function temSemJuros(preco, celular, cfg) {
    const c = normalizaConfig(cfg);
    return !!celular && c.sem_juros_parcelas > 1 && Number.isSafeInteger(preco) && preco > c.sem_juros_minimo;
  }

  /* condições de pagamento de um produto, no formato que a página desenha */
  function pagamentos({ preco, prazo, celular }, cfg) {
    const c = normalizaConfig(cfg);
    const out = {};
    if (Number.isSafeInteger(preco) && preco > 0) {
      const v = parcelaCartao(preco, c.taxa_cartao, c.parcelas_cartao);
      if (v > 0) out.card = { n: c.parcelas_cartao, v, total: v * c.parcelas_cartao };
      if (temSemJuros(preco, celular, c)) {
        const s = parcelaSemJuros(preco, c.sem_juros_parcelas);
        out.semJuros = { n: c.sem_juros_parcelas, v: s, total: s * c.sem_juros_parcelas };
      }
    }
    if (Number.isSafeInteger(prazo) && prazo >= c.parcelas_prazo) {
      out.cred = { n: c.parcelas_prazo, v: parcelaPrazo(prazo, c.parcelas_prazo), total: prazo };
      if (!celular) out.cred.ref = prazo % c.parcelas_prazo !== 0;
    }
    return out;
  }

  /* "R$ 1.299,99", "1299,99" ou "1299" viram centavos; o que não for preço vira null */
  function paraCentavos(texto) {
    const t = String(texto ?? '').replace(/R\$/i, '').replace(/\s/g, '');
    if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return null;
    const centavos = Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100);
    return centavos > 0 && Number.isSafeInteger(centavos) ? centavos : null;
  }

  const centavosParaTexto = c => (Number.isSafeInteger(c) && c > 0 ? (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
  const brl = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const taxaTexto = t => (Math.round(t * 10000) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';

  function slug(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  const Regras = { PADRAO, normalizaConfig, parcelaCartao, parcelaPrazo, parcelaSemJuros, temSemJuros, pagamentos, paraCentavos, centavosParaTexto, brl, taxaTexto, slug };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  if (raiz) raiz.Regras = Regras;
})(typeof window !== 'undefined' ? window : null);
