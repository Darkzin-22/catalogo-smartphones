/* Tudo o que o site mostra de um produto, num lugar só: nome arrumado, marca, link próprio, texto do WhatsApp,
   condições de pagamento, ficha técnica e destaques.
   Usado pelo catálogo (index.html), pela página de cada aparelho (js/pagina-produto.js)
   e pelo gerador dessas páginas (ferramentas/gera-paginas.js). */
(function (raiz) {
  const Regras = raiz && raiz.Regras ? raiz.Regras : (typeof require === 'function' ? require('./regras.js') : null);
  const SITE = 'https://smartphones.grupolojaodoqueima.com.br';

  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = c => 'R$\u00a0' + fmt.format(c / 100);

  /* ---------- nomes ---------- */
  const FIX = [[/\s+/g,' '],[/XIOAMI/,'XIAOMI'],[/IDEALPAD/,'IDEAPAD'],[/WIRELLES\b/,'WIRELESS'],[/BLACK VIEW/,'BLACKVIEW'],[/\bHOTWAVE\b/,'HOTWAV'],
    [/ (\d+\+)?\d+ ?GB/g,''],[/ RAM\b/g,''],[/60PRO\+/,'60 PRO+'],[/^IPHONE/,'APPLE IPHONE'],[/(^|CELULAR )SAMSUNG (A|S)(\d)/,'$1SAMSUNG GALAXY $2$3'],
    [/ - /,' '],[/C\/MICROFONE/,'C/ MICROFONE'],[/\s+/g,' ']];
  const CASE = {IPHONE:'iPhone',IDEAPAD:'IdeaPad',JBL:'JBL',QCY:'QCY',NFC:'NFC',FE:'FE',TV:'TV',HD:'HD',IPTV:'IPTV',BT:'BT',MI:'Mi','TYPE-C':'Type-C',MAGSAFE:'MagSafe',
    DE:'de',DO:'do',FF:'FF',POCO:'POCO',SE:'SE','16E':'16e','17E':'17e','60I':'60i','C100I':'C100i','C100X':'C100x','C75X':'C75x','X5C':'X5c','X7D':'X7d','60X':'60x',
    'PLAY20C':'Play20C','X8S':'X8s','C/':'c/','ECHO':'Echo'};
  function nice(raw) {
    let s = raw.trim().toUpperCase();
    for (const [a, b] of FIX) s = s.replace(a, b);
    return s.trim().split(' ').map(w => CASE[w] ?? (/\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' ');
  }
  const BRANDS = [[/AUDISAT/,'Audisat'],[/APPLE|IPHONE|AIRTAG/,'Apple'],[/SAMSUNG/,'Samsung'],[/MOTOROLA/,'Motorola'],[/XIAOMI|XIOAMI|REDMI|POCO/,'Xiaomi'],[/REALME/,'Realme'],
    [/BLACK ?VIEW/,'Blackview'],[/DOOGEE/,'Doogee'],[/HONOR/,'Honor'],[/INFINIX/,'Infinix'],[/HOTWAVE?\b/,'Hotwav'],[/ULEFONE/,'Ulefone'],[/JBL/,'JBL'],[/QCY/,'QCY'],
    [/AMAZON|ALEXA/,'Amazon'],[/LENOVO/,'Lenovo'],[/ACER/,'Acer'],[/AUDISAT/,'Audisat'],[/MONSTER/,'Monster'],[/MIBRO/,'Mibro'],[/BLACK SHARK/,'Black Shark']];
  const brandOf = n => (BRANDS.find(([re]) => re.test(n.toUpperCase())) || [0, 'Outras'])[1];
  const SO_5G = /GALAXY A36|\bS25 FE\b|EDGE 60 FUSION|NOTE 14 PRO\+|IPHONE 1[2-8]/i;   /* modelos que só existem em 5G */
  const PAYRE = /^(parcelamento|credi[aá]rio|cart[aã]o de cr[eé]dito)/i;
  const CATS = [{key:'celulares',cat:'Celulares',label:'Celulares'},{key:'tablets',cat:'Tablets',label:'Tablets'},{key:'notebooks',cat:'Notebooks',label:'Notebooks'},{key:'eletronicos',cat:'Eletrônicos',label:'Eletrônicos'}];

  /* linha do catálogo → produto pronto para desenhar */
  function item(r, { fichas = [], regras } = {}) {
    const cat = CATS.find(c => c.cat === r.category) || CATS[3];
    const nm = String(r.name || ''), lb = r.label ? String(r.label).replace(/\s+/g, ' ').trim() : '', both = lb + ' ' + nm;
    let name = lb || nice(nm);
    if (!lb && cat.key === 'celulares') name = name.replace(/^Celular /, '');
    const lines = String(r.description || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const ram = String(r.ram_info || '').replace(/\s*\+\s*/g, ' + ').replace(/\s*RAM$/i, '').trim();
    const it = {
      id: r.id, cat: cat.key, catLabel: cat.label, isPhone: cat.key === 'celulares', name, brand: brandOf(both),
      price: Number.isSafeInteger(r.price) ? r.price : 0, term: r.price_term,
      storage: String(r.storage_info || '').trim(), ram: ram ? ram + (/\d$/.test(ram) ? ' GB de RAM' : '') : '',
      is5g: /\b5G\b/i.test(both) || (cat.key === 'celulares' && SO_5G.test(both)), nfc: /\bNFC\b/i.test(both), isNew: !!r.nw,
      img: r.img, px: r.px, py: r.py, pz: r.pz,
      desc: lines.filter(l => !PAYRE.test(l) && !(l.length < 8 && !l.startsWith('•'))).map(l => l.replace(/^•\s*/, '')),
      facts: fichas.find(s => s.test.test(nm.replace(/BLACK VIEW/, 'BLACKVIEW'))) || null
    };
    it.pay = Regras ? Regras.pagamentos({ preco: it.price, prazo: Number.isSafeInteger(it.term) ? it.term : null, celular: it.isPhone }, regras) : {};
    return it;
  }
  /* produtos repetidos no banco (mesmo nome, preço e memória) aparecem uma vez só */
  const chave = r => [String(r.name || '').replace(/\s+/g, ' ').trim(), r.price, r.price_term, r.storage_info, r.ram_info].join('|');

  /* ---------- link próprio ----------
     /produto/iphone-16e-128gb-b5beee/ : o nome é só para ler; o que vale é o código no fim (começo do id no banco).
     Assim um link antigo continua funcionando mesmo que o nome do produto mude no painel (ver 404.html). */
  const codigo = id => String(id || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
  const limpa = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const slug = i => [limpa(i.name), limpa(i.storage.replace(/\s+/g, '')), codigo(i.id)].filter(Boolean).join('-').slice(-90).replace(/^-+/, '');
  const codigoDoLink = s => { const m = /(?:^|-)([a-z0-9]{6})\/?$/.exec(String(s || '').toLowerCase()); return m ? m[1] : ''; };
  const caminho = i => '/produto/' + slug(i) + '/';
  const link = i => SITE + caminho(i);

  /* ---------- textos ---------- */
  const nomeCompleto = i => i.name + (i.storage ? ' ' + i.storage : '');
  const especificacao = i => [i.storage, i.ram, i.is5g ? '5G' : ''].filter(Boolean).join(' · ');
  const precoTexto = c => money(c).replace('\u00a0', ' ');
  const waTexto = i => `Olá! Gostaria de um orçamento: ${nomeCompleto(i)}, que vi no catálogo por ${precoTexto(i.price)} à vista.`;
  const compartilhaTexto = i => `${nomeCompleto(i)} por ${precoTexto(i.price)} à vista no Lojão do Queima`;

  /* ---------- pedaços de página ---------- */
  const chipsHtml = i => [i.storage, i.ram, i.is5g ? '5G' : '', i.nfc ? 'NFC' : ''].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join('');
  function pagamentoHtml(i) {
    const p = i.pay;
    let h = `<div class="r main"><div class="k">À vista<small>Menor preço</small></div><div class="v">${money(i.price)}</div></div>`;
    if (p.semJuros) h += `<div class="r sj"><div class="k">Sem juros<small>Valor à vista em até ${p.semJuros.n}x, sem acréscimos</small></div><div class="v">${p.semJuros.n}x ${money(p.semJuros.v)}</div></div>`;
    if (p.card) h += `<div class="r"><div class="k">Mastercard com taxa<small>Valor à vista em até ${p.card.n}x · total ${money(p.card.total)}</small></div><div class="v">${p.card.n}x ${money(p.card.v)}</div></div>`;
    if (i.term) h += `<div class="r"><div class="k">A prazo<small>Crediário da loja</small></div><div class="v">${money(i.term)}</div></div>`;
    if (p.cred) h += i.isPhone
      ? `<div class="r"><div class="k">Crediário da loja<small>Valor a prazo em ${p.cred.n}x</small></div><div class="v">${p.cred.n}x ${money(p.cred.v)}</div></div>`
      : `<div class="r"><div class="k">Crediário da loja<small>Valor a prazo em até ${p.cred.n}x${p.cred.ref ? ' · parcela aproximada' : ''}</small></div><div class="v">${p.cred.n}x ${money(p.cred.v)}</div></div>`;
    return h;
  }
  function fichaHtml(i, titulo = 'h4') {
    if (!i.facts) return '';
    let host = '';
    try { host = new URL(i.facts.source).hostname.replace(/^www\./, ''); } catch (e) { host = ''; }
    return `<${titulo}>Ficha técnica</${titulo}><dl class="facts">${i.facts.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` +
      (host ? `<div class="src">Fonte: <a href="${esc(i.facts.source)}" target="_blank" rel="noopener">site do fabricante (${esc(host)})</a></div>` : '');
  }
  function destaquesHtml(i, titulo = 'h4') {
    if (!i.desc.length) return '';
    return `<${titulo}>Destaques</${titulo}><ul class="lines">${i.desc.map(l => { const m = l.match(/^([^:]{2,28}):\s*(.+)$/); return `<li>${m ? `<b>${esc(m[1])}:</b> ${esc(m[2])}` : esc(l)}</li>`; }).join('')}</ul>`;
  }

  /* botão Compartilhar: no celular abre a lista de aplicativos (WhatsApp, Instagram…); no computador copia o link.
     Devolve 'enviado', 'copiado', 'cancelado' ou 'falhou'. */
  async function compartilhar(i, nav = raiz && raiz.navigator) {
    const url = link(i), text = compartilhaTexto(i);
    const toque = !!(raiz && raiz.matchMedia && raiz.matchMedia('(pointer: coarse)').matches);
    if (toque && nav && nav.share) {
      try { await nav.share({ title: nomeCompleto(i), text, url }); return 'enviado'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    try { await nav.clipboard.writeText(url); return 'copiado'; } catch (e) { return 'falhou'; }
  }

  const Produto = { SITE, CATS, esc, money, nice, brandOf, SO_5G, PAYRE, item, chave, codigo, slug, codigoDoLink, caminho, link, nomeCompleto, especificacao, precoTexto, waTexto, compartilhaTexto, chipsHtml, pagamentoHtml, fichaHtml, destaquesHtml, compartilhar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Produto;
  if (raiz) raiz.Produto = Produto;
})(typeof window !== 'undefined' ? window : null);
