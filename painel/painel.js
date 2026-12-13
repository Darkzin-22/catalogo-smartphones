/* Painel do dono (smartphones): entrada, confirmação de que é o dono, abas e avisos.
   Cada aba vem de um arquivo próprio que se registra em Painel.abas[id] = { monta(secao), mostra?() }. */
(function () {
  const $ = id => document.getElementById(id);
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const demo = local && new URLSearchParams(location.search).get('demo') === '1';
  const cfg = window.CATALOGO_CONFIG || {};
  const ABAS = ['visualizacoes', 'produtos', 'novo', 'fundo', 'ajustes'];
  const montadas = new Set();

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function aviso(texto, tipo = '') {
    const el = document.createElement('div');
    el.className = 'aviso ' + tipo;
    el.textContent = texto;
    $('avisos').appendChild(el);
    setTimeout(() => el.remove(), tipo === 'erro' ? 7000 : 3500);
  }

  /* fotos: as antigas ficam no próprio site (img/...), as novas no Supabase (fotos/celulares/...) */
  const prefixoFotos = cfg.supabaseUrl ? cfg.supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/fotos/celulares/' : null;
  function srcFoto(src) {
    if (typeof src !== 'string' || !src) return '';
    if (/^img\/[0-9a-f]{32}\.webp$/.test(src)) return '../' + src;
    if (prefixoFotos && src.startsWith(prefixoFotos) && /^[A-Za-z0-9_/-]+\.(webp|png|jpe?g)$/.test(src.slice(prefixoFotos.length))) return src;
    if (demo && src.startsWith('blob:')) return src;
    return '';
  }

  const Painel = { abas: {}, api: null, demo, aviso, esc, srcFoto, irPara: id => { location.hash = id; } };
  window.Painel = Painel;

  function mostraEntrada(erro) {
    $('app').hidden = true;
    $('entrada').hidden = false;
    $('ent-erro').hidden = !erro;
    $('ent-erro').textContent = erro || '';
  }

  async function confirmaDono() {
    let dono = false;
    try { dono = await Painel.api.ehAdmin(); } catch (e) { dono = false; }
    if (dono) {
      try { localStorage.setItem('cat_dono', '1'); } catch (e) { /* sem armazenamento */ }
      return true;
    }
    try { await Painel.api.sair(); } catch (e) { /* já saiu */ }
    mostraEntrada('Acesso negado. Este painel é só do dono do catálogo.');
    return false;
  }

  let abaAtual = null;
  function rota() {
    if ($('app').hidden) return;
    let id = location.hash.replace('#', '');
    if (!ABAS.includes(id)) id = 'visualizacoes';
    /* formulário com mudanças não salvas: pergunta antes de trocar de aba */
    if (abaAtual && abaAtual !== id && ['produtos', 'novo'].includes(abaAtual) && Painel.podeSairDoFormulario && !Painel.podeSairDoFormulario()) {
      history.replaceState(null, '', '#' + abaAtual);
      return;
    }
    /* o mesmo para a aba "Ajustes" (parcelas ou ordem da vitrine ainda não salvos) */
    if (abaAtual === 'ajustes' && id !== 'ajustes' && Painel.podeSairDosAjustes && !Painel.podeSairDosAjustes()) {
      history.replaceState(null, '', '#' + abaAtual);
      return;
    }
    const anterior = abaAtual;
    if (anterior && anterior !== id && Painel.abas[anterior] && Painel.abas[anterior].esconde) Painel.abas[anterior].esconde($('aba-' + anterior));
    abaAtual = id;
    document.querySelectorAll('.abas a[data-aba]').forEach(a => {
      if (a.dataset.aba === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.aba').forEach(s => { s.hidden = s.dataset.aba !== id; });
    const secao = $('aba-' + id);
    const aba = Painel.abas[id];
    if (!aba) { secao.innerHTML = '<p class="carregando">Esta parte ainda está sendo construída.</p>'; return; }
    if (!montadas.has(id)) { montadas.add(id); aba.monta(secao); }
    if (aba.mostra) aba.mostra(secao);
    window.scrollTo(0, 0);
  }

  async function abre() {
    $('entrada').hidden = true;
    $('app').hidden = false;
    /* primeira entrada: traz os produtos do site sozinho (se falhar, o botão da aba Produtos continua lá) */
    if (Painel.preparaBanco) {
      try { await Painel.preparaBanco(); } catch (e) { aviso('Não foi possível trazer os produtos agora. Use o botão na aba Produtos.', 'erro'); }
    }
    rota();
  }

  async function iniciar() {
    if (demo) {
      Painel.api = window.criaApiDemo();
      $('demo-faixa').hidden = false;
      document.body.classList.add('modo-demo');
    } else if (!cfg.supabaseUrl || !cfg.supabaseKey) {
      mostraEntrada('O painel ainda não foi ligado ao banco de dados (Supabase).');
      $('ent-botao').disabled = true;
      return;
    } else if (!window.supabase || !window.criaApiSupabase) {
      mostraEntrada('Não foi possível carregar o painel. Confira a internet e atualize a página.');
      $('ent-botao').disabled = true;
      return;
    } else {
      Painel.api = window.criaApiSupabase(cfg);
    }
    let sessao = null;
    try { sessao = await Painel.api.sessao(); } catch (e) { sessao = null; }
    if (sessao && await confirmaDono()) abre();
    else if (!sessao) mostraEntrada();
  }

  $('form-entrada').addEventListener('submit', async e => {
    e.preventDefault();
    const botao = $('ent-botao');
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    $('ent-erro').hidden = true;
    try {
      const r = await Painel.api.entrar($('ent-email').value.trim(), $('ent-senha').value);
      if (!r.ok) { mostraEntrada(r.erro); return; }
      $('ent-senha').value = '';
      if (await confirmaDono()) abre();
    } finally {
      botao.disabled = false;
      botao.textContent = 'Entrar';
    }
  });

  $('sair').addEventListener('click', async () => {
    /* formulário com mudanças não salvas: pergunta antes de sair (como na troca de aba) */
    if (Painel.podeSairDoFormulario && !Painel.podeSairDoFormulario()) return;
    if (abaAtual === 'ajustes' && Painel.podeSairDosAjustes && !Painel.podeSairDosAjustes()) return;
    try { await Painel.api.sair(); } catch (e) { /* segue saindo */ }
    history.replaceState(null, '', location.pathname + location.search);
    abaAtual = null;
    mostraEntrada();
  });

  /* teclado aberto no celular: a barra de baixo sai da frente (e volta sozinha quando o teclado fecha,
     mesmo que o campo continue selecionado) */
  const tela = { w: innerWidth, h: innerHeight };
  function teclado() {
    if (innerWidth !== tela.w) { tela.w = innerWidth; tela.h = innerHeight; }   /* girou a tela */
    tela.h = Math.max(tela.h, innerHeight);
    const vv = window.visualViewport;
    const altura = vv ? Math.min(vv.height, innerHeight) : innerHeight;
    const el = document.activeElement;
    const campo = !!el && typeof el.matches === 'function' && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,select');
    document.body.classList.toggle('teclado', campo && altura < tela.h * 0.75);
  }
  addEventListener('resize', teclado);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', teclado);
  document.addEventListener('focusin', () => setTimeout(teclado, 250));
  document.addEventListener('focusout', () => setTimeout(teclado, 60));

  addEventListener('hashchange', rota);
  document.addEventListener('DOMContentLoaded', iniciar);
})();
