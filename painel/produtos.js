/* Painel: lista de produtos, formulário de edição e novo item.
   As parcelas são calculadas sozinhas com as mesmas regras do site (js/regras.js):
   cartão = valor à vista em até 21x com a taxa da maquininha; crediário = valor a prazo em até 18x;
   celulares acima de R$ 1.200,00 = valor à vista em até 10x sem juros. */
(function (raiz) {
  const Regras = raiz && raiz.Regras ? raiz.Regras : require('../js/regras.js');
  const CATEGORIAS = ['Celulares', 'Tablets', 'Notebooks', 'Eletrônicos'];
  const ERRO_PRECO = 'Digite um valor como 1.299,99';
  const MAX_VITRINE = 12;

  /* ---------- contas e regras (testadas em testes/painel.test.js) ---------- */
  function previa(precoTexto, prazoTexto, categoria, config) {
    const preco = Regras.paraCentavos(precoTexto);
    const prazoVazio = !String(prazoTexto ?? '').trim();
    const prazo = prazoVazio ? null : Regras.paraCentavos(prazoTexto);
    if (preco == null) return { ok: false, erro: 'À vista: ' + ERRO_PRECO };
    if (!prazoVazio && prazo == null) return { ok: false, erro: 'A prazo: ' + ERRO_PRECO };
    const c = Regras.normalizaConfig(config);
    const celular = categoria === 'Celulares';
    const pg = Regras.pagamentos({ preco, prazo, celular }, c);
    const linhas = [];
    if (pg.semJuros) linhas.push({ chave: 'semjuros', titulo: 'Sem juros', texto: `${pg.semJuros.n}x de ${Regras.brl(pg.semJuros.v)}`, nota: `celular acima de ${Regras.brl(c.sem_juros_minimo)}, sem acréscimos` });
    else if (c.sem_juros_parcelas > 1) linhas.push({ chave: 'semjuros', titulo: 'Sem juros', texto: 'Não entra', nota: celular ? `só celulares acima de ${Regras.brl(c.sem_juros_minimo)}` : 'só para celulares', fraco: true });
    if (pg.card) linhas.push({ chave: 'cartao', titulo: 'Cartão com taxa', texto: `${pg.card.n}x de ${Regras.brl(pg.card.v)}`, nota: `valor à vista + taxa ${Regras.taxaTexto(c.taxa_cartao)} · total ${Regras.brl(pg.card.total)}` });
    if (pg.cred) linhas.push({ chave: 'prazo', titulo: 'Crediário', texto: `${pg.cred.n}x de ${Regras.brl(pg.cred.v)}`, nota: `valor a prazo · total ${Regras.brl(pg.cred.total)}` });
    else linhas.push({ chave: 'prazo', titulo: 'Crediário', texto: 'Sem valor a prazo', nota: 'preencha "A prazo" para mostrar o crediário', fraco: true });
    return { ok: true, preco, prazo, linhas, pagamentos: pg };
  }

  function idNovo() {
    if (raiz && raiz.crypto && raiz.crypto.randomUUID) return raiz.crypto.randomUUID();
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function ordemNoFim(categoria, produtos) {
    const daCategoria = produtos.filter(p => p.categoria === categoria);
    const lista = daCategoria.length ? daCategoria : produtos;
    return lista.length ? Math.max(...lista.map(p => p.ordem || 0)) + 10 : 0;
  }

  /* troca o produto com o vizinho de cima (-1) ou de baixo (+1) da mesma categoria; devolve só o que mudou */
  function trocaVizinho(produtos, id, direcao) {
    const alvo = produtos.find(p => p.id === id);
    if (!alvo) return [];
    const grupo = produtos.filter(p => p.categoria === alvo.categoria).map((p, i) => ({ ...p, _i: i }))
      .sort((a, b) => (a.ordem - b.ordem) || (a._i - b._i));
    const pos = grupo.findIndex(p => p.id === id);
    const outro = pos + direcao;
    if (outro < 0 || outro >= grupo.length) return [];
    const original = new Map(grupo.map(p => [p.id, p.ordem]));
    const repetida = new Set(grupo.map(p => p.ordem)).size !== grupo.length;
    if (repetida) { const base = grupo[0].ordem; grupo.forEach((p, i) => { p.ordem = base + i * 10; }); }
    const a = grupo[pos].ordem;
    grupo[pos].ordem = grupo[outro].ordem;
    grupo[outro].ordem = a;
    return grupo.filter(p => p.ordem !== original.get(p.id)).map(({ _i, ...p }) => p);
  }

  const limpa = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);

  function lerFormulario(campos, base) {
    const prazoVazio = !String(campos.preco_prazo ?? '').trim();
    return {
      id: base.id,
      nome: limpa(campos.nome, 120).replace(/\s+/g, ' '),
      categoria: CATEGORIAS.includes(campos.categoria) ? campos.categoria : 'Celulares',
      ordem: base.ordem || 0,
      visivel: !!campos.visivel,
      novidade: !!campos.novidade,
      preco: Regras.paraCentavos(campos.preco),
      preco_prazo: prazoVazio ? null : Regras.paraCentavos(campos.preco_prazo),
      armazenamento: limpa(campos.armazenamento, 40),
      ram: limpa(campos.ram, 40),
      descricao: limpa(campos.descricao, 6000),
      foto: typeof base.foto === 'string' ? base.foto : ''
    };
  }

  /* liga/desliga um produto na vitrine do topo, sem passar do limite */
  function mudaVitrine(vitrine, id, ligado) {
    const lista = (Array.isArray(vitrine) ? vitrine : []).filter(x => x !== id);
    if (ligado) { if (lista.length >= MAX_VITRINE) return null; lista.push(id); }
    return lista;
  }

  function busca(produtos, termo, categoria) {
    const t = Regras.slug(termo).replace(/-/g, ' ');
    return produtos.filter(p => (!categoria || p.categoria === categoria) &&
      (!t || Regras.slug(`${p.nome} ${p.armazenamento || ''} ${p.ram || ''}`).replace(/-/g, ' ').includes(t)));
  }

  /* ---------- conferência dos produtos ----------
     Avisos automáticos (somem sozinhos quando o produto é corrigido) e as observações da revisão de dezembro de 2026,
     em que cada foto e cada caixa foi conferida (somem quando o dono toca em "Já conferi"). Nada muda sozinho. */
  const REVISAO = {
    '950e3f0b-434e-4de0-a14e-5754f919fc69': 'Memória RAM: a linha iPhone 17 Pro tem 12 GB; aqui está 8 GB. Confira na caixa.',
    '7e4b88f7-91da-49a8-a3ac-e7ee8277bd29': 'Memória RAM: a linha iPhone 17 Pro tem 12 GB; aqui está 8 GB. Confira na caixa.',
    'ef29b6e6-69ea-4691-a7b6-beda397e7885': 'Memória RAM: o Moto G56 tem 8 GB; os 12 GB devem estar somando a RAM Boost (virtual). Confira na caixa.',
    'af0e6ea1-f08e-417d-b9dc-2aa6d16580e3': 'Memória RAM: a caixa na foto mostra 12 GB, mas aqui está "4+4 GB". Confira na caixa.',
    'a64e4b1b-2d14-4064-a218-d23b054f5ec0': 'Memória RAM: "12" soma a memória virtual (a caixa diz 12GB* = 4 GB + 8 GB virtuais). O outro Realme Note 70 diz 4 GB.',
    '32a4b28e-789e-4331-a779-9f1aadb091eb': 'A prazo 33% acima do à vista (a maioria fica entre 20% e 31%). E a RAM "6 GB (2+4 GB)" aparece como 6 GB: são 2 GB + 4 GB virtuais.',
    '857781a4-db87-420b-a572-938d4e5487b9': 'Não é um AirTag da Apple: a caixa é da Audisat (Pack 4), compatível com o app Buscar. O nome e a descrição prometem recursos do AirTag original (UWB, Busca Precisa).',
    'aeb094f8-3642-4b60-98dd-662e7e9be28b': 'A descrição é de um carregador de tomada (Bivolt, porta USB-A). A caixa na foto é do power bank magnético de 5000 mAh.',
    'ead8b4e8-76ae-4096-ba30-5f8747ed7c5f': 'A descrição diz Wi-Fi 6 e "Vega OS", mas a caixa na foto diz Wi-Fi 5.',
    '2d11fd68-f473-446a-a898-952b1b4c3373': 'A descrição termina com uma palavra solta ("Qual").',
    'd58b8e93-14c1-4b67-a35a-b0818ef69722': 'A foto mostra a caixa de 128 GB, mas este é o de 64 GB.',
    '59e1c51e-22ca-464f-a99a-1adb10efb5b3': 'A foto mostra a caixa de 128 GB, mas este é o de 256 GB.',
    'cff30058-0f1c-43f7-aeb2-02c87545d0c5': 'A foto parece ser de outra loja (logotipo "10X" no fundo).',
    '533f1cd3-7699-4287-bc4d-9720620673be': 'Foto muito pequena (é um recorte da foto do iPhone 15 de 128 GB).',
    '0a5f674f-e8b2-458a-ae9e-83c7732af5d5': 'Foto muito pequena (é um recorte da foto da versão de 128 GB).',
    '21cf4b93-d143-4018-9849-e49600294f9e': 'A etiqueta de preço na foto parece diferente do preço a prazo do site.',
    'e233addb-dcbe-412e-b56e-1960d67d0964': 'A foto mostra a etiqueta de preço (fica velha quando o preço muda).',
    '9cadead6-7bb3-4fda-ae77-bc41ae5b0625': 'A foto mostra a etiqueta de preço (fica velha quando o preço muda).',
    'c10794e6-1985-4fbe-a3ef-2e8f49170a0d': 'A foto mostra a etiqueta de preço (fica velha quando o preço muda).',
    'd5ab77dc-1617-4eee-a99b-deddfad3e3b1': 'Echo Dot mais caro que o Echo Spot (que tem tela). Confira o preço à vista.'
  };
  const NOME_ERRADO = [[/HOTWAVE/i, 'A marca se escreve HOTWAV (sem o E).'], [/XIOAMI/i, 'Erro de digitação: XIOAMI → XIAOMI.'], [/IDEALPAD/i, 'Erro de digitação: IDEALPAD → IDEAPAD.'],
    [/WIRELLES\b/i, 'Erro de digitação: WIRELLES → WIRELESS.'], [/BLACK VIEW/i, 'A marca se escreve BLACKVIEW (junto).']];
  const chaveRepetido = p => [String(p.nome || '').toUpperCase().replace(/\b(CELULAR|RAM)\b/g, ' ').replace(/\b(\d+\+)?\d+ ?GB\b/g, ' ').replace(/[^A-Z0-9+]+/g, ' ').trim(),
    String(p.armazenamento || '').replace(/\D/g, ''), p.categoria].join('|');

  function conferencia(produtos, conferidos = new Set()) {
    const lista = Array.isArray(produtos) ? produtos : [];
    const grupos = new Map();
    lista.forEach(p => { const k = chaveRepetido(p); grupos.set(k, (grupos.get(k) || []).concat(p)); });
    const out = [];
    for (const p of lista) {
      const avisos = [];
      const add = (chave, texto, peso) => { if (!conferidos.has(p.id + ':' + chave)) avisos.push({ chave, texto, peso }); };
      const iguais = grupos.get(chaveRepetido(p));
      if (iguais.length > 1) add('repetido:' + iguais.map(x => x.id).sort().join(','), `Cadastrado ${iguais.length} vezes (${iguais.map(x => Regras.brl(x.preco)).join(' e ')} à vista). Deixe um só, ou diferencie no nome (por exemplo, a cor).`, 3);
      if (p.visivel !== false && !p.foto) add('foto', 'Sem foto: o site mostra "Foto em breve".', 2);
      if (p.categoria === 'Celulares' && !String(p.armazenamento || '').trim()) add('armazenamento', 'Sem armazenamento (ex.: 128 GB).', 2);
      if (p.categoria === 'Celulares' && !String(p.ram || '').trim()) add('ram', 'Sem memória RAM.', 2);
      if (Number.isSafeInteger(p.preco) && p.preco > 0 && Number.isSafeInteger(p.preco_prazo)) {
        const r = p.preco_prazo / p.preco, pct = Math.round((r - 1) * 100), k = `prazo:${p.preco}/${p.preco_prazo}`;
        if (p.preco_prazo <= p.preco) add(k, 'O a prazo está menor ou igual ao à vista.', 3);
        else if (r > 1.35) add(k, `A prazo ${pct}% acima do à vista, bem mais que o normal da loja (entre 20% e 31%). Pode ser erro de digitação.`, 3);
        else if (r < 1.18) add(k, `A prazo só ${pct}% acima do à vista, menos que o normal da loja (entre 20% e 31%). Confira os dois valores.`, 2);
      }
      NOME_ERRADO.forEach(([re, texto], i) => { if (re.test(p.nome || '')) add('nome' + i, texto, 1); });
      if (REVISAO[p.id]) add('revisao', REVISAO[p.id], 1);
      if (avisos.length) out.push({ id: p.id, nome: p.nome, avisos, peso: Math.max(...avisos.map(a => a.peso)) });
    }
    return out.sort((a, b) => b.peso - a.peso || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  }

  const logica = { previa, idNovo, ordemNoFim, trocaVizinho, lerFormulario, mudaVitrine, busca, conferencia, CATEGORIAS, MAX_VITRINE, ERRO_PRECO };
  if (typeof module !== 'undefined' && module.exports) module.exports = logica;
  if (!raiz || !raiz.Painel) return;

  /* ---------- tela ---------- */
  const Painel = raiz.Painel;
  const esc = Painel.esc;
  let produtos = [];
  let config = null;
  let sujo = false;
  let filtro = { termo: '', categoria: '' };

  addEventListener('beforeunload', e => { if (sujo) { e.preventDefault(); e.returnValue = ''; } });
  const podeSair = () => !sujo || confirm('Você tem mudanças que não foram salvas. Sair mesmo assim?');

  /* "Já conferi" da lista de conferência: guardado neste aparelho */
  const CHAVE_CONF = 'painel_conferidos';
  const leConferidos = () => { try { return new Set(JSON.parse(localStorage.getItem(CHAVE_CONF) || '[]')); } catch (e) { return new Set(); } };
  const salvaConferidos = s => { try { localStorage.setItem(CHAVE_CONF, JSON.stringify([...s].slice(-800))); } catch (e) { /* sem armazenamento */ } };
  let confAberto = true;

  /* edição aberta: o botão Voltar do celular volta para a lista (antes ia para a aba anterior) */
  let edicao = null;
  function fimEdicao() {
    if (!edicao) return;
    const marca = edicao.marca;
    edicao = null;
    if (history.state && history.state.editando === marca) { try { history.back(); } catch (e) { /* segue */ } }
  }
  /* tira o foco do campo em uso antes de perguntar: o "change" dele chegaria depois e marcaria mudanças de novo */
  const soltaCampo = () => { const a = document.activeElement; if (a && a.closest && a.closest('.form-produto') && a.blur) a.blur(); };
  addEventListener('popstate', () => {
    if (!edicao || (history.state && history.state.editando === edicao.marca)) return;
    soltaCampo();
    if (!podeSair()) { try { history.pushState({ editando: edicao.marca }, '', location.href); } catch (e) { /* segue */ } return; }
    const m = edicao;
    edicao = null;
    sujo = false;
    if (m.form.descarta) m.form.descarta();
    m.sair();
  });

  async function carrega() {
    [produtos, config] = await Promise.all([Painel.api.listaProdutos(), Painel.api.leConfig()]);
    Painel.config = config;
    Painel.produtos = produtos;
  }
  Painel.carregaDados = carrega;

  /* ---------- foto (uma por produto) ---------- */
  function editorFoto(caixa, base, aoMudar) {
    const enviadas = [];        /* fotos enviadas nesta edição e ainda não salvas */
    let original = base.foto || '';
    let ocupado = false;
    function desenha(status) {
      const src = Painel.srcFoto(base.foto);
      caixa.innerHTML = `
        <h3>Foto</h3>
        <div class="foto-unica">
          <div class="foto-img grande">${src ? `<img src="${esc(src)}" alt="Foto atual">` : '<span class="fraco">Sem foto</span>'}</div>
          <div class="foto-controles">
            <label class="botao claro enviar-foto${ocupado ? ' ocupado' : ''}">${src ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" data-arquivo></label>
            <label class="marca pequena"><input type="checkbox" data-tirar-fundo> Tirar o fundo da foto (demora um pouco)</label>
            ${src ? '<button type="button" class="botao perigo pequeno" data-tirar-foto>Tirar a foto</button>' : ''}
            <p class="enviar-status" aria-live="polite">${esc(status || 'A foto é ajustada e reduzida sozinha antes de enviar.')}</p>
          </div>
        </div>`;
    }
    desenha();
    caixa.addEventListener('change', async e => {
      const inp = e.target.closest('[data-arquivo]');
      if (!inp || !inp.files || !inp.files[0]) return;
      const arquivo = inp.files[0];
      if (!/^image\//.test(arquivo.type)) { Painel.aviso('Escolha um arquivo de imagem.', 'erro'); return; }
      const tirar = caixa.querySelector('[data-tirar-fundo]').checked;
      ocupado = true;
      const status = caixa.querySelector('.enviar-status');
      caixa.querySelector('.enviar-foto').classList.add('ocupado');
      try {
        const blob = await raiz.Imagem.preparaFoto(arquivo, { tirarFundo: tirar, aoProgresso: t => { status.textContent = t; } });
        status.textContent = 'Enviando…';
        const url = await Painel.api.enviaFoto(raiz.Imagem.caminhoFoto(base.id, Date.now(), blob.type), blob);
        enviadas.push(url);
        base.foto = url;
        ocupado = false;
        aoMudar();
        desenha('Foto pronta. Toque em "Salvar" para ela ir para o site.');
      } catch (err) {
        ocupado = false;
        desenha('');
        Painel.aviso(err.message || 'Não foi possível usar essa foto.', 'erro');
      }
    });
    caixa.addEventListener('click', e => {
      if (!e.target.closest('[data-tirar-foto]')) return;
      base.foto = '';
      aoMudar();
      desenha('A foto sai do site quando você salvar.');
    });
    return {
      ocupado: () => ocupado,
      /* depois de salvar: apaga do Supabase a foto antiga e as enviadas que não ficaram */
      async depoisDeSalvar() {
        const ficou = base.foto || '';
        const sobras = enviadas.filter(u => u !== ficou);
        if (original && original !== ficou) sobras.push(original);
        enviadas.length = 0;
        original = ficou;
        for (const u of sobras) Painel.api.apagaFoto(u).catch(() => {});
      },
      /* saiu sem salvar: apaga o que foi enviado à toa */
      descarta() {
        for (const u of enviadas) Painel.api.apagaFoto(u).catch(() => {});
        enviadas.length = 0;
      }
    };
  }

  function formProduto(p, cfg, { aoSalvar, aoVoltar, aoApagar } = {}) {
    const novo = !p;
    const base = p ? JSON.parse(JSON.stringify(p)) : { id: idNovo(), ordem: 0, categoria: 'Celulares', visivel: true, novidade: true, foto: '' };
    const naVitrine = (cfg && Array.isArray(cfg.vitrine) ? cfg.vitrine : []).includes(base.id);
    const c = Regras.normalizaConfig(cfg);
    const f = document.createElement('form');
    f.className = 'form-produto';
    f.noValidate = true;
    f.innerHTML = `
      ${aoVoltar ? '<button type="button" class="botao claro pequeno voltar" data-voltar>← Voltar para a lista</button>' : ''}
      <div class="cartao form-bloco">
        <h3 data-titulo>${novo ? 'Novo item' : esc(base.nome)}</h3>
        <div class="grade-campos">
          <label class="largo2">Nome<input name="nome" required maxlength="120" value="${esc(base.nome || '')}" placeholder="Ex.: Samsung Galaxy A36"></label>
          <label>Categoria<select name="categoria">${CATEGORIAS.map(v => `<option${v === base.categoria ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <label>Armazenamento<input name="armazenamento" maxlength="40" value="${esc(base.armazenamento || '')}" placeholder="Ex.: 128 GB"></label>
          <label>Memória RAM<input name="ram" maxlength="40" value="${esc(base.ram || '')}" placeholder="Ex.: 6 GB RAM"></label>
        </div>
      </div>
      <div class="cartao form-bloco">
        <h3>Preços</h3>
        <div class="grade-campos">
          <label>À vista (R$)<input name="preco" inputmode="decimal" autocomplete="off" value="${esc(Regras.centavosParaTexto(base.preco))}" placeholder="1.299,99"></label>
          <label>A prazo (R$)<input name="preco_prazo" inputmode="decimal" autocomplete="off" value="${esc(Regras.centavosParaTexto(base.preco_prazo))}" placeholder="1.599,99"></label>
        </div>
        <div class="previa-pg" aria-live="polite" data-previa></div>
        <p class="erro" data-erro hidden></p>
        <p class="fraco pequeno-texto">As parcelas são feitas sozinhas: cartão em até ${c.parcelas_cartao}x sobre o valor à vista com a taxa da maquininha (${Regras.taxaTexto(c.taxa_cartao)}), crediário em até ${c.parcelas_prazo}x sobre o valor a prazo e, nos celulares acima de ${Regras.brl(c.sem_juros_minimo)}, ${c.sem_juros_parcelas}x sem juros no valor à vista. Esses números mudam na aba "Parcelas e vitrine".</p>
      </div>
      <div class="cartao form-bloco" data-foto></div>
      <div class="cartao form-bloco">
        <h3>No site</h3>
        <label class="marca"><input type="checkbox" name="visivel"${base.visivel !== false ? ' checked' : ''}> Aparece no site</label>
        <label class="marca"><input type="checkbox" name="novidade"${base.novidade ? ' checked' : ''}> Selo "Novidade" (entra em "Novidades na vitrine")</label>
        <label class="marca"><input type="checkbox" name="vitrine"${naVitrine ? ' checked' : ''}> Destaque no topo do site (até ${MAX_VITRINE})</label>
      </div>
      <div class="cartao form-bloco">
        <h3>Descrição e ficha técnica</h3>
        <label>Aparece na página do produto. Uma informação por linha, por exemplo "• Tela: 6,7 polegadas". Linhas que começam com "Parcelamento", "Crediário" ou "Cartão de crédito" não aparecem no site: as parcelas são calculadas sozinhas.<textarea name="descricao" rows="8" maxlength="6000">${esc(base.descricao || '')}</textarea></label>
      </div>
      <div class="form-acoes">
        <button type="submit" class="botao" data-salvar>${novo ? 'Criar item' : 'Salvar'}</button>
        ${!novo && aoApagar ? '<button type="button" class="botao perigo" data-apagar>Apagar produto</button>' : ''}
      </div>`;

    const campo = n => f.elements[n];
    const valores = () => ({
      nome: campo('nome').value, categoria: campo('categoria').value, armazenamento: campo('armazenamento').value, ram: campo('ram').value,
      preco: campo('preco').value, preco_prazo: campo('preco_prazo').value,
      visivel: campo('visivel').checked, novidade: campo('novidade').checked, vitrine: campo('vitrine').checked, descricao: campo('descricao').value
    });
    function atualiza() {
      const v = valores();
      const pr = previa(v.preco, v.preco_prazo, v.categoria, cfg);
      const caixa = f.querySelector('[data-previa]');
      if (pr.ok) {
        caixa.innerHTML = `<div class="pg-linha vista"><span>À vista</span><b>${esc(Regras.brl(pr.preco))}</b></div>` +
          pr.linhas.map(l => `<div class="pg-linha${l.fraco ? ' fraca' : ''}" data-pg="${l.chave}"><span>${esc(l.titulo)}<small>${esc(l.nota)}</small></span><b>${esc(l.texto)}</b></div>`).join('');
      } else caixa.innerHTML = '';
      const erro = f.querySelector('[data-erro]');
      /* item novo: o aviso vermelho do preço só aparece depois de digitar nele (antes aparecia com o campo ainda vazio) */
      erro.hidden = pr.ok || !mexeuNoPreco;
      erro.textContent = pr.ok ? '' : pr.erro;
      f.querySelector('[data-salvar]').disabled = !pr.ok || !v.nome.trim();
    }
    let mexeuNoPreco = !novo;
    const marcaPreco = e => { if (e.target && ['preco', 'preco_prazo'].includes(e.target.name)) mexeuNoPreco = true; };
    f.addEventListener('input', e => { sujo = true; marcaPreco(e); atualiza(); });
    f.addEventListener('change', e => { sujo = true; marcaPreco(e); atualiza(); });
    atualiza();

    const foto = editorFoto(f.querySelector('[data-foto]'), base, () => { sujo = true; });

    if (aoVoltar) f.querySelector('[data-voltar]').addEventListener('click', () => { if (podeSair()) { sujo = false; foto.descarta(); aoVoltar(); } });
    if (!novo && aoApagar) f.querySelector('[data-apagar]').addEventListener('click', async () => {
      if (!confirm(`Apagar "${base.nome}" do catálogo? Isso não tem volta.`)) return;
      try {
        await aoApagar(base);
        sujo = false;
        foto.descarta();
        if (base.foto) Painel.api.apagaFoto(base.foto).catch(() => {});
        if (p && p.foto && p.foto !== base.foto) Painel.api.apagaFoto(p.foto).catch(() => {});
      } catch (e) { Painel.aviso(e.message, 'erro'); }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const botao = f.querySelector('[data-salvar]');
      if (botao.disabled) return;
      if (foto.ocupado()) { Painel.aviso('Espere a foto terminar de enviar.', 'erro'); return; }
      botao.disabled = true;
      const texto = botao.textContent;
      botao.textContent = 'Salvando…';
      try {
        const v = valores();
        const linha = lerFormulario(v, base);
        await aoSalvar(linha, { vitrine: v.vitrine });
        sujo = false;
        await foto.depoisDeSalvar();
        if (!novo) { Object.assign(base, linha); f.querySelector('[data-titulo]').textContent = linha.nome; }
      } catch (err) {
        Painel.aviso(err.message || 'Não foi possível salvar.', 'erro');
      } finally {
        botao.textContent = texto;
        atualiza();
      }
    });
    f.descarta = () => foto.descarta();
    return f;
  }

  /* salva a escolha da vitrine (destaques do topo) quando ela mudou */
  async function salvaVitrine(id, ligado) {
    const atual = Array.isArray(config.vitrine) ? config.vitrine : [];
    if (atual.includes(id) === !!ligado) return;
    const nova = mudaVitrine(atual, id, ligado);
    if (!nova) { Painel.aviso(`A vitrine do topo já tem ${MAX_VITRINE} destaques. Tire um na aba "Parcelas e vitrine".`, 'erro'); return; }
    await Painel.api.salvaConfig({ vitrine: nova });
    config.vitrine = nova;
  }

  /* ---------- primeira vez: trazer os produtos do site ---------- */
  async function importaDoSite(aoStatus = () => {}) {
    aoStatus('Lendo os produtos do site…');
    const r = await fetch('../catalogo.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('Não foi possível ler os produtos do site.');
    const dados = await r.json();
    const lista = (dados.produtos || []).filter(p => p && p.id && CATEGORIAS.includes(p.categoria));
    if (!lista.length) throw new Error('O site não tem produtos para trazer.');
    aoStatus(`Enviando ${lista.length} produtos…`);
    await Painel.api.importaProdutos(lista);
    const atual = await Painel.api.leConfig();
    const cfgSite = dados.config || {};
    if (Array.isArray(cfgSite.vitrine) && cfgSite.vitrine.length && !((atual && atual.vitrine) || []).length) {
      await Painel.api.salvaConfig({ vitrine: cfgSite.vitrine.slice(0, MAX_VITRINE) });
    }
    return lista.length;
  }

  /* logo depois de entrar: se o banco ainda está vazio, traz os produtos do site sozinho */
  Painel.preparaBanco = async () => {
    const atuais = await Painel.api.listaProdutos();
    if (atuais.length) return 0;
    Painel.aviso('Primeira vez: trazendo os produtos do site para o painel…');
    const n = await importaDoSite();
    Painel.aviso(`${n} produtos trazidos do site!`, 'ok');
    return n;
  };

  function caixaImportar(corpo, aoTerminar) {
    corpo.innerHTML = `<div class="cartao vazio importar">
      <b>O banco ainda não tem produtos.</b>
      <p class="fraco">Toque abaixo para trazer os produtos que já estão no site (com preços, fotos e descrições). É só uma vez.</p>
      <button type="button" class="botao" data-importar>Trazer os produtos do site</button>
      <p class="enviar-status" aria-live="polite"></p></div>`;
    corpo.querySelector('[data-importar]').addEventListener('click', async e => {
      const botao = e.currentTarget;
      const status = corpo.querySelector('.enviar-status');
      botao.disabled = true;
      try {
        const n = await importaDoSite(t => { status.textContent = t; });
        Painel.aviso(`${n} produtos trazidos!`, 'ok');
        aoTerminar();
      } catch (err) {
        botao.disabled = false;
        status.textContent = '';
        Painel.aviso(err.message || 'Não foi possível trazer os produtos.', 'erro');
      }
    });
  }

  /* ---------- aba Produtos ---------- */
  function montaProdutos(secao) {
    secao.innerHTML = `<h2>Produtos</h2><p class="fraco">Toque em um produto para mudar preço, foto, descrição ou tirar do site.</p>
      <div class="filtros-lista" data-filtros hidden>
        <label class="busca-lista"><span class="sr">Buscar</span><input type="search" data-busca placeholder="Buscar pelo nome, 128 GB…" autocomplete="off"></label>
        <div class="periodos" role="group" aria-label="Categoria">${['', ...CATEGORIAS].map(cat => `<button type="button" class="botao claro pequeno" data-cat="${cat}" aria-pressed="${cat === filtro.categoria}">${cat || 'Todos'}</button>`).join('')}</div>
      </div>
      <div data-corpo><p class="carregando">Carregando…</p></div>`;
    const corpo = secao.querySelector('[data-corpo]');
    const filtros = secao.querySelector('[data-filtros]');

    function lista() {
      filtros.hidden = !produtos.length;
      if (!produtos.length) return caixaImportar(corpo, () => Painel.abas.produtos.recarrega());
      const vitrine = new Set(config.vitrine || []);
      const achados = busca(produtos, filtro.termo, filtro.categoria);
      const reordena = !filtro.termo;
      const conf = filtro.termo || filtro.categoria ? [] : conferencia(produtos, leConferidos());
      const caixaConf = conf.length ? `<details class="cartao conferir" data-conferir${confAberto ? ' open' : ''}>
        <summary><b>Conferir produtos</b><i class="selo alerta">${conf.length}</i><span class="fraco">${conf.length === 1 ? 'produto com algo para olhar' : 'produtos com algo para olhar'}</span></summary>
        <p class="fraco pequeno-texto">Avisos automáticos e da revisão de dezembro (fotos e caixas conferidas uma a uma). Nada muda sozinho: toque em "Abrir" para corrigir, ou em "Já conferi" se estiver certo.</p>
        <ul class="conferir-lista">${conf.map(c => `<li><div class="conferir-texto"><b>${esc(c.nome)}</b><ul>${c.avisos.map(a => `<li class="peso${a.peso}">${esc(a.texto)}</li>`).join('')}</ul></div>
          <div class="conferir-botoes"><button type="button" class="botao pequeno" data-editar="${esc(c.id)}">Abrir</button><button type="button" class="botao claro pequeno" data-conferi="${esc(c.id)}">Já conferi</button></div></li>`).join('')}</ul>
      </details>` : '';
      corpo.innerHTML = caixaConf + (CATEGORIAS.map(cat => {
        const doGrupo = achados.filter(p => p.categoria === cat).sort((a, b) => a.ordem - b.ordem);
        if (!doGrupo.length) return '';
        return `<h3 class="grupo">${cat} <span>${doGrupo.length}</span></h3><ul class="lista-produtos">${doGrupo.map((p, i) => {
          const pg = Regras.pagamentos({ preco: p.preco, prazo: p.preco_prazo, celular: p.categoria === 'Celulares' }, config);
          const src = Painel.srcFoto(p.foto);
          return `
          <li class="cartao item${p.visivel ? '' : ' escondido'}">
            <button type="button" class="item-abre" data-editar="${esc(p.id)}">
              <span class="item-foto">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ''}</span>
              <span class="item-texto"><b>${esc(p.nome)}</b>
                <span>${Regras.brl(p.preco)} à vista${pg.semJuros ? ` · ${pg.semJuros.n}x ${Regras.brl(pg.semJuros.v)} sem juros` : ''}${pg.card ? ` · ${pg.card.n}x ${Regras.brl(pg.card.v)} no cartão` : ''}${pg.cred ? ` · ${pg.cred.n}x ${Regras.brl(pg.cred.v)} a prazo` : ''}</span>
                <span class="selos">${p.visivel ? '' : '<i class="selo">Fora do site</i>'}${p.novidade ? '<i class="selo novo">Novidade</i>' : ''}${vitrine.has(p.id) ? '<i class="selo agora">Destaque</i>' : ''}${src ? '' : '<i class="selo">Sem foto</i>'}</span>
              </span>
            </button>
            ${reordena ? `<span class="item-ordem">
              <button type="button" class="botao claro pequeno" data-mover="${esc(p.id)}" data-dir="-1" aria-label="Subir ${esc(p.nome)}"${i === 0 ? ' disabled' : ''}>↑</button>
              <button type="button" class="botao claro pequeno" data-mover="${esc(p.id)}" data-dir="1" aria-label="Descer ${esc(p.nome)}"${i === doGrupo.length - 1 ? ' disabled' : ''}>↓</button>
            </span>` : ''}
          </li>`;
        }).join('')}</ul>`;
      }).join('') || '<p class="fraco">Nenhum produto encontrado.</p>');
    }

    function edita(id) {
      const p = produtos.find(x => x.id === id);
      if (!p) return lista();
      /* ao voltar para a lista, ela fica no mesmo ponto em que estava (e não lá no começo) */
      const yLista = window.scrollY;
      filtros.hidden = true;
      corpo.innerHTML = '';
      const sair = () => { lista(); window.scrollTo(0, yLista); carrega().then(lista).catch(() => {}); };
      const f = formProduto(p, config, {
        aoVoltar: () => { fimEdicao(); sair(); },
        aoSalvar: async (linha, extra) => {
          await Painel.api.salvaProduto(linha);
          Object.assign(p, linha);
          await salvaVitrine(linha.id, extra.vitrine);
          Painel.aviso(Painel.demo ? 'Salvo! (demonstração)' : 'Salvo! Já está no site.', 'ok');
        },
        aoApagar: async base => {
          await Painel.api.apagaProduto(base.id);
          produtos = produtos.filter(x => x.id !== base.id);
          if ((config.vitrine || []).includes(base.id)) await salvaVitrine(base.id, false).catch(() => {});
          Painel.aviso('Produto apagado.', 'ok');
          fimEdicao();
          lista();
          window.scrollTo(0, yLista);
        }
      });
      /* o que a conferência achou neste produto aparece no topo da edição */
      const meus = conferencia(produtos, leConferidos()).find(c => c.id === id);
      if (meus) {
        const d = document.createElement('div');
        d.className = 'cartao conferir-produto';
        d.innerHTML = `<b>Para conferir neste produto</b><ul>${meus.avisos.map(a => `<li>${esc(a.texto)}</li>`).join('')}</ul>`;
        const v = f.querySelector('[data-voltar]');
        if (v) v.after(d); else f.prepend(d);
      }
      corpo.appendChild(f);
      const marca = Date.now() + Math.random();
      try { history.pushState({ editando: marca }, '', location.href); edicao = { marca, form: f, sair }; } catch (e) { /* sem histórico: só o botão da tela volta */ }
      window.scrollTo(0, 0);
    }

    let esperaBusca = 0;
    filtros.addEventListener('input', e => {
      if (!e.target.matches('[data-busca]')) return;
      clearTimeout(esperaBusca);
      esperaBusca = setTimeout(() => { filtro.termo = e.target.value; lista(); }, 120);
    });
    filtros.addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      filtro.categoria = b.dataset.cat;
      filtros.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === filtro.categoria)));
      lista();
    });

    corpo.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('[data-conferir]')) confAberto = e.target.open; }, true);
    corpo.addEventListener('click', async e => {
      const ed = e.target.closest('[data-editar]');
      if (ed) return edita(ed.dataset.editar);
      const ok = e.target.closest('[data-conferi]');
      if (ok) {
        const item = conferencia(produtos).find(c => c.id === ok.dataset.conferi);
        const s = leConferidos();
        if (item) item.avisos.forEach(a => s.add(item.id + ':' + a.chave));
        salvaConferidos(s);
        return lista();
      }
      const mv = e.target.closest('[data-mover]');
      if (!mv) return;
      const mudancas = trocaVizinho(produtos, mv.dataset.mover, Number(mv.dataset.dir));
      if (!mudancas.length) return;
      corpo.querySelectorAll('[data-mover]').forEach(b => { b.disabled = true; });
      try {
        for (const m of mudancas) {
          const p = produtos.find(x => x.id === m.id);
          await Painel.api.salvaProduto({ ...p, ordem: m.ordem });
          p.ordem = m.ordem;
        }
      } catch (err) {
        Painel.aviso(err.message, 'erro');
      }
      lista();
    });

    Painel.abas.produtos.recarrega = async () => {
      try { await carrega(); lista(); } catch (e) { filtros.hidden = true; corpo.innerHTML = `<p class="erro">${esc(e.message)}</p>`; }
    };
  }

  /* ---------- aba Novo item ---------- */
  function montaNovo(secao) {
    secao.innerHTML = '<h2>Novo item</h2><p class="fraco">Preencha e toque em "Criar item". Ele entra no fim da categoria e aparece no site na hora.</p><div data-corpo><p class="carregando">Carregando…</p></div>';
  }
  function mostraNovo(secao) {
    const corpo = secao.querySelector('[data-corpo]');
    const abre = () => {
      corpo.innerHTML = '';
      corpo.appendChild(formProduto(null, config, {
        aoSalvar: async (linha, extra) => {
          linha.ordem = ordemNoFim(linha.categoria, produtos);
          await Painel.api.criaProduto(linha);
          produtos.push(linha);
          await salvaVitrine(linha.id, extra.vitrine);
          Painel.aviso(Painel.demo ? 'Item criado! (demonstração)' : 'Item criado! Já está no site.', 'ok');
          sujo = false;
          Painel.abas.produtos.pendente = linha.id;
          Painel.irPara('produtos');
        }
      }));
    };
    if (sujo && corpo.querySelector('form')) return;
    /* banco ainda vazio: primeiro traz os produtos do site (senão o site mostraria só o item novo) */
    const decide = () => (produtos.length ? abre() : caixaImportar(corpo, () => carrega().then(abre)));
    carrega().then(decide).catch(e => { corpo.innerHTML = `<p class="erro">${esc(e.message)}</p>`; });
  }

  Painel.abas.produtos = {
    monta: montaProdutos,
    esconde() { edicao = null; },
    async mostra() {
      const aba = Painel.abas.produtos;
      if (aba.pendente) {
        /* item recém-criado: limpa a busca para ele aparecer na lista */
        filtro = { termo: '', categoria: '' };
        const sec = document.getElementById('aba-produtos');
        const b = sec.querySelector('[data-busca]');
        if (b) b.value = '';
        sec.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === '')));
      }
      await aba.recarrega();
      if (aba.pendente) {
        const id = aba.pendente;
        aba.pendente = null;
        const botao = document.querySelector(`#aba-produtos [data-editar="${CSS.escape(id)}"]`);
        if (botao) botao.click();
      }
    }
  };
  Painel.abas.novo = { monta: montaNovo, mostra: mostraNovo };
  Painel.podeSairDoFormulario = () => {
    soltaCampo();
    const ok = podeSair();
    if (ok && sujo) document.querySelectorAll('.form-produto').forEach(f => f.descarta && f.descarta());
    if (ok) { sujo = false; edicao = null; }
    return ok;
  };
})(typeof window !== 'undefined' ? window : null);
