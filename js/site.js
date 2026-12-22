/* Liga o catálogo ao banco e acrescenta o que o painel do dono controla.
   1. Espera os produtos (Supabase → cópia catalogo.json → lista embutida na página) e desenha a página.
   2. Atualiza os textos das condições de pagamento com os números do painel (21x, 18x, 10x sem juros…).
   3. Põe o fundo animado escolhido no painel (ou ?fundo=id para ver sem salvar).
   4. Atalho do dono: 5 toques seguidos no logo do rodapé abrem o painel (que continua pedindo e-mail e senha).
   5. Estatísticas anônimas: visitas, aparelhos abertos, pedidos de orçamento e marcas escolhidas. */
(async function () {
  const busca = new URLSearchParams(location.search);
  const embutido = document.getElementById('catalog');
  let r = null;
  try { r = await window.__catalogoPronto; } catch (e) { r = null; }
  if (!r && window.Dados) { try { r = Dados.doEmbutido(JSON.parse(embutido.textContent)); } catch (e) { r = null; } }
  if (r && r.origem !== 'embutido') embutido.textContent = JSON.stringify(r.pagina);

  const regras = r ? r.regras : (window.Regras ? Regras.normalizaConfig(null) : null);
  const fundo = { ...(r ? r.fundo : { id: 'original', cor: 'vermelho', intensidade: 1, velocidade: 1 }) };

  /* prévia aberta pelo painel: ?fundo=id&cor=x&int=0.8 (não salva nada) */
  if (window.Fundos) {
    const pf = busca.get('fundo');
    if (pf && Fundos.existe(pf)) fundo.id = pf;
    const pc = busca.get('cor');
    if (pc && Fundos.corPorId[pc]) fundo.cor = pc;
    const pi = Number(busca.get('int'));
    if (pi >= 0.3 && pi <= 1.6) fundo.intensidade = pi;
    const pv = Number(busca.get('vel'));
    if (pv >= 0.2 && pv <= 2) fundo.velocidade = pv;
  }
  window.__CEL = { regras, fundo, origem: r ? r.origem : 'embutido' };

  if (!window.__iniciou) {
    window.__iniciou = true;
    window.__iniciaCatalogo();
  }
  const tela = document.getElementById('carregando');
  if (tela) { tela.classList.add('sai'); setTimeout(() => tela.remove(), 450); }

  /* ---------- janelas por cima da página (detalhe do celular, busca e menu) ----------
     Enquanto uma delas está aberta, a página de trás não rola junto (classe trava-rolagem).
     O botão Voltar do celular fecha a janela aberta, em vez de sair do site.
     Com um aparelho aberto, o endereço da página vira o link dele (?p=apple-iphone-16e-128gb-b5beee). */
  try {
    const raiz = document.documentElement;
    const janelas = ['pd', 'qs'].map(id => document.getElementById(id)).filter(Boolean);
    const menu = document.getElementById('mmenu');
    let marcado = false;   /* true: há uma entrada nossa no histórico, para o Voltar fechar a janela */
    let fundoParado = false;
    const pd = document.getElementById('pd');
    const endereco = () => {
      const u = new URL(location.href), i = pd && pd.open ? window.__produtoAberto : null;
      if (i && window.Produto) u.searchParams.set('p', Produto.slug(i)); else u.searchParams.delete('p');
      return u.pathname + u.search + u.hash;
    };
    const acerta = () => { try { history.replaceState(history.state, '', endereco()); } catch (e) { /* segue */ } };
    window.__aoTrocarProduto = () => { if (marcado) acerta(); };
    const confere = () => {
      const aberta = janelas.some(j => j.open);
      const trava = aberta || !!(menu && menu.classList.contains('open'));
      raiz.classList.toggle('trava-rolagem', trava);
      /* fundo desenhado (não o vídeo) para de animar atrás de uma janela aberta: a página fica escurecida e
         desfocada atrás dela, e o celular fica livre para a janela */
      const f = window.__fundo;
      if (f && !f.video && typeof f.visivel === 'function' && trava !== fundoParado) {
        fundoParado = trava;
        try { f.visivel(!trava); } catch (e) { /* segue */ }
      }
      if (aberta && !marcado) {
        try {
          /* 'manual': ao fechar, o navegador não mexe na rolagem (a página fica onde estava) */
          history.scrollRestoration = 'manual';
          history.pushState({ janela: 1 }, '', endereco());
          marcado = true;
        } catch (e) { /* sem histórico: a janela fecha pelo X, por fora ou pelo Esc */ }
      } else if (aberta) {
        acerta();   /* trocou da busca para um aparelho */
      } else if (marcado) {
        /* fechou pelo X, por fora ou pelo Esc: tira a entrada que pusemos no histórico */
        marcado = false;
        try { history.back(); } catch (e) { /* segue */ }
      }
    };
    const observa = new MutationObserver(confere);
    janelas.forEach(j => observa.observe(j, { attributes: true, attributeFilter: ['open'] }));
    if (menu) observa.observe(menu, { attributes: true, attributeFilter: ['class'] });
    const codigoNoEndereco = () => (window.Produto ? Produto.codigoDoLink(new URLSearchParams(location.search).get('p')) : '');
    addEventListener('popstate', () => {
      if (marcado) { marcado = false; janelas.forEach(j => { if (j.open) j.close(); }); }
      else if (history.state && history.state.janela && codigoNoEndereco()) { marcado = true; if (!window.__abreProduto(codigoNoEndereco())) marcado = false; }   /* botão Avançar */
      /* volta para 'auto' só DEPOIS que o navegador terminou esta volta: se mudar aqui mesmo,
         o navegador aplica 'auto' nesta volta e joga a página para o começo da seção (#samsung, #apple…) */
      if (!(history.state && history.state.janela)) { setTimeout(() => { try { history.scrollRestoration = 'auto'; } catch (e) { /* segue */ } }, 0); }
    });
    /* chegou pelo link de um aparelho: abre a janela dele por cima do catálogo (o Voltar mostra o catálogo) */
    const pedido = busca.get('p');
    if (pedido !== null && window.__abreProduto) setTimeout(() => {
      try { history.replaceState(null, '', endereco()); } catch (e) { /* segue */ }
      if (window.__abreProduto(Produto.codigoDoLink(pedido))) return;
      const av = document.createElement('div');
      av.className = 'aviso-link'; av.setAttribute('role', 'status');
      av.textContent = 'Este produto não está mais no catálogo. Veja os que temos hoje.';
      document.body.append(av);
      setTimeout(() => av.remove(), 7000);
    }, 0);
  } catch (e) { /* sem isso o site funciona igual, só sem a trava */ }

  /* ---------- textos das condições de pagamento ---------- */
  if (regras && window.Regras) {
    const valores = {
      cartao: regras.parcelas_cartao,
      prazo: regras.parcelas_prazo,
      semjuros: regras.sem_juros_parcelas,
      minimo: Regras.brl(regras.sem_juros_minimo),
      taxa: Regras.taxaTexto(regras.taxa_cartao)
    };
    document.querySelectorAll('[data-regra]').forEach(el => { if (el.dataset.regra in valores) el.textContent = String(valores[el.dataset.regra]); });
    const comSemJuros = regras.sem_juros_parcelas > 1;
    document.querySelectorAll('[data-regra-bloco="semjuros"]').forEach(el => { el.hidden = !comSemJuros; });
    document.documentElement.classList.toggle('sem-sj', !comSemJuros);
  }

  /* ---------- fundo animado ---------- */
  if (window.Fundos && Fundos.ehVideo(fundo.id)) {
    /* fundo em vídeo: fica fixo atrás de tudo; a capa aparece na hora e o vídeo entra quando já pode tocar */
    try {
      const caixa = document.createElement('div');
      caixa.id = 'fundo-video';
      caixa.setAttribute('aria-hidden', 'true');
      document.body.prepend(caixa);
      document.documentElement.classList.add('com-fundo');
      window.__fundo = Fundos.criaVideo(caixa, { id: fundo.id, cor: fundo.cor, intensidade: fundo.intensidade, velocidade: fundo.velocidade, telaCheia: true, veu: 0.18 });
    } catch (e) {
      document.documentElement.classList.remove('com-fundo');
    }
  } else if (window.Fundos && Fundos.ehHD && Fundos.ehHD(fundo.id)) {
    /* fundo em alta definição: desenhado ao vivo na resolução da tela (o desenho vem de js/fundos-hd.js, baixado só agora) */
    const raizDoc = document.documentElement;
    try {
      const cv = document.createElement('canvas');
      cv.id = 'fundo-anim';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100vh;height:100lvh;z-index:-1;pointer-events:none;background:#050507';
      document.body.prepend(cv);
      raizDoc.classList.add('com-fundo');
      const desiste = () => { cv.remove(); raizDoc.classList.remove('com-fundo'); };
      Fundos.carregaHD('').then(H => {
        const f = H.cria(cv, { id: fundo.id, cor: fundo.cor, intensidade: fundo.intensidade, velocidade: fundo.velocidade, veu: 0.18 });
        if (f) window.__fundo = f; else desiste();
      }).catch(desiste);
    } catch (e) {
      raizDoc.classList.remove('com-fundo');
    }
  } else if (window.Fundos && fundo.id !== 'original' && Fundos.porId[fundo.id]) {
    try {
      const cv = document.createElement('canvas');
      cv.id = 'fundo-anim';
      cv.setAttribute('aria-hidden', 'true');
      document.body.prepend(cv);
      document.documentElement.classList.add('com-fundo');
      window.__fundo = Fundos.cria(cv, { id: fundo.id, cor: fundo.cor, intensidade: fundo.intensidade, velocidade: fundo.velocidade, telaCheia: true, veu: 0.18 });
    } catch (e) {
      document.documentElement.classList.remove('com-fundo');
    }
  }

  /* ---------- atalho do dono: 5 toques seguidos no logo do rodapé ---------- */
  const logo = document.querySelector('.foot .logo');
  if (logo) {
    logo.classList.add('logo-dono');
    logo.setAttribute('draggable', 'false');
    let toques = 0, ultimo = 0;
    logo.addEventListener('click', () => {
      const agora = Date.now();
      toques = agora - ultimo < 800 ? toques + 1 : 1;
      ultimo = agora;
      if (toques >= 5) { toques = 0; location.href = 'painel/'; }
    });
  }

  /* ---------- estatísticas anônimas ---------- */
  const E = window.Estat;
  if (!E) return;
  const ev = (...a) => { try { E.evento(...a); } catch (e) { /* estatística nunca atrapalha o site */ } };
  try { E.iniciar({ fundo: fundo.id }); } catch (e) { return; }

  window.__aoAbrirProduto = i => { if (i && i.id) ev('produto', i.id, { nome: String(i.name || '').slice(0, 80) }, { umaVez: true }); };

  document.addEventListener('click', e => {
    const alvo = e.target instanceof Element ? e.target : null;
    if (!alvo) return;
    const wa = alvo.closest('a[href^="https://wa.me/"]');
    if (wa) {
      const pid = wa.dataset.pid;
      ev('whatsapp', pid || wa.id || 'geral', pid ? { produto: pid } : null);
      try { E.enviar(); } catch (err) { /* segue */ }
      return;
    }
    const chip = alvo.closest('.chip-b[data-b], [data-brand]');
    if (chip) { const m = chip.dataset.b || chip.dataset.brand; if (m) ev('marca', m.slice(0, 60)); return; }
    const link = alvo.closest('a[href^="#"]');
    const MARCAS = { '#apple': 'Apple', '#samsung': 'Samsung', '#xiaomi': 'Xiaomi', '#motorola': 'Motorola' };
    if (link && MARCAS[link.getAttribute('href')]) ev('marca', MARCAS[link.getAttribute('href')]);
  }, true);

  /* até onde o cliente foi: cada parte da página conta uma vez por visita */
  const partes = [['top', '#top'], ['novidades', '#novidades'], ['marcas', '#brands'], ['faixas', '#faixas'], ['catalogo', '#catalogo'], ['pagamento', '#pagamento'], ['rodape', 'footer.foot']];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(itens => itens.forEach(i => {
      if (!i.isIntersecting) return;
      ev('secao', i.target.dataset.parte, null, { umaVez: true });
      io.unobserve(i.target);
    }), { threshold: 0.2 });
    for (const [nome, sel] of partes) {
      const el = document.querySelector(sel);
      if (el) { el.dataset.parte = nome; io.observe(el); }
    }
  }

  const inicio = Date.now();
  let tempoEnviado = false;
  const aoSair = () => {
    if (!tempoEnviado) { tempoEnviado = true; ev('tempo', null, { segundos: Math.round((Date.now() - inicio) / 1000) }); }
    try { E.enviar(); } catch (e) { /* segue */ }
  };
  addEventListener('pagehide', aoSair);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') aoSair(); });
  setTimeout(() => { try { E.enviar(); } catch (e) { /* segue */ } }, 1500);
})();
