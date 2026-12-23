/* Marginália — desenho do story (PNG 1080x1920) */
(function () {
  'use strict';

  const THEMES = {
    cereja: { nome: 'Cereja',     bg: '#FFFFFF', fg: '#141414', line: '#E4E4E4', accent: '#D7263D' },
    azul:   { nome: 'Azul-tinta', bg: '#F4F6FA', fg: '#16213A', line: '#D5DBE8', accent: '#2B4FD8' },
    salvia: { nome: 'Sálvia',     bg: '#F3F5EF', fg: '#22302A', line: '#D6DDD0', accent: '#4F7A5B' },
    noite:  { nome: 'Noite',      bg: '#17161C', fg: '#F3F0F7', line: '#35333E', accent: '#B9A2F2' },
  };

  const W = 1080, H = 1920;
  const TOP = 220, SIDE = 100, MAXW = W - SIDE * 2;
  const FOOT_TEXT = 40, FOOT_BOTTOM = 124;           // texto do rodapé a 124 px da base
  const FOOT_BASE = H - FOOT_BOTTOM;                  // linha de base do texto
  const FOOT_LINE_Y = FOOT_BASE - FOOT_TEXT - 52;     // linha fina de 320 px acima
  const CONTENT_LIMIT = FOOT_LINE_Y - 72;             // onde o conteúdo precisa parar
  const FONT = 'Inter, "Inter Fallback", system-ui, sans-serif';

  function font(weight, size) { return `${weight} ${size}px ${FONT}`; }

  function alpha(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* quebra de linha por palavra (quebra palavra gigante por letra) */
  function wrap(ctx, text, maxW) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (let w of words) {
      while (ctx.measureText(w).width > maxW && w.length > 1) {
        let i = w.length - 1;
        while (i > 1 && ctx.measureText(w.slice(0, i) + '-').width > maxW) i--;
        if (cur) { lines.push(cur); cur = ''; }
        lines.push(w.slice(0, i) + '-');
        w = w.slice(i);
      }
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) cur = t;
      else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function clampLines(ctx, lines, max, maxW) {
    if (lines.length <= max) return lines;
    const out = lines.slice(0, max);
    let last = out[max - 1];
    while (last.length && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1).trimEnd();
    out[max - 1] = last.replace(/[,.;:\-–—]$/, '') + '…';
    return out;
  }

  function starPath(ctx, cx, cy, r) {
    const ir = r * 0.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? ir : r;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function drawStar(ctx, cx, cy, size, fill, t) {
    // estrela de "size" px de largura, centrada óticamente
    const r = size / 2 / Math.cos(Math.PI / 10) * 0.98;
    const cyAdj = cy + r * 0.1;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.06;
    starPath(ctx, cx, cyAdj, r - ctx.lineWidth / 2);
    ctx.fillStyle = t.line; ctx.strokeStyle = t.line;
    ctx.fill(); ctx.stroke();
    if (fill > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - size, cy - size, size * (fill >= 1 ? 2 : 1), size * 2);
      ctx.clip();
      starPath(ctx, cx, cyAdj, r - ctx.lineWidth / 2);
      ctx.fillStyle = t.accent; ctx.strokeStyle = t.accent;
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCover(ctx, img, x, y, w, h, t, s) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.27)';
    ctx.shadowBlur = 60 * s;
    ctx.shadowOffsetY = 28 * s;
    ctx.fillStyle = t.line;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    if (img && img.naturalWidth) {
      // recorte "cover" em 2:3
      const ir = img.naturalWidth / img.naturalHeight, r = w / h;
      let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
      if (ir > r) { sw = sh * r; sx = (img.naturalWidth - sw) / 2; }
      else { sh = sw / r; sy = (img.naturalHeight - sh) / 2; }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } else {
      ctx.save();
      ctx.fillStyle = alpha(t.fg, 0.35);
      ctx.font = font(600, 36 * s);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('sem capa', x + w / 2, y + h / 2);
      ctx.restore();
    }
  }

  function formatRating(v) {
    return (Math.round(v * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  /* mede tudo para uma escala s; devolve o plano de desenho */
  function plan(ctx, d, s, reviewMax, maxW = MAXW, top = TOP, capaK = 1) {
    const p = { s, items: [] };
    let y = top;
    const cw = Math.round(440 * s * capaK), ch = Math.round(660 * s * capaK);
    p.cover = { x: (W - cw) / 2, y, w: cw, h: ch };
    y += ch + 64 * s;

    const tSize = 84 * s, tLH = tSize * 1.1;
    ctx.font = font(700, tSize);
    ctx.letterSpacing = `${-0.02 * tSize}px`;
    const tLines = clampLines(ctx, wrap(ctx, d.title || 'Título do livro', maxW), 3, maxW);
    ctx.letterSpacing = '0px';
    p.title = { lines: tLines, size: tSize, lh: tLH, y };
    y += tLines.length * tLH;

    if (d.author) {
      const aSize = 44 * s, aLH = aSize * 1.3;
      ctx.font = font(400, aSize);
      const aLines = clampLines(ctx, wrap(ctx, d.author, maxW), 2, maxW);
      y += 18 * s;
      p.author = { lines: aLines, size: aSize, lh: aLH, y };
      y += aLines.length * aLH;
    }

    y += 60 * s;
    const star = 84 * s, gap = 18 * s;
    p.stars = { y, size: star, gap };
    y += star + 22 * s;
    const rSize = 52 * s;
    p.rating = { y, size: rSize };
    y += rSize * 1.15;

    if (d.review) {
      const rvSize = 44 * s, rvLH = rvSize * 1.4;
      ctx.font = font(400, rvSize);
      let rvLines = wrap(ctx, '“' + d.review.trim() + '”', maxW);
      if (reviewMax) rvLines = clampLines(ctx, rvLines, reviewMax, maxW);
      y += 56 * s;
      p.review = { lines: rvLines, size: rvSize, lh: rvLH, y };
      y += rvLines.length * rvLH;
    }

    const chips = [];
    if (d.genre) chips.push({ text: d.genre, accent: false });
    (d.badges || []).slice(0, 3).forEach(b => chips.push({ text: b, accent: true }));
    if (chips.length) {
      const cSize = 38 * s, cH = Math.round(cSize * 1.95), padX = 34 * s, cGap = 16 * s, rowGap = 18 * s;
      ctx.font = font(600, cSize);
      chips.forEach(c => { c.w = ctx.measureText(c.text).width + padX * 2; });
      const rows = []; let row = [], rw = 0;
      chips.forEach(c => {
        const add = row.length ? cGap + c.w : c.w;
        if (row.length && rw + add > maxW) { rows.push({ row, rw }); row = [c]; rw = c.w; }
        else { row.push(c); rw += add; }
      });
      if (row.length) rows.push({ row, rw });
      y += 56 * s;
      p.chips = { rows, size: cSize, h: cH, gap: cGap, rowGap, y };
      y += rows.length * cH + (rows.length - 1) * rowGap;
    }
    p.bottom = y;
    return p;
  }

  function render(canvas, d, themeKey, fundo) {
    const t = THEMES[themeKey] || THEMES.cereja;
    if (fundo) return renderFotos(canvas, d, t, fundo);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // com o contador de lidos, o rodapé sobe para caber a segunda linha
    const lift = d.readCount > 0 ? 54 : 0;
    const limit = CONTENT_LIMIT - lift;

    // texto longo: reduz fonte e capa aos poucos
    let p;
    for (let s = 1; s >= 0.6; s -= 0.025) {
      p = plan(ctx, d, s);
      if (p.bottom <= limit) break;
    }
    if (p.bottom > limit && p.review) {
      for (let m = p.review.lines.length - 1; m >= 1; m--) {
        p = plan(ctx, d, p.s, m);
        if (p.bottom <= limit) break;
      }
    }

    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    drawContent(ctx, d, p, t);

    // rodapé
    ctx.fillStyle = t.line;
    ctx.fillRect(W / 2 - 160, FOOT_LINE_Y - lift, 320, 2);
    ctx.fillStyle = t.fg;
    ctx.font = font(700, FOOT_TEXT);
    const user = (d.user || '').replace(/^@+/, '').trim();
    ctx.fillText((user ? '@' + user + ' · ' : '') + 'Marginália', W / 2, FOOT_BASE - lift);
    if (lift) {
      ctx.fillStyle = alpha(t.fg, 0.7);
      ctx.font = font(400, 34);
      ctx.fillText(d.readCount + 'ª leitura de ' + d.readYear, W / 2, FOOT_BASE);
    }
  }

  /* capa, título, autor, nota, resenha e etiquetas, conforme o plano */
  function drawContent(ctx, d, p, t) {
    const s = p.s;
    drawCover(ctx, d.cover, p.cover.x, p.cover.y, p.cover.w, p.cover.h, t, s);

    ctx.fillStyle = t.fg;
    ctx.font = font(700, p.title.size);
    ctx.letterSpacing = `${-0.02 * p.title.size}px`;
    p.title.lines.forEach((l, i) => ctx.fillText(l, W / 2, p.title.y + p.title.size * 0.93 + i * p.title.lh));
    ctx.letterSpacing = '0px';

    if (p.author) {
      ctx.font = font(400, p.author.size);
      ctx.fillStyle = alpha(t.fg, 0.75);
      p.author.lines.forEach((l, i) => ctx.fillText(l, W / 2, p.author.y + p.author.size * 0.95 + i * p.author.lh));
    }

    const st = p.stars, total = st.size * 5 + st.gap * 4;
    for (let i = 0; i < 5; i++) {
      const cx = W / 2 - total / 2 + st.size / 2 + i * (st.size + st.gap);
      const f = Math.max(0, Math.min(1, d.rating - i));
      drawStar(ctx, cx, st.y + st.size / 2, st.size, f >= 1 ? 1 : f >= 0.5 ? 0.5 : 0, t);
    }

    ctx.fillStyle = t.fg;
    ctx.font = font(700, p.rating.size);
    ctx.fillText(formatRating(d.rating), W / 2, p.rating.y + p.rating.size * 0.92);

    if (p.review) {
      ctx.font = font(400, p.review.size);
      ctx.fillStyle = t.fg;
      p.review.lines.forEach((l, i) => ctx.fillText(l, W / 2, p.review.y + p.review.size * 1.02 + i * p.review.lh));
    }

    if (p.chips) {
      const c = p.chips;
      ctx.font = font(600, c.size);
      ctx.textBaseline = 'middle';
      c.rows.forEach((r, ri) => {
        let x = W / 2 - r.rw / 2;
        const y = c.y + ri * (c.h + c.rowGap);
        r.row.forEach(ch => {
          const col = ch.accent ? t.accent : alpha(t.fg, 0.32);
          ctx.lineWidth = Math.max(2, 3 * s);
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.roundRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, ch.w - ctx.lineWidth, c.h - ctx.lineWidth, c.h / 2);
          ctx.stroke();
          ctx.fillStyle = ch.accent ? t.accent : alpha(t.fg, 0.8);
          ctx.fillText(ch.text, x + ch.w / 2, y + c.h / 2 + c.size * 0.04);
          x += ch.w + c.gap;
        });
      });
      ctx.textBaseline = 'alphabetic';
    }
  }

  /* ---------- fundo com fotos ---------- */
  // 1 foto ocupa tudo, 2 dividem ao meio, 3 = uma larga em cima, 4 = quadrantes
  function photoCells(n) {
    const g = 4, w = W / 2 - g, h = H / 2 - g, x2 = W / 2 + g, y2 = H / 2 + g;
    if (n === 1) return [{ x: 0, y: 0, w: W, h: H }];
    if (n === 2) return [{ x: 0, y: 0, w: W, h }, { x: 0, y: y2, w: W, h }];
    if (n === 3) return [{ x: 0, y: 0, w: W, h }, { x: 0, y: y2, w, h }, { x: x2, y: y2, w, h }];
    return [{ x: 0, y: 0, w, h }, { x: x2, y: 0, w, h }, { x: 0, y: y2, w, h }, { x: x2, y: y2, w, h }];
  }

  // sobra da foto em cada eixo depois de cobrir o quadro (o que dá para arrastar)
  function photoFit(img, c) {
    const k = Math.max(c.w / img.width, c.h / img.height);
    return { k, sobraX: img.width * k - c.w, sobraY: img.height * k - c.h };
  }

  // desfoque por redução (ctx.filter não existe em todo Safari)
  function blurArea(ctx, x, y, w, h) {
    const tela = (cw, ch) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw)); c.height = Math.max(1, Math.round(ch)); return c; };
    const passo = (de, para, sx, sy, sw, sh) => { const c = para.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(de, sx, sy, sw, sh, 0, 0, para.width, para.height); return para; };
    let a = passo(ctx.canvas, tela(w / 4, h / 4), x, y, w, h);
    [12, 36, 12].forEach(div => { a = passo(a, tela(w / div, h / div), 0, 0, a.width, a.height); });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(a, x, y, w, h);
  }

  /* fundo = { photos: [{ img, fx, fy }], opacity }; devolve onde ficaram as fotos e o cartão */
  function renderFotos(canvas, d, t, fundo) {
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    const n = fundo.photos.length, cells = photoCells(n);
    cells.forEach((c, i) => {
      const f = fundo.photos[i];
      if (!f) { // quadro vazio, só na prévia
        ctx.fillStyle = t.line;
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = alpha(t.fg, 0.5);
        ctx.font = font(400, 120);
        ctx.textBaseline = 'middle';
        ctx.fillText('+', c.x + c.w / 2, c.y ? H - 150 : 150);
        return;
      }
      const { k, sobraX, sobraY } = photoFit(f.img, c);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(f.img, sobraX * f.fx / k, sobraY * f.fy / k, c.w / k, c.h / k, c.x, c.y, c.w, c.h);
    });
    ctx.textBaseline = 'alphabetic';

    // cartão: reduz o conteúdo até caber, deixando as fotos aparecerem em volta
    const CW = 800, PAD = 64, MAX = 1340, maxW = CW - PAD * 2;
    const foot = d.readCount > 0 ? 176 : 128, room = MAX - PAD * 2 - foot;
    let p, capaK = 1;
    busca: for (let s = 0.76; s >= 0.56; s -= 0.02) {
      for (capaK of [1, 0.85, 0.7]) { // diminui a capa antes de diminuir o texto
        p = plan(ctx, d, s, 0, maxW, 0, capaK);
        if (p.bottom <= room) break busca;
      }
    }
    if (p.bottom > room && p.review) {
      for (let m = p.review.lines.length - 1; m >= 1; m--) {
        p = plan(ctx, d, p.s, m, maxW, 0, capaK);
        if (p.bottom <= room) break;
      }
    }
    const ch = Math.round(p.bottom + foot + PAD * 2);
    const card = { x: (W - CW) / 2, y: Math.round((H - ch) / 2), w: CW, h: ch };
    const forma = () => { ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 48); };
    ctx.save();
    forma(); ctx.clip();
    blurArea(ctx, card.x, card.y, card.w, card.h);
    ctx.fillStyle = alpha(t.bg, fundo.opacity);
    ctx.fillRect(card.x, card.y, card.w, card.h);
    ctx.restore();

    ctx.save();
    ctx.translate(0, card.y + PAD);
    drawContent(ctx, d, p, t);
    ctx.restore();

    const base = card.y + card.h - PAD - (d.readCount > 0 ? 48 : 0);
    ctx.fillStyle = alpha(t.fg, 0.25);
    ctx.fillRect(W / 2 - 120, base - 78, 240, 2);
    drawFooterText(ctx, d, t, base, 36, 32, 48);
    return { cells, card };
  }

  function drawFooterText(ctx, d, t, base, size, small, gap) {
    ctx.fillStyle = t.fg;
    const user = (d.user || '').replace(/^@+/, '').trim();
    const texto = (user ? '@' + user + ' · ' : '') + 'Marginália';
    ctx.font = font(700, size);
    while (size > 20 && ctx.measureText(texto).width > 672) ctx.font = font(700, size -= 2);
    ctx.fillText(texto, W / 2, base);
    if (d.readCount > 0) {
      ctx.fillStyle = alpha(t.fg, 0.75);
      ctx.font = font(400, small);
      ctx.fillText(d.readCount + 'ª leitura de ' + d.readYear, W / 2, base + gap);
    }
  }

  /* retrospectiva do ano: d = { year, total, avg, genre, caption, covers, user } */
  function renderRetro(canvas, d, themeKey) {
    const t = THEMES[themeKey] || THEMES.cereja;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    const texto = (s, x, y, peso, tam, cor, maxW) => {
      ctx.font = font(peso, tam);
      while (maxW && tam > 20 && ctx.measureText(s).width > maxW) { tam -= 2; ctx.font = font(peso, tam); }
      ctx.fillStyle = cor;
      ctx.fillText(s, x, y);
    };
    const suave = alpha(t.fg, 0.7);

    ctx.letterSpacing = '-1.5px';
    texto('Meu ' + d.year + ' em livros', W / 2, 290, 700, 76, t.fg, MAXW);
    ctx.letterSpacing = '-12px';
    texto(String(d.total), W / 2 - 6, 610, 700, 340, t.accent, MAXW);
    ctx.letterSpacing = '0px';
    texto(d.total === 1 ? 'livro lido' : 'livros lidos', W / 2, 690, 600, 48, t.fg);

    const n = d.covers.length, cw = 270, ch = 405, gap = 35, cy = 850;
    if (n) {
      texto(d.caption, W / 2, 806, 400, 36, suave);
      const x0 = W / 2 - (n * cw + (n - 1) * gap) / 2;
      d.covers.forEach((c, i) => drawCover(ctx, c, x0 + i * (cw + gap), cy, cw, ch, t, 0.7));
    }

    const dados = [];
    if (d.avg) dados.push(['Nota média', formatRating(d.avg)]);
    if (d.genre) dados.push(['Gênero mais lido', d.genre]);
    dados.forEach(([rot, val], i) => {
      const x = dados.length === 1 ? W / 2 : W / 2 + (i ? 1 : -1) * 225;
      texto(rot, x, 1400, 400, 36, suave);
      texto(val, x, 1474, 700, 60, t.fg, dados.length === 1 ? MAXW : 420);
    });

    ctx.fillStyle = t.line;
    ctx.fillRect(W / 2 - 160, FOOT_LINE_Y, 320, 2);
    const user = (d.user || '').replace(/^@+/, '').trim();
    texto((user ? '@' + user + ' · ' : '') + 'Marginália', W / 2, FOOT_BASE, 700, FOOT_TEXT, t.fg);
  }

  window.Story = { THEMES, render, renderRetro, photoFit, W, H, formatRating };
})();
