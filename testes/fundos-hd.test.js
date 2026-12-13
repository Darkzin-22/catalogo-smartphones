/* Fundos em alta definição (desenhados ao vivo, na resolução da tela): lista, carregamento e cuidados para não travar. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const F = require('../js/fundos.js');
const H = require('../js/fundos-hd.js');
const site = fs.readFileSync(path.join(raiz, 'js', 'site.js'), 'utf8');
const hd = fs.readFileSync(path.join(raiz, 'js', 'fundos-hd.js'), 'utf8');
const painel = fs.readFileSync(path.join(raiz, 'painel', 'index.html'), 'utf8');

test('cada fundo HD da lista tem desenho, e cada desenho está na lista', () => {
  assert.equal(F.hd.length, 15);
  assert.deepEqual(F.hd.map(f => f.id).sort(), H.modelos.slice().sort());
  for (const f of F.hd) {
    assert.match(f.id, /^[a-z0-9-]{1,40}$/, 'cabe na regra do banco');
    assert.ok(F.existe(f.id) && F.ehHD(f.id) && !F.ehVideo(f.id));
    assert.ok(f.nome && f.desc);
  }
  assert.equal(F.valido('hd-nao-existe'), 'original');
});

test('cada desenho usa a função de acabamento (intensidade, véu e pontilhado contra faixas)', () => {
  for (const id of H.modelos) {
    const m = H._MODELOS[id];
    assert.match(m.fs, /gl_FragColor=vec4\(fim\(/, id);
    assert.ok(m.q > 0.5 && m.q <= 1, id);
  }
});

test('cores: vermelho da loja, branco prateado e as outras claras o bastante', () => {
  const v = H.cores('vermelho');
  assert.ok(v.c[0] > 0.8 && v.c[1] < 0.2);
  for (const c of F.cores) {
    const x = H.cores(c.id);
    assert.equal(x.c.length, 3);
    assert.ok(Math.max(...x.c) > 0.5, c.id);
    assert.ok(x.d.every((d, i) => d >= x.c[i]), 'destaque é mais claro');
  }
});

test('não trava: 30 quadros por segundo no máximo, resolução que cai sozinha, pausa e movimento reduzido', () => {
  assert.match(hd, /if \(dt < 30\) return;/);
  assert.match(hd, /if \(media > 50 && escala > 0\.45\) escala = Math\.max\(0\.45, escala \* 0\.8\);/);
  assert.match(hd, /const max = 2\.4e6;/);
  assert.match(hd, /prefers-reduced-motion: reduce/);
  assert.match(hd, /webglcontextlost/);
});

test('site: o desenho HD só é baixado quando o fundo escolhido é HD, e some se não houver WebGL', () => {
  assert.match(site, /Fundos\.ehHD\(fundo\.id\)/);
  assert.match(site, /Fundos\.carregaHD\(''\)\.then\(H => \{/);
  assert.match(site, /if \(f\) window\.__fundo = f; else desiste\(\);/);
  assert.match(painel, /<script src="\.\.\/js\/fundos\.js"><\/script>\s*<script src="\.\.\/js\/fundos-hd\.js"><\/script>/);
});

test('vídeos: outra cor entra por camada de cor, sem girar o tom (que deixava o vídeo marrom)', () => {
  assert.equal(F.filtroCor(F.corPorId.azul), '');
  assert.match(F.filtroCor(F.corPorId.branco), /grayscale/);
  assert.doesNotMatch(fs.readFileSync(path.join(raiz, 'js', 'fundos.js'), 'utf8'), /hue-rotate\(\$\{/);
});
