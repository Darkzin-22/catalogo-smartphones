/* Painel: visualizações do catálogo de celulares (quantos clientes entraram, aparelhos mais vistos e mais pedidos,
   marcas, até onde foram...). Os números vêm da função cel_painel_estatisticas do Supabase.
   Tudo que vem dos eventos é texto de fora: sempre escapado, e só mostramos fotos do próprio site. */
(function (raiz) {
  const DIA = 86400000;
  const meiaNoite = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const chaveDia = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const deChave = k => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };

  function desdeDoPeriodo(periodo, agora = new Date()) {
    const hoje = meiaNoite(agora);
    if (periodo === 'hoje') return hoje;
    if (periodo === '7' || periodo === '30') return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (Number(periodo) - 1));
    return null;
  }

  /* um item por dia, do início do período (ou do primeiro dia com visita) até hoje */
  function diasCompletos(porDia, inicio, agora = new Date()) {
    const mapa = new Map(porDia.map(d => [d.dia, d]));
    const chaves = [...mapa.keys()].sort();
    let d = inicio ? meiaNoite(inicio) : (chaves.length ? deChave(chaves[0]) : null);
    if (!d) return [];
    const fim = meiaNoite(agora);
    const r = [];
    for (; d <= fim; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const k = chaveDia(d);
      const v = mapa.get(k);
      r.push({ dia: k, visitas: v ? Number(v.visitas) || 0 : 0, visitantes: v ? Number(v.visitantes) || 0 : 0 });
    }
    return r;
  }

  /* topo do gráfico com no máximo 4 faixas de 1, 2 ou 5 × 10^n */
  function escala(maior) {
    if (!(maior > 0)) return { max: 1, passos: [0, 1] };
    let passo = 1;
    for (let p = 1; ; p *= 10) {
      const achou = [1, 2, 5].map(k => k * p).find(s => Math.ceil(maior / s) <= 4);
      if (achou) { passo = achou; break; }
    }
    const faixas = Math.ceil(maior / passo);
    return { max: faixas * passo, passos: Array.from({ length: faixas + 1 }, (_, i) => i * passo) };
  }

  function fotoSegura(src, supabaseUrl) {
    if (typeof src !== 'string') return null;
    if (/^img\/[0-9a-f]{32}\.webp$/.test(src)) return '../' + src;
    const prefixo = supabaseUrl ? supabaseUrl.replace(/\/+$/, '') + '/storage/v1/object/public/fotos/celulares/' : null;
    if (prefixo && src.startsWith(prefixo) && /^(?:[\w-]+\/)*[\w-]+\.(?:webp|png|jpe?g)$/i.test(src.slice(prefixo.length))) return src;
    return null;
  }

  /* junta os números de cada aparelho com o nome e a foto; "gostaram mais" = mais pedidos no WhatsApp, depois mais vistos */
  function rankings(lista, produtos) {
    const porId = new Map((produtos || []).map(p => [p.id, p]));
    const itens = (lista || []).filter(x => x && typeof x.id === 'string').map(x => {
      const p = porId.get(x.id);
      return { id: x.id, nome: p ? p.nome : 'Produto apagado', foto: p ? p.foto : null, vistas: Number(x.vistas) || 0, pessoas: Number(x.pessoas) || 0, pedidos: Number(x.pedidos) || 0 };
    });
    return {
      vistos: itens.filter(i => i.vistas > 0).sort((a, b) => (b.vistas - a.vistas) || (b.pedidos - a.pedidos)),
      pedidos: itens.filter(i => i.pedidos > 0).sort((a, b) => (b.pedidos - a.pedidos) || (b.vistas - a.vistas)),
      todos: itens.sort((a, b) => (b.pedidos - a.pedidos) || (b.vistas - a.vistas))
    };
  }

  const pct = (n, total) => (total > 0 ? Math.min(100, Math.round((n / total) * 100)) : 0);
  function tempo(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    const m = Math.floor(s / 60), r = s % 60;
    if (!m) return `${r} s`;
    return r ? `${m} min ${r} s` : `${m} min`;
  }

  const ORIGENS = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', google: 'Google', direto: 'Link direto', outro: 'Outro site' };
  function juntaOrigens(origens) {
    const r = [];
    for (const o of origens || []) {
      const chave = ORIGENS[o.origem] ? o.origem : 'outro';
      const ja = r.find(x => x.chave === chave);
      if (ja) ja.n += Number(o.n) || 0; else r.push({ chave, nome: ORIGENS[chave], n: Number(o.n) || 0 });
    }
    return r.sort((a, b) => b.n - a.n);
  }

  const logica = { desdeDoPeriodo, diasCompletos, escala, fotoSegura, pct, tempo, juntaOrigens, rankings };
  if (typeof module !== 'undefined' && module.exports) module.exports = logica;
  if (typeof window === 'undefined' || !raiz.Painel) return;

  /* ---------- tela ---------- */
  const Painel = raiz.Painel;
  const esc = Painel.esc;
  const cfg = raiz.CATALOGO_CONFIG || {};
  const num = n => Number(n || 0).toLocaleString('pt-BR');
  const PERIODOS = [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias'], ['tudo', 'Tudo']];
  const PARTES = [['top', 'Destaques (começo)'], ['novidades', 'Novidades'], ['marcas', 'Marcas'], ['faixas', 'Faixas de preço'], ['catalogo', 'Catálogo completo'], ['pagamento', 'Formas de pagamento'], ['rodape', 'Fim da página']];
  const APARELHOS = { celular: ['Celular', 'var(--v-serie-1)'], computador: ['Computador', 'var(--v-serie-2)'] };
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const diaCurto = k => { const d = deChave(k); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const diaLongo = k => `${SEMANA[deChave(k).getDay()]}, ${diaCurto(k)}`;

  let periodo = '30';
  let pedido = 0;
  let produtos = null;
  let ultimoDias = null;
  let dica = null;

  function stat(rotulo, valor, nota) {
    return `<div class="cartao stat"><span class="stat-rotulo">${rotulo}</span><b class="stat-valor">${valor}</b>${nota ? `<span class="stat-nota">${nota}</span>` : ''}</div>`;
  }

  /* gráfico de colunas: visitas por dia (uma série, uma cor) */
  function grafico(caixa, dias) {
    const largura = Math.max(280, caixa.clientWidth || 600);
    const altura = 220, esq = 36, dir = 8, topo = 18, base = 26;
    const w = largura - esq - dir, h = altura - topo - base;
    const { max, passos } = escala(Math.max(...dias.map(d => d.visitas)));
    const faixa = w / dias.length;
    const barra = Math.max(2, Math.min(24, faixa - 2));
    const y = v => topo + h - (v / max) * h;
    const pico = dias.reduce((m, d, i) => (d.visitas > dias[m].visitas ? i : m), 0);
    const cada = Math.ceil(dias.length / Math.max(2, Math.floor(w / 56)));
    let svg = `<svg viewBox="0 0 ${largura} ${altura}" width="${largura}" height="${altura}" role="img" aria-label="Visitas por dia, de ${diaCurto(dias[0].dia)} a ${diaCurto(dias[dias.length - 1].dia)}. O maior dia teve ${num(dias[pico].visitas)} visitas.">`;
    for (const p of passos) {
      svg += `<line class="${p ? 'grade' : 'eixo'}" x1="${esq}" x2="${largura - dir}" y1="${y(p)}" y2="${y(p)}"/>`;
      svg += `<text class="tique" x="${esq - 6}" y="${y(p) + 4}" text-anchor="end">${num(p)}</text>`;
    }
    dias.forEach((d, i) => {
      const cx = esq + faixa * i + faixa / 2;
      const alto = (d.visitas / max) * h;
      if (alto > 0) {
        const r = Math.min(4, alto, barra / 2), x0 = cx - barra / 2, x1 = cx + barra / 2, yb = topo + h, yt = yb - alto;
        svg += `<path class="coluna" data-i="${i}" d="M${x0},${yb}V${yt + r}Q${x0},${yt} ${x0 + r},${yt}H${x1 - r}Q${x1},${yt} ${x1},${yt + r}V${yb}Z"/>`;
      }
      if (i % cada === 0 || i === dias.length - 1) {
        if (i === dias.length - 1 && i % cada !== 0 && (i % cada) < cada * 0.6) { /* evita rótulo grudado no anterior */ } else svg += `<text class="tique" x="${cx}" y="${altura - 8}" text-anchor="middle">${diaCurto(d.dia)}</text>`;
      }
      svg += `<rect class="alvo" data-i="${i}" x="${esq + faixa * i}" y="${topo}" width="${faixa}" height="${h}" tabindex="0" aria-label="${diaLongo(d.dia)}: ${d.visitas} visitas, ${d.visitantes} clientes"/>`;
    });
    if (dias[pico].visitas > 0) {
      const cx = esq + faixa * pico + faixa / 2;
      svg += `<text class="rotulo-pico" x="${Math.min(Math.max(cx, esq + 12), largura - dir - 12)}" y="${y(dias[pico].visitas) - 6}" text-anchor="middle">${num(dias[pico].visitas)}</text>`;
    }
    svg += '</svg>';
    caixa.innerHTML = svg;
  }

  function mostraDica(alvo, dias) {
    const d = dias[Number(alvo.dataset.i)];
    if (!d || !dica) return;
    dica.replaceChildren();
    const v = document.createElement('b'); v.textContent = `${num(d.visitas)} visitas`;
    const c = document.createElement('span'); c.textContent = `${num(d.visitantes)} clientes`;
    const t = document.createElement('span'); t.className = 'dica-dia'; t.textContent = diaLongo(d.dia);
    dica.append(v, c, t);
    dica.hidden = false;
    const caixa = dica.parentElement.getBoundingClientRect();
    const r = alvo.getBoundingClientRect();
    const x = Math.min(Math.max(r.left + r.width / 2 - caixa.left, 70), caixa.width - 70);
    dica.style.left = x + 'px';
    dica.parentElement.querySelectorAll('.coluna.ativa').forEach(c => c.classList.remove('ativa'));
    const col = dica.parentElement.querySelector(`.coluna[data-i="${alvo.dataset.i}"]`);
    if (col) col.classList.add('ativa');
  }
  function escondeDica() {
    if (!dica) return;
    dica.hidden = true;
    dica.parentElement.querySelectorAll('.coluna.ativa').forEach(c => c.classList.remove('ativa'));
  }

  /* lista com nome, barra e um número por linha */
  function lista(itens, { total, mostra = i => i.n, nota } = {}) {
    const maior = Math.max(1, ...itens.map(i => i.n));
    return `<ul class="medidores">${itens.map(i => `
      <li><span class="med-nome">${i.nomeHtml || esc(i.nome)}${nota ? `<span class="med-nota">${nota(i)}</span>` : ''}</span>
        <span class="med-trilho"><i style="width:${Math.max(i.n > 0 ? 1.5 : 0, (i.n / (total || maior)) * 100)}%"></i></span>
        <b class="med-valor">${mostra(i)}</b></li>`).join('')}</ul>`;
  }

  function listaAparelhos(itens, campo, nota) {
    if (!itens.length) return '<p class="fraco">Nenhum ainda.</p>';
    const maior = Math.max(1, ...itens.map(f => f[campo]));
    return `<ol class="fotos-rank">${itens.map((f, i) => {
      const src = fotoSegura(f.foto, cfg.supabaseUrl);
      const n = f[campo];
      return `<li>
        <span class="rank-img">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}<i class="rank-pos">${i + 1}</i></span>
        <span class="rank-texto"><b>${esc(f.nome)}</b><span>${esc(nota(f))}</span>
          <span class="med-trilho fino"><i style="width:${Math.max(n > 0 ? 2 : 0, (n / maior) * 100)}%"></i></span></span>
        <b class="med-valor">${num(n)}</b></li>`;
    }).join('')}</ol>`;
  }

  function desenha(corpo, est) {
    const t = est.totais || {};
    if (!(Number(t.visitas) > 0)) {
      corpo.innerHTML = '<div class="cartao vazio"><b>Ainda não há visitas neste período.</b><p class="fraco">Quando os clientes abrirem o site, os números aparecem aqui. As suas visitas (deste aparelho) não contam.</p></div>';
      return;
    }
    const rk = rankings(est.produtos, produtos);
    const marcas = (est.marcas || []).filter(m => m && m.marca).map(m => ({ nome: String(m.marca).slice(0, 60), n: Number(m.n) || 0 }));
    const dias = diasCompletos(est.por_dia || [], desdeDoPeriodo(periodo));
    ultimoDias = dias;
    const secoes = new Map((est.secoes || []).map(s => [s.secao, Number(s.visitas) || 0]));
    const origens = juntaOrigens(est.origens);
    const totalOrigens = origens.reduce((s, o) => s + o.n, 0);
    const aparelhos = (est.dispositivos || []).filter(d => APARELHOS[d.tipo]).map(d => ({ tipo: d.tipo, n: Number(d.n) || 0 }))
      .sort((a, b) => Object.keys(APARELHOS).indexOf(a.tipo) - Object.keys(APARELHOS).indexOf(b.tipo));
    const totalAparelhos = aparelhos.reduce((s, a) => s + a.n, 0);

    corpo.innerHTML = `
      <div class="stats">
        ${stat('Clientes', num(t.visitantes), 'pessoas diferentes')}
        ${stat('Visitas', num(t.visitas), 'vezes que abriram o site')}
        ${stat('Produtos abertos', num(t.aberturas), 'vezes que abriram um aparelho')}
        ${stat('Pedidos no WhatsApp', num(t.pedidos), `${num(t.whatsapp)} toques no WhatsApp ao todo`)}
        ${stat('Tempo médio', tempo(t.tempo_medio_s), 'por visita')}
      </div>
      ${dias.length > 1 ? `
      <section class="cartao bloco-v">
        <h3>Visitas por dia</h3>
        <div class="grafico-caixa"><div class="grafico" data-grafico></div><div class="dica" role="tooltip" hidden></div></div>
        <details class="tabela-ver"><summary>Ver em tabela</summary>
          <table class="tabela"><thead><tr><th>Dia</th><th>Visitas</th><th>Clientes</th></tr></thead>
          <tbody>${dias.slice().reverse().map(d => `<tr><td>${diaLongo(d.dia)}</td><td>${num(d.visitas)}</td><td>${num(d.visitantes)}</td></tr>`).join('')}</tbody></table>
        </details>
      </section>` : ''}
      <div class="duas">
        <section class="cartao bloco-v">
          <h3>Até onde foram</h3>
          <p class="fraco pequeno-texto">De cada 100 visitas, quantas chegaram a cada parte do catálogo.</p>
          ${lista(PARTES.map(([k, nome]) => ({ nome, n: pct(secoes.get(k) || 0, Number(t.visitas)) })), { total: 100, mostra: i => `${i.n}%` })}
        </section>
        <section class="cartao bloco-v">
          <h3>De onde vieram</h3>
          ${origens.length ? lista(origens, { mostra: i => `${pct(i.n, totalOrigens)}%`, nota: i => `${num(i.n)} visitas` }) : '<p class="fraco">Nenhuma ainda.</p>'}
          <h3 class="sub">Celular ou computador</h3>
          ${totalAparelhos ? `
          <div class="segmentos" role="img" aria-label="${aparelhos.map(a => `${APARELHOS[a.tipo][0]}: ${pct(a.n, totalAparelhos)}%`).join(', ')}">
            ${aparelhos.filter(a => a.n > 0).map(a => `<span style="flex-grow:${a.n};background:${APARELHOS[a.tipo][1]}" title="${APARELHOS[a.tipo][0]}: ${num(a.n)} visitas">${pct(a.n, totalAparelhos) >= 12 ? `${pct(a.n, totalAparelhos)}%` : ''}</span>`).join('')}
          </div>
          <ul class="legenda">${aparelhos.map(a => `<li><i style="background:${APARELHOS[a.tipo][1]}"></i>${APARELHOS[a.tipo][0]} <span class="fraco">${num(a.n)}</span></li>`).join('')}</ul>` : '<p class="fraco">Nenhuma ainda.</p>'}
        </section>
      </div>
      <div class="duas">
        <section class="cartao bloco-v">
          <h3>Os que os clientes mais gostaram</h3>
          <p class="fraco pequeno-texto">Aparelhos com mais pedidos de orçamento no WhatsApp.</p>
          ${listaAparelhos(rk.pedidos.slice(0, 10), 'pedidos', f => `${num(f.vistas)} vezes aberto`)}
        </section>
        <section class="cartao bloco-v">
          <h3>Mais vistos</h3>
          <p class="fraco pequeno-texto">Quantas vezes abriram a página de cada aparelho.</p>
          ${listaAparelhos(rk.vistos.slice(0, 10), 'vistas', f => `${num(f.pessoas)} ${f.pessoas === 1 ? 'pessoa' : 'pessoas'}`)}
        </section>
      </div>
      <section class="cartao bloco-v">
        <h3>Marcas mais escolhidas</h3>
        <p class="fraco pequeno-texto">Toques nas marcas do site (Apple, Samsung, Xiaomi…).</p>
        ${marcas.length ? lista(marcas.slice(0, 10), { mostra: i => num(i.n) }) : '<p class="fraco">Nenhuma ainda.</p>'}
      </section>
      ${rk.todos.length ? `<details class="cartao bloco-v todos-ver">
        <summary><h3>Todos os aparelhos procurados</h3><span class="fraco pequeno-texto">${num(rk.todos.length)}</span></summary>
        <div class="tabela-rola"><table class="tabela">
          <thead><tr><th>Aparelho</th><th>Vezes aberto</th><th>Pessoas</th><th>Pedidos no WhatsApp</th></tr></thead>
          <tbody>${rk.todos.map(m => `<tr><td>${esc(m.nome)}</td><td>${num(m.vistas)}</td><td>${num(m.pessoas)}</td><td>${num(m.pedidos)}</td></tr>`).join('')}</tbody>
        </table></div>
      </details>` : ''}`;

    const caixa = corpo.querySelector('[data-grafico]');
    if (caixa) {
      dica = corpo.querySelector('.dica');
      grafico(caixa, dias);
      const ativa = e => { const a = e.target.closest && e.target.closest('.alvo'); if (a) mostraDica(a, ultimoDias); };
      caixa.addEventListener('pointerover', ativa);
      caixa.addEventListener('focusin', ativa);
      caixa.addEventListener('pointerleave', escondeDica);
      caixa.addEventListener('focusout', escondeDica);
    }
  }

  async function carrega(secao) {
    const corpo = secao.querySelector('[data-corpo]');
    const meu = ++pedido;
    corpo.classList.add('recarregando');
    try {
      const [est, lista] = await Promise.all([Painel.api.estatisticas(desdeDoPeriodo(periodo)), produtos ? Promise.resolve(produtos) : Painel.api.listaProdutos()]);
      if (meu !== pedido) return;
      produtos = lista;
      desenha(corpo, est || {});
    } catch (e) {
      if (meu !== pedido) return;
      corpo.innerHTML = `<p class="erro">Não foi possível carregar as visualizações. ${esc(e.message || '')}</p>`;
    } finally {
      if (meu === pedido) corpo.classList.remove('recarregando');
    }
  }

  function monta(secao) {
    secao.innerHTML = `
      <h2>Visitas</h2>
      <p class="fraco">Como os clientes usam o site. Só contamos as visitas (sem nome nem telefone) e as suas não entram na conta.</p>
      <div class="periodos" role="group" aria-label="Período">
        ${PERIODOS.map(([v, t]) => `<button type="button" class="botao claro pequeno" data-periodo="${v}" aria-pressed="${v === periodo}">${t}</button>`).join('')}
      </div>
      <div data-corpo><p class="carregando">Carregando…</p></div>`;
    secao.querySelector('.periodos').addEventListener('click', e => {
      const b = e.target.closest('[data-periodo]');
      if (!b || b.dataset.periodo === periodo) return;
      periodo = b.dataset.periodo;
      secao.querySelectorAll('[data-periodo]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.periodo === periodo)));
      carrega(secao);
    });
    let espera = 0;
    raiz.addEventListener('resize', () => {
      clearTimeout(espera);
      espera = setTimeout(() => { const c = secao.querySelector('[data-grafico]'); if (c && ultimoDias && !secao.hidden) grafico(c, ultimoDias); }, 150);
    });
  }

  /* toda vez que abre a aba, busca os números de novo */
  Painel.abas.visualizacoes = { monta, mostra: carrega };
})(typeof window !== 'undefined' ? window : globalThis);
