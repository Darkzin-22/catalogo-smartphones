/* Estatísticas anônimas do catálogo de celulares: visitas, até onde o cliente foi, aparelhos abertos,
   pedidos de orçamento no WhatsApp e marcas escolhidas no filtro.
   Nada pessoal: o aparelho ganha um número sorteado, sem nome, telefone ou endereço.
   Os eventos vão em lotes de até 50 para a função cel_registrar_eventos do Supabase.
   O aparelho do dono (marcado ao entrar no painel) não é contado. */
(function (raiz) {
  const MEIA_HORA = 30 * 60 * 1000;
  const LOTE = 50;

  function origem(referrer, busca, meuHost) {
    const utm = (new URLSearchParams(busca || '').get('utm_source') || '').toLowerCase();
    const ref = String(referrer || '').toLowerCase();
    let host = '';
    try { host = ref ? new URL(ref).hostname : ''; } catch (e) { host = ''; }
    if (meuHost && host === meuHost) host = '';
    const fonte = utm || host;
    if (!fonte) return 'direto';
    if (/whatsapp|wa\.me/.test(fonte)) return 'whatsapp';
    if (/instagram/.test(fonte)) return 'instagram';
    if (/facebook|fb\.|^fb$/.test(fonte)) return 'facebook';
    if (/google/.test(fonte)) return 'google';
    return 'outro';
  }

  function interna(referrer, meuHost) {
    try { return !!meuHost && new URL(String(referrer || '')).hostname === meuHost; } catch (e) { return false; }
  }

  const sorteio = () => (raiz && raiz.crypto && raiz.crypto.randomUUID ? raiz.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

  function criaEstat({ fetch, storage, cfg, agora = () => Date.now(), ambiente = {} }) {
    const fila = [];
    const vistas = new Set();
    let dadosVisita = null; /* detalhe do evento 'visita', repetido quando a visita expira */
    const ler = k => { try { return storage.getItem(k); } catch (e) { return null; } };
    const gravar = (k, v) => { try { storage.setItem(k, v); } catch (e) { /* sem espaço ou modo privado */ } };
    const dono = () => ler('cat_dono') === '1';
    const ligado = () => !!(cfg && cfg.supabaseUrl && cfg.supabaseKey);

    let novo = false;
    let visitante = ler('cel_visitante');
    if (!visitante) { visitante = sorteio(); novo = true; gravar('cel_visitante', visitante); }

    function visitaAtual() {
      let v = null;
      try { v = JSON.parse(ler('cel_visita') || 'null'); } catch (e) { v = null; }
      const t = agora();
      let nova = false;
      if (!v || !v.id || t - v.ultimo > MEIA_HORA) { v = { id: sorteio(), ultimo: t }; nova = true; vistas.clear(); }
      v.ultimo = t;
      gravar('cel_visita', JSON.stringify(v));
      return { id: v.id, nova };
    }

    function evento(tipo, alvo, detalhe, opcoes) {
      if (dono()) return;
      const { id, nova } = visitaAtual();
      if (nova && tipo !== 'visita' && dadosVisita) fila.push({ tipo: 'visita', visitante, visita: id, alvo: null, detalhe: { ...dadosVisita, novo: false } });
      if (opcoes && opcoes.umaVez) {
        const chave = `${tipo}|${alvo}`;
        if (vistas.has(chave)) return;
        vistas.add(chave);
      }
      fila.push({ tipo, visitante, visita: id, alvo: alvo == null ? null : String(alvo).slice(0, 120), detalhe: detalhe || null });
    }

    function iniciar({ fundo } = {}) {
      dadosVisita = { origem: origem(ambiente.referrer, ambiente.busca, ambiente.host), dispositivo: ambiente.celular ? 'celular' : 'computador', novo, fundo: fundo || 'original' };
      /* passou da página de um aparelho para o catálogo (ou o contrário): é a mesma visita, não conta de novo */
      if (interna(ambiente.referrer, ambiente.host) && !visitaAtual().nova) return;
      evento('visita', null, dadosVisita);
    }

    function enviar() {
      if (!fila.length) return;
      if (!ligado() || dono()) { fila.length = 0; return; }
      const url = cfg.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/rpc/cel_registrar_eventos';
      while (fila.length) {
        const lote = fila.splice(0, LOTE);
        try {
          Promise.resolve(fetch(url, { method: 'POST', keepalive: true, headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ lote }) })).catch(() => {});
        } catch (e) { /* sem rede: as estatísticas dessa vez se perdem, o site segue normal */ }
      }
    }

    return { iniciar, evento, enviar, get pendentes() { return fila.length; }, get visitante() { return visitante; } };
  }

  const exporta = { criaEstat, origem };
  if (typeof module !== 'undefined' && module.exports) module.exports = exporta;

  if (raiz && raiz.document) {
    const est = criaEstat({
      fetch: (...a) => raiz.fetch(...a),
      storage: raiz.localStorage,
      cfg: raiz.CATALOGO_CONFIG,
      ambiente: {
        referrer: raiz.document.referrer,
        busca: raiz.location.search,
        host: raiz.location.hostname,
        celular: !!(raiz.matchMedia && raiz.matchMedia('(pointer: coarse)').matches) || raiz.innerWidth < 820
      }
    });
    setInterval(() => est.enviar(), 5000);
    raiz.Estat = Object.assign(est, exporta);
  }
})(typeof window !== 'undefined' ? window : null);
