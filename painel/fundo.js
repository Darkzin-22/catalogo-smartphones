/* Painel: escolha do fundo animado do site.
   O original + os 20 fundos em vídeo (alta qualidade, feitos em pé para o celular),
   com a cor do brilho, a intensidade e a velocidade.
   As miniaturas só carregam e se mexem quando aparecem na tela, para o painel não pesar no celular.
   (Os fundos desenhados antigos de js/fundos.js não aparecem mais para escolher, mas se um deles
   ainda estiver salvo no site ele continua funcionando e aparece na prévia.) */
(function (raiz) {
  if (!raiz || !raiz.Painel) return;
  const Painel = raiz.Painel;
  const F = raiz.Fundos;
  const esc = Painel.esc;
  const ORIGINAL = { id: 'original', nome: 'Original', desc: 'O fundo de sempre do site, sem animação.' };

  let escolha = null;          /* o que está sendo escolhido agora */
  let salvo = null;            /* o que está no site */
  const minis = new Map();     /* id → controle da miniatura */
  let grande = null;            /* prévia grande de um fundo desenhado antigo (se ainda estiver salvo) */
  let grandeVideo = null;       /* prévia grande dos fundos em vídeo */
  let grandeHD = null;          /* prévia grande dos fundos em alta definição */
  let olhando = null;
  const HD = () => raiz.FundosHD;
  const modelo = id => (id === 'original' ? ORIGINAL : F.hdPorId[id] || F.videoPorId[id] || F.porId[id]);

  const igual = (a, b) => a && b && a.id === b.id && a.cor === b.cor && Math.abs(a.intensidade - b.intensidade) < 0.001 && Math.abs(a.velocidade - b.velocidade) < 0.001;
  const doConfig = c => ({
    id: F.valido(c && c.fundo),
    cor: F.corValida(c && c.fundo_cor),
    intensidade: Math.min(1.6, Math.max(0.3, Number(c && c.fundo_intensidade) || 1)),
    velocidade: Math.min(2, Math.max(0.2, Number(c && c.fundo_velocidade) || 1))
  });
  const linkPrevia = e => `../?fundo=${encodeURIComponent(e.id)}&cor=${encodeURIComponent(e.cor)}&int=${e.intensidade}&vel=${e.velocidade}`;

  function cartao(m) {
    const ativo = escolha.id === m.id;
    const noSite = salvo.id === m.id;
    return `<li class="cartao fundo-cartao${ativo ? ' ativo' : ''}" data-fundo="${esc(m.id)}">
      <button type="button" class="fundo-mini" data-usar="${esc(m.id)}" aria-pressed="${ativo}" aria-label="Escolher ${esc(m.nome)}">
        ${m.id === 'original' ? '<span class="fundo-original" aria-hidden="true"></span>' : m.hd ? '<canvas class="fundo-hd-mini" aria-hidden="true"></canvas>' : '<span class="fundo-video-mini" aria-hidden="true"></span>'}
        <span class="fundo-marca" aria-hidden="true">${ativo ? '✓' : ''}</span>
      </button>
      <div class="fundo-texto"><h3>${esc(m.nome)}${noSite ? ' <i class="selo agora">No site</i>' : ''}</h3><p class="fraco">${esc(m.desc)}</p></div>
    </li>`;
  }

  function desenhaGrade(secao) {
    for (const c of minis.values()) c.para();
    minis.clear();
    if (olhando) olhando.disconnect();
    secao.querySelector('[data-grade-hd]').innerHTML = [ORIGINAL, ...(HD() ? F.hd : [])].map(cartao).join('');
    secao.querySelector('[data-grade]').innerHTML = F.videos.map(cartao).join('');
    /* cada miniatura só se mexe (e o vídeo só baixa) quando está na tela */
    olhando = 'IntersectionObserver' in raiz ? new IntersectionObserver(itens => {
      for (const it of itens) { const c = minis.get(it.target.dataset.fundo); if (c) c.visivel(it.isIntersecting); }
    }, { rootMargin: '80px 0px' }) : null;
    secao.querySelectorAll('[data-fundo]').forEach(criaMini);
  }

  function criaMini(li) {
    const id = li.dataset.fundo;
    if (minis.has(id) || !li.isConnected) return;
    const ops = { id, cor: escolha.cor, intensidade: escolha.intensidade, velocidade: escolha.velocidade };
    const hd = li.querySelector('.fundo-hd-mini');
    const cx = li.querySelector('.fundo-video-mini');
    let ctl = null;
    if (hd && HD()) ctl = HD().mini(hd, ops);
    else if (cx) ctl = F.criaVideo(cx, { ...ops, base: '../', mini: true });
    if (!ctl) return;
    ctl.visivel(false);
    minis.set(id, ctl);
    if (olhando) olhando.observe(li); else ctl.visivel(true);
  }

  function atualizaTopo(secao) {
    const m = modelo(escolha.id);
    secao.querySelector('[data-nome-escolha]').textContent = m.nome;
    secao.querySelector('[data-desc-escolha]').textContent = m.desc;
    const palco = secao.querySelector('[data-palco]');
    const video = F.ehVideo(escolha.id);
    let hd = F.ehHD(escolha.id) && !!HD();
    if (hd) {
      if (!grandeHD) grandeHD = HD().cria(secao.querySelector('[data-palco-hd]'), { ...escolha, veu: 0.18 });
      else grandeHD.muda(escolha);
      if (grandeHD) grandeHD.visivel(!secao.hidden); else hd = false;
    } else if (grandeHD) grandeHD.visivel(false);
    palco.classList.toggle('original', escolha.id === 'original' || (F.ehHD(escolha.id) && !hd));
    palco.classList.toggle('video', video);
    palco.classList.toggle('hd', hd);
    if (hd) {
      if (grande) grande.visivel(false);
      if (grandeVideo) grandeVideo.visivel(false);
    } else if (video) {
      if (grande) grande.visivel(false);
      if (!grandeVideo) grandeVideo = F.criaVideo(secao.querySelector('[data-palco-video]'), { ...escolha, base: '../', veu: 0.18 });
      else grandeVideo.muda(escolha);
      grandeVideo.visivel(!secao.hidden);
    } else {
      if (grandeVideo) grandeVideo.visivel(false);
      if (escolha.id !== 'original' && F.porId[escolha.id]) {
        if (!grande) grande = F.cria(secao.querySelector('[data-palco] canvas'), { ...escolha, orcamento: 260000, fps: 30, veu: 0.18 });
        else grande.muda(escolha);
        grande.visivel(!secao.hidden);
      } else if (grande) grande.visivel(false);
    }
    secao.querySelector('[data-ver]').href = linkPrevia(escolha);
    const mudou = !igual(escolha, salvo);
    secao.querySelector('[data-salvar]').disabled = !mudou;
    secao.querySelector('[data-desfazer]').hidden = !mudou;
    secao.querySelector('[data-estado]').textContent = mudou ? 'Você ainda não salvou esta escolha.' : 'Este é o fundo que está no site agora.';
    secao.querySelectorAll('[data-cor]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cor === escolha.cor)));
    secao.querySelectorAll('.opcao-fundo').forEach(el => { el.classList.toggle('desligado', escolha.id === 'original'); });
    secao.querySelector('[data-int-valor]').textContent = Math.round(escolha.intensidade * 100) + '%';
    secao.querySelector('[data-vel-valor]').textContent = Math.round(escolha.velocidade * 100) + '%';
  }

  function marcaAtivo(secao) {
    secao.querySelectorAll('[data-fundo]').forEach(li => {
      const ativo = li.dataset.fundo === escolha.id;
      li.classList.toggle('ativo', ativo);
      const b = li.querySelector('[data-usar]');
      b.setAttribute('aria-pressed', String(ativo));
      li.querySelector('.fundo-marca').textContent = ativo ? '✓' : '';
      const h = li.querySelector('h3');
      const m = modelo(li.dataset.fundo);
      h.innerHTML = esc(m.nome) + (salvo.id === li.dataset.fundo ? ' <i class="selo agora">No site</i>' : '');
    });
  }

  function monta(secao) {
    secao.innerHTML = `
      <h2>Fundo do site</h2>
      <p class="fraco">Toque num fundo para ver a prévia e depois em "Salvar no site". Os de alta definição são desenhados na hora, na resolução da tela do cliente.</p>
      <div data-corpo><p class="carregando">Carregando…</p></div>`;
  }

  function desenha(secao) {
    const corpo = secao.querySelector('[data-corpo]');
    corpo.innerHTML = `
      <div class="fundo-topo">
        <div class="cartao fundo-palco-caixa">
          <div class="fundo-palco" data-palco>
            <canvas aria-hidden="true"></canvas>
            <canvas class="palco-hd" data-palco-hd aria-hidden="true"></canvas>
            <div class="palco-video" data-palco-video></div>
            <span class="fundo-original" aria-hidden="true"></span>
            <div class="palco-site" aria-hidden="true"><img src="../img/4d5822a4101e9d71d364989701294ce1.webp" alt="" width="249" height="150"><b>Smartphones</b><span>Leve hoje. Pague do seu jeito.</span></div>
          </div>
        </div>
        <div class="cartao fundo-ajustes">
          <div><p class="sobretitulo">Escolhido</p><h3 data-nome-escolha></h3><p class="fraco pequeno-texto" data-desc-escolha></p></div>
          <div class="opcao-fundo"><span class="rotulo">Cor do brilho</span>
            <div class="cores-fundo" role="group" aria-label="Cor do brilho">${F.cores.map(c => `<button type="button" class="cor-fundo" data-cor="${esc(c.id)}" aria-pressed="false" title="${esc(c.nome)}"><i style="background:${esc(c.amostra)}"></i><span>${esc(c.nome)}</span></button>`).join('')}</div>
          </div>
          <label class="opcao-fundo">Intensidade <b data-int-valor></b><input type="range" min="0.3" max="1.6" step="0.05" data-intensidade value="${escolha.intensidade}"></label>
          <label class="opcao-fundo">Velocidade <b data-vel-valor></b><input type="range" min="0.2" max="2" step="0.05" data-velocidade value="${escolha.velocidade}"></label>
          <p class="fraco pequeno-texto" data-estado></p>
          <div class="fundo-botoes">
            <button type="button" class="botao" data-salvar>Salvar no site</button>
            <a class="botao claro" data-ver target="_blank" rel="noopener">Ver no site</a>
            <button type="button" class="botao claro pequeno" data-desfazer hidden>Voltar ao que está no site</button>
          </div>
        </div>
      </div>
      <h3 class="grupo">Alta definição <span>nítidos em qualquer celular</span></h3>
      <ul class="fundos-grade" data-grade-hd></ul>
      <h3 class="grupo">Vídeos <span>menos nítidos em telas compridas</span></h3>
      <ul class="fundos-grade" data-grade></ul>`;

    desenhaGrade(secao);
    atualizaTopo(secao);

    corpo.addEventListener('click', async e => {
      const usar = e.target.closest('[data-usar]');
      if (usar) {
        escolha.id = usar.dataset.usar;
        marcaAtivo(secao);
        aplicaCor();
        atualizaTopo(secao);
        if (raiz.matchMedia && raiz.matchMedia('(max-width: 760px)').matches) secao.querySelector('.fundo-topo').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const cor = e.target.closest('[data-cor]');
      if (cor) { escolha.cor = cor.dataset.cor; aplicaCor(); atualizaTopo(secao); return; }
      if (e.target.closest('[data-desfazer]')) {
        escolha = { ...salvo };
        secao.querySelector('[data-intensidade]').value = escolha.intensidade;
        secao.querySelector('[data-velocidade]').value = escolha.velocidade;
        marcaAtivo(secao); aplicaCor(); atualizaTopo(secao);
        return;
      }
      const salvar = e.target.closest('[data-salvar]');
      if (salvar && !salvar.disabled) {
        salvar.disabled = true;
        salvar.textContent = 'Salvando…';
        try {
          await Painel.api.salvaConfig({ fundo: escolha.id, fundo_cor: escolha.cor, fundo_intensidade: escolha.intensidade, fundo_velocidade: escolha.velocidade });
          salvo = { ...escolha };
          if (Painel.config) Object.assign(Painel.config, { fundo: escolha.id, fundo_cor: escolha.cor, fundo_intensidade: escolha.intensidade, fundo_velocidade: escolha.velocidade });
          Painel.aviso(Painel.demo ? 'Fundo salvo! (demonstração)' : 'Fundo salvo! Já está no site.', 'ok');
          marcaAtivo(secao);
        } catch (err) {
          Painel.aviso(err.message || 'Não foi possível salvar.', 'erro');
        } finally {
          salvar.textContent = 'Salvar no site';
          atualizaTopo(secao);
        }
      }
    });
    let espera = 0;
    corpo.addEventListener('input', e => {
      if (e.target.matches('[data-intensidade]')) escolha.intensidade = Number(e.target.value);
      else if (e.target.matches('[data-velocidade]')) escolha.velocidade = Number(e.target.value);
      else return;
      atualizaTopo(secao);
      clearTimeout(espera);
      espera = setTimeout(aplicaCor, 120);
    });
  }

  function aplicaCor() {
    for (const c of minis.values()) c.muda({ cor: escolha.cor, intensidade: escolha.intensidade, velocidade: escolha.velocidade });
  }

  async function mostra(secao) {
    const corpo = secao.querySelector('[data-corpo]');
    if (!salvo) {
      try {
        const cfg = Painel.config || await Painel.api.leConfig();
        Painel.config = cfg;
        salvo = doConfig(cfg);
        escolha = { ...salvo };
        desenha(secao);
      } catch (e) {
        corpo.innerHTML = `<p class="erro">${esc(e.message || 'Não foi possível carregar.')}</p>`;
        return;
      }
    }
    if (F.ehHD(escolha.id)) { if (grandeHD) grandeHD.visivel(true); }
    else if (F.ehVideo(escolha.id)) { if (grandeVideo) grandeVideo.visivel(true); }
    else if (grande && escolha.id !== 'original') grande.visivel(true);
    /* tira e põe de novo para o observador avisar já quais miniaturas estão na tela (ao voltar para a aba) */
    if (olhando) secao.querySelectorAll('[data-fundo]').forEach(li => { olhando.unobserve(li); olhando.observe(li); });
  }

  /* saiu da aba: para todas as animações */
  function esconde() {
    for (const c of minis.values()) c.visivel(false);
    if (grande) grande.visivel(false);
    if (grandeVideo) grandeVideo.visivel(false);
    if (grandeHD) grandeHD.visivel(false);
  }

  if (!F) { Painel.abas.fundo = { monta: s => { s.innerHTML = '<p class="erro">Não foi possível carregar os fundos. Atualize a página.</p>'; } }; return; }
  Painel.abas.fundo = { monta, mostra, esconde };
})(typeof window !== 'undefined' ? window : null);
