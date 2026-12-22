/* Página de um aparelho (produto/<nome>/index.html). A página já vem pronta; aqui ela:
   1. confere no banco o preço e as condições de agora (o dono pode ter mudado no painel há poucos minutos);
   2. avisa se o aparelho saiu do catálogo;
   3. faz o botão Compartilhar funcionar;
   4. conta a visita, o aparelho aberto e o pedido de orçamento, como no catálogo. */
(function () {
  const $ = id => document.getElementById(id);
  const id = document.body.dataset.id;
  const cfg = window.CATALOGO_CONFIG || {};
  let atual = null;

  /* ---------- preço de agora ---------- */
  const le = caminho => fetch(cfg.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/' + caminho, { headers: { apikey: cfg.supabaseKey }, cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const zap = (numero, texto) => 'https://wa.me/' + numero + '?text=' + encodeURIComponent(texto);
  const numeroDaPagina = () => (/wa\.me\/(\d+)/.exec($('wa').href) || [])[1];

  function mostra(p, config) {
    const regras = Regras.normalizaConfig(config);
    const i = Produto.item({ id: p.id, name: p.nome, category: p.categoria, price: p.preco, price_term: p.preco_prazo, description: p.descricao, storage_info: p.armazenamento, ram_info: p.ram }, { regras });
    if (!(i.price > 0)) return;
    atual = i;
    const troca = (el, html) => { if (el && el.innerHTML !== html) el.innerHTML = html; };
    $('nome').textContent = i.name;
    troca($('chips'), Produto.chipsHtml(i));
    troca($('pagamento'), Produto.pagamentoHtml(i));
    const d = Produto.destaquesHtml(i, 'h2');
    $('destaques').hidden = !d; troca($('destaques'), d);
    const numero = config && /^\d{10,15}$/.test(config.whatsapp || '') ? config.whatsapp : numeroDaPagina();
    $('wa').href = zap(numero, Produto.waTexto(i));
  }
  function saiu() {
    const nome = $('nome').textContent;
    $('pagamento').hidden = $('nota').hidden = $('comp').hidden = true;
    $('aviso').textContent = 'Este produto não está mais no catálogo. Pergunte à loja ou veja os que temos hoje.';
    $('aviso').hidden = false;
    $('wa').href = zap(numeroDaPagina(), 'Olá! Vi o ' + nome + ' no catálogo. Ainda tem na loja?');
    $('wa').querySelector('span').textContent = 'Perguntar no WhatsApp';
  }
  if (cfg.supabaseUrl && cfg.supabaseKey && window.Produto && window.Regras) {
    Promise.all([
      le('cel_produtos?select=*&visivel=eq.true&id=eq.' + encodeURIComponent(id)),
      le('cel_config?select=*&id=eq.1')
    ]).then(([linhas, configs]) => {
      if (!Array.isArray(linhas)) return;
      if (linhas[0]) mostra(linhas[0], Array.isArray(configs) ? configs[0] : null); else saiu();
    }).catch(() => { /* sem conexão com o banco: fica o preço da última cópia */ });
  }

  /* ---------- compartilhar ---------- */
  const comp = $('comp'), texto = comp.querySelector('span'), original = texto.textContent;
  let relogio = 0;
  comp.addEventListener('click', async () => {
    /* sem o preço conferido agora, manda só o nome e o link desta página */
    const r = atual ? await Produto.compartilhar(atual) : await soLink();
    if (r !== 'copiado' && r !== 'falhou') return;
    texto.textContent = r === 'copiado' ? 'Link copiado' : 'Não deu para copiar';
    clearTimeout(relogio); relogio = setTimeout(() => { texto.textContent = original; }, 2200);
  });
  async function soLink() {
    const url = location.origin + location.pathname;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: $('nome').textContent, url }); return 'enviado'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    try { await navigator.clipboard.writeText(url); return 'copiado'; } catch (e) { return 'falhou'; }
  }

  /* foto que não carregar vira o aviso "Foto em breve" */
  document.addEventListener('error', e => {
    const im = e.target;
    if (im instanceof HTMLImageElement && im.closest('.foto')) im.outerHTML = '<div class="ph"><svg><use href="#i-phone"/></svg><span>Foto em breve</span></div>';
  }, true);

  /* ---------- estatísticas anônimas ---------- */
  const E = window.Estat;
  if (!E) return;
  try {
    E.iniciar({});
    E.evento('produto', id, { nome: $('nome').textContent.slice(0, 80) }, { umaVez: true });
    $('wa').addEventListener('click', () => { E.evento('whatsapp', id, { produto: id }); E.enviar(); });
    const inicio = Date.now();
    let enviado = false;
    const aoSair = () => { if (!enviado) { enviado = true; E.evento('tempo', null, { segundos: Math.round((Date.now() - inicio) / 1000) }); } E.enviar(); };
    addEventListener('pagehide', aoSair);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') aoSair(); });
    setTimeout(() => E.enviar(), 1500);
  } catch (e) { /* estatística nunca atrapalha a página */ }
})();
