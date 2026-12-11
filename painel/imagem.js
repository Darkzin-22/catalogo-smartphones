/* Prepara a foto antes de enviar: tira o fundo (opcional), corta a sobra transparente, reduz o tamanho
   e converte para WebP, tudo no próprio navegador. O recortador de fundo só é baixado na primeira vez que for usado. */
(function (raiz) {
  const REMOVEDOR = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';
  const LIMITE = 400 * 1024;

  function tamanhoAlvo(w, h, ladoMax) {
    const k = Math.min(1, ladoMax / Math.max(w, h));
    return { w: Math.round(w * k), h: Math.round(h * k) };
  }

  /* menor retângulo com algum pixel visível (alfa > 8), com margem; null se a imagem estiver vazia */
  function caixaVisivel(dados, w, h, margem) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (dados[(y * w + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    x0 = Math.max(0, x0 - margem); y0 = Math.max(0, y0 - margem);
    x1 = Math.min(w - 1, x1 + margem); y1 = Math.min(h - 1, y1 + margem);
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };
  /* fotos dos celulares: fotos/celulares/<id do produto>/<hora>.webp (o banco só aceita esse formato) */
  function caminhoFoto(idProduto, agora, tipo) {
    const id = String(idProduto || 'novo').replace(/[^A-Za-z0-9-]/g, '').slice(0, 80) || 'novo';
    return `celulares/${id}/${Math.floor(Number(agora) || 0)}.${EXT[tipo] || 'webp'}`;
  }

  const logica = { tamanhoAlvo, caixaVisivel, caminhoFoto };
  if (typeof module !== 'undefined' && module.exports) module.exports = logica;
  if (!raiz || !raiz.document) return;

  /* ---------- no navegador ---------- */
  let removedor = null;
  const celular = () => !!(raiz.matchMedia && raiz.matchMedia('(pointer: coarse)').matches);

  async function tiraFundo(arquivo, aoProgresso) {
    if (!removedor) removedor = import(REMOVEDOR).catch(e => { removedor = null; throw e; });
    const mod = await removedor;
    const baixado = {};
    return mod.removeBackground(arquivo, {
      model: celular() ? 'isnet_quint8' : 'isnet_fp16',
      output: { format: 'image/png' },
      progress: (chave, atual, total) => {
        if (!aoProgresso) return;
        if (chave.startsWith('fetch:')) {
          baixado[chave] = [atual, total];
          const soma = Object.values(baixado).reduce((s, [a, t]) => [s[0] + a, s[1] + t], [0, 0]);
          aoProgresso(`Baixando o recortador (só na primeira vez): ${Math.round((soma[0] / Math.max(1, soma[1])) * 100)}%`);
        } else if (chave.startsWith('compute:')) {
          aoProgresso('Tirando o fundo…');
        }
      }
    });
  }

  const paraBlob = (canvas, tipo, q) => new Promise(r => canvas.toBlob(r, tipo, q));

  async function preparaFoto(arquivo, { tirarFundo = false, ladoMax = 1400, qualidade = 0.85, aoProgresso } = {}) {
    let fonte = arquivo;
    if (tirarFundo) {
      /* sem internet (ou o recortador não baixou): aviso em português, em vez da mensagem técnica do navegador */
      try { fonte = await tiraFundo(arquivo, aoProgresso); } catch (e) {
        throw new Error('Não foi possível tirar o fundo agora (confira a internet). Tente de novo ou envie a foto sem marcar "Tirar o fundo".');
      }
    }
    if (aoProgresso) aoProgresso('Ajustando a foto…');
    const bmp = await createImageBitmap(fonte);
    let caixa = { x: 0, y: 0, w: bmp.width, h: bmp.height };
    if (tirarFundo) {
      /* corta a sobra transparente, para o aparelho ocupar a foto inteira */
      const amostra = tamanhoAlvo(bmp.width, bmp.height, 600);
      const c = document.createElement('canvas');
      c.width = amostra.w; c.height = amostra.h;
      const g = c.getContext('2d');
      g.drawImage(bmp, 0, 0, amostra.w, amostra.h);
      const cx = caixaVisivel(g.getImageData(0, 0, amostra.w, amostra.h).data, amostra.w, amostra.h, 6);
      if (cx) {
        const k = bmp.width / amostra.w;
        caixa = { x: Math.floor(cx.x * k), y: Math.floor(cx.y * k), w: Math.min(bmp.width, Math.ceil(cx.w * k)), h: Math.min(bmp.height, Math.ceil(cx.h * k)) };
      }
    }
    let lado = ladoMax;
    let q = qualidade;
    let blob = null;
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const alvo = tamanhoAlvo(caixa.w, caixa.h, lado);
      const canvas = document.createElement('canvas');
      canvas.width = alvo.w; canvas.height = alvo.h;
      const g = canvas.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, caixa.x, caixa.y, caixa.w, caixa.h, 0, 0, alvo.w, alvo.h);
      blob = await paraBlob(canvas, 'image/webp', q);
      /* navegador antigo sem WebP: usa PNG (com transparência) ou JPEG */
      if (!blob || blob.type !== 'image/webp') blob = await paraBlob(canvas, tirarFundo ? 'image/png' : 'image/jpeg', q);
      if (blob && blob.size <= LIMITE) break;
      if (q > 0.7) q -= 0.1; else lado = Math.round(lado * 0.8);
    }
    bmp.close && bmp.close();
    return blob;
  }

  raiz.Imagem = { ...logica, preparaFoto };
})(typeof window !== 'undefined' ? window : null);
