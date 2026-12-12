/* Painel: números das parcelas (taxa da maquininha, 21x, 18x, 10x sem juros acima de R$ 1.200,00),
   WhatsApp da loja e a ordem dos destaques do topo do site (vitrine). */
(function (raiz) {
  const Regras = raiz && raiz.Regras ? raiz.Regras : require('../js/regras.js');

  /* lê os campos da tela e confere; devolve o que vai para o banco ou o erro */
  function lerAjustes(c) {
    const taxaTexto = String(c.taxa ?? '').replace('%', '').replace(/\s/g, '').replace(',', '.');
    const taxa = Number(taxaTexto);
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(taxaTexto) || !(taxa >= 0 && taxa < 100)) return { ok: false, erro: 'A taxa da maquininha precisa ser um número como 17,90.' };
    const inteiro = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
    const cartao = inteiro(c.parcelas_cartao, 1, 48);
    if (cartao == null) return { ok: false, erro: 'As parcelas do cartão precisam ser de 1 a 48.' };
    const prazo = inteiro(c.parcelas_prazo, 1, 48);
    if (prazo == null) return { ok: false, erro: 'As parcelas do crediário precisam ser de 1 a 48.' };
    const sj = inteiro(c.sem_juros_parcelas, 0, 24);
    if (sj == null) return { ok: false, erro: 'As parcelas sem juros precisam ser de 0 a 24 (0 desliga).' };
    const minimo = Regras.paraCentavos(c.sem_juros_minimo);
    if (minimo == null) return { ok: false, erro: 'Digite o valor mínimo do sem juros como 1.200,00.' };
    const wa = String(c.whatsapp ?? '').replace(/\D/g, '');
    if (!/^\d{12,13}$/.test(wa)) return { ok: false, erro: 'O WhatsApp precisa ter código do país e DDD, como 55 42 9825-4273.' };
    return {
      ok: true,
      dados: {
        taxa_cartao: Math.round(taxa * 100) / 10000,
        parcelas_cartao: cartao,
        parcelas_prazo: prazo,
        sem_juros_parcelas: sj,
        sem_juros_minimo: minimo,
        whatsapp: wa
      }
    };
  }

  function moveNaLista(lista, i, direcao) {
    const j = i + direcao;
    if (i < 0 || j < 0 || i >= lista.length || j >= lista.length) return lista.slice();
    const r = lista.slice();
    [r[i], r[j]] = [r[j], r[i]];
    return r;
  }

  const logica = { lerAjustes, moveNaLista };
  if (typeof module !== 'undefined' && module.exports) module.exports = logica;
  if (!raiz || !raiz.Painel) return;

  /* ---------- tela ---------- */
  const Painel = raiz.Painel;
  const esc = Painel.esc;
  const MAX = 12;
  const EXEMPLOS = [
    { nome: 'Celular de R$ 2.699,99 (a prazo R$ 3.399,99)', preco: 269999, prazo: 339999, celular: true },
    { nome: 'Celular de R$ 999,99 (a prazo R$ 1.299,99)', preco: 99999, prazo: 129999, celular: true },
    { nome: 'Fone de R$ 399,99 (a prazo R$ 499,99)', preco: 39999, prazo: 49999, celular: false }
  ];
  let config = null;
  let produtos = [];
  let vitrine = [];
  /* diz se há mudanças na tela que ainda não foram salvas (números das parcelas, WhatsApp ou ordem da vitrine) */
  let mudou = () => false;

  function exemplo(cfg) {
    return EXEMPLOS.map(ex => {
      const pg = Regras.pagamentos(ex, cfg);
      const partes = [];
      if (pg.semJuros) partes.push(`${pg.semJuros.n}x ${Regras.brl(pg.semJuros.v)} sem juros`);
      if (pg.card) partes.push(`${pg.card.n}x ${Regras.brl(pg.card.v)} no cartão`);
      if (pg.cred) partes.push(`${pg.cred.n}x ${Regras.brl(pg.cred.v)} no crediário`);
      return `<li><b>${esc(ex.nome)}</b><span>${esc(partes.join(' · '))}</span></li>`;
    }).join('');
  }

  function desenhaVitrine(caixa) {
    const porId = new Map(produtos.map(p => [p.id, p]));
    vitrine = vitrine.filter(id => porId.has(id));
    const fora = produtos.filter(p => p.visivel && !vitrine.includes(p.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    caixa.innerHTML = `
      ${vitrine.length ? `<ol class="vitrine-lista">${vitrine.map((id, i) => {
        const p = porId.get(id);
        const src = Painel.srcFoto(p.foto);
        return `<li class="vitrine-item">
          <span class="item-foto pequena">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</span>
          <span class="vitrine-nome"><b>${i + 1}. ${esc(p.nome)}</b><span class="fraco">${Regras.brl(p.preco)} à vista${p.visivel ? '' : ' · fora do site'}</span></span>
          <span class="vitrine-botoes">
            <button type="button" class="botao claro pequeno" data-vit-mover="${i}" data-dir="-1" aria-label="Subir ${esc(p.nome)}"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" class="botao claro pequeno" data-vit-mover="${i}" data-dir="1" aria-label="Descer ${esc(p.nome)}"${i === vitrine.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" class="botao perigo pequeno" data-vit-tirar="${i}" aria-label="Tirar ${esc(p.nome)} da vitrine">Tirar</button>
          </span></li>`;
      }).join('')}</ol>` : '<p class="fraco">Nenhum destaque. O topo do site mostra os primeiros celulares da lista.</p>'}
      ${vitrine.length < MAX && fora.length ? `<div class="vitrine-por">
        <label>Pôr na vitrine<select data-vit-novo><option value="">Escolha um produto…</option>${fora.map(p => `<option value="${esc(p.id)}">${esc(p.nome)} · ${Regras.brl(p.preco)}</option>`).join('')}</select></label>
      </div>` : ''}`;
  }

  function monta(secao) {
    secao.innerHTML = `
      <h2>Parcelas e vitrine</h2>
      <p class="fraco">Os números abaixo valem para o site inteiro. Quando você muda um preço, as parcelas são refeitas sozinhas com estas regras.</p>
      <div data-corpo><p class="carregando">Carregando…</p></div>`;
  }

  function desenha(secao) {
    const c = Regras.normalizaConfig(config);
    const corpo = secao.querySelector('[data-corpo]');
    corpo.innerHTML = `
      <form class="form-produto" data-form-ajustes novalidate>
        <div class="cartao form-bloco">
          <h3>Parcelas</h3>
          <div class="grade-campos">
            <label>Taxa da maquininha (%)<input name="taxa" inputmode="decimal" value="${esc(Regras.taxaTexto(c.taxa_cartao).replace('%', ''))}"></label>
            <label>Parcelas no cartão (valor à vista + taxa)<input name="parcelas_cartao" type="number" min="1" max="48" inputmode="numeric" value="${c.parcelas_cartao}"></label>
            <label>Parcelas no crediário (valor a prazo)<input name="parcelas_prazo" type="number" min="1" max="48" inputmode="numeric" value="${c.parcelas_prazo}"></label>
            <label>Parcelas sem juros (0 desliga)<input name="sem_juros_parcelas" type="number" min="0" max="24" inputmode="numeric" value="${c.sem_juros_parcelas}"></label>
            <label>Sem juros: celulares acima de (R$)<input name="sem_juros_minimo" inputmode="decimal" value="${esc(Regras.centavosParaTexto(c.sem_juros_minimo))}"></label>
          </div>
          <div class="previa-pg exemplos"><ul data-exemplos></ul></div>
          <p class="erro" data-erro hidden></p>
        </div>
        <div class="cartao form-bloco">
          <h3>WhatsApp da loja</h3>
          <label>Número com código do país e DDD (os botões de orçamento do site vão para ele)<input name="whatsapp" inputmode="tel" value="${esc((config && config.whatsapp) || '554298254273')}"></label>
        </div>
        <div class="form-acoes"><button type="submit" class="botao" data-salvar>Salvar parcelas e WhatsApp</button></div>
      </form>
      <section class="cartao form-bloco vitrine-bloco">
        <h3>Vitrine do topo</h3>
        <p class="fraco pequeno-texto">Os produtos que passam no destaque grande do começo do site, nesta ordem (até ${MAX}).</p>
        <div data-vitrine></div>
        <div class="form-acoes"><button type="button" class="botao" data-salvar-vitrine disabled>Salvar a vitrine</button></div>
      </section>`;

    const form = corpo.querySelector('[data-form-ajustes]');
    const campos = () => Object.fromEntries(['taxa', 'parcelas_cartao', 'parcelas_prazo', 'sem_juros_parcelas', 'sem_juros_minimo', 'whatsapp'].map(n => [n, form.elements[n].value]));
    function atualiza() {
      const r = lerAjustes(campos());
      const erro = form.querySelector('[data-erro]');
      erro.hidden = r.ok;
      erro.textContent = r.ok ? '' : r.erro;
      form.querySelector('[data-salvar]').disabled = !r.ok;
      form.querySelector('[data-exemplos]').innerHTML = exemplo(r.ok ? r.dados : c);
    }
    form.addEventListener('input', atualiza);
    atualiza();
    let camposSalvos = JSON.stringify(campos());
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const r = lerAjustes(campos());
      if (!r.ok) return;
      const botao = form.querySelector('[data-salvar]');
      botao.disabled = true;
      botao.textContent = 'Salvando…';
      try {
        await Painel.api.salvaConfig(r.dados);
        Object.assign(config, r.dados);
        camposSalvos = JSON.stringify(campos());
        Painel.aviso(Painel.demo ? 'Salvo! (demonstração)' : 'Salvo! As parcelas do site já mudaram.', 'ok');
      } catch (err) {
        Painel.aviso(err.message || 'Não foi possível salvar.', 'erro');
      } finally {
        botao.textContent = 'Salvar parcelas e WhatsApp';
        atualiza();
      }
    });

    const caixa = corpo.querySelector('[data-vitrine]');
    const botaoVit = corpo.querySelector('[data-salvar-vitrine]');
    const marcaMudou = () => { botaoVit.disabled = JSON.stringify(vitrine) === JSON.stringify(config.vitrine || []); };
    desenhaVitrine(caixa);
    let vitrineSalva = JSON.stringify(vitrine);
    mudou = () => JSON.stringify(campos()) !== camposSalvos || JSON.stringify(vitrine) !== vitrineSalva;
    caixa.addEventListener('click', e => {
      const mv = e.target.closest('[data-vit-mover]');
      if (mv) { vitrine = moveNaLista(vitrine, Number(mv.dataset.vitMover), Number(mv.dataset.dir)); desenhaVitrine(caixa); marcaMudou(); return; }
      const tr = e.target.closest('[data-vit-tirar]');
      if (tr) { vitrine.splice(Number(tr.dataset.vitTirar), 1); desenhaVitrine(caixa); marcaMudou(); }
    });
    caixa.addEventListener('change', e => {
      if (!e.target.matches('[data-vit-novo]') || !e.target.value) return;
      if (vitrine.length < MAX) vitrine.push(e.target.value);
      desenhaVitrine(caixa); marcaMudou();
    });
    botaoVit.addEventListener('click', async () => {
      botaoVit.disabled = true;
      botaoVit.textContent = 'Salvando…';
      try {
        await Painel.api.salvaConfig({ vitrine: vitrine.slice(0, MAX) });
        config.vitrine = vitrine.slice(0, MAX);
        vitrineSalva = JSON.stringify(vitrine);
        Painel.aviso(Painel.demo ? 'Vitrine salva! (demonstração)' : 'Vitrine salva! Já está no site.', 'ok');
      } catch (err) {
        Painel.aviso(err.message || 'Não foi possível salvar.', 'erro');
      } finally {
        botaoVit.textContent = 'Salvar a vitrine';
        marcaMudou();
      }
    });
  }

  async function mostra(secao) {
    const corpo = secao.querySelector('[data-corpo]');
    mudou = () => false;
    try {
      [produtos, config] = await Promise.all([Painel.api.listaProdutos(), Painel.api.leConfig()]);
      Painel.config = config;
      vitrine = (config.vitrine || []).slice();
      desenha(secao);
    } catch (e) {
      corpo.innerHTML = `<p class="erro">${esc(e.message || 'Não foi possível carregar.')}</p>`;
    }
  }

  /* antes de trocar de aba ou sair: avisa se há mudanças não salvas nas parcelas ou na vitrine */
  Painel.podeSairDosAjustes = () => {
    if (!mudou()) return true;
    if (!confirm('Você tem mudanças que não foram salvas nas parcelas ou na vitrine. Sair mesmo assim?')) return false;
    mudou = () => false;   /* o dono escolheu descartar; ao voltar à aba, ela é carregada de novo do banco */
    return true;
  };
  addEventListener('beforeunload', e => { if (mudou()) { e.preventDefault(); e.returnValue = ''; } });

  Painel.abas.ajustes = { monta, mostra };
})(typeof window !== 'undefined' ? window : null);
