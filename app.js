/* Marginália — app */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const T = Story.THEMES;

  const GENEROS = ['Romance', 'Fantasia', 'Ficção científica', 'Suspense', 'Terror', 'Clássico', 'Drama', 'Não ficção', 'Biografia', 'Poesia', 'HQ', 'Young adult', 'Autoajuda'];
  const SELOS = ['Favorito', 'Recomendo', 'Releria', 'Me fez chorar', 'Não consegui largar', 'Plot twist', 'Final perfeito', 'Superestimado'];

  const st = {
    livro: { titulo: '', autor: '', capaUrl: '', capaImg: null },
    nota: 0, resenha: '', genero: '', selos: [],
    id: '', criado: 0, ano: 0, num: 0, daLista: false, // leitura salva
    lendoId: '', // avaliação que nasceu do "lendo agora"
    data: '', modelo: 'avaliacao', citacao: '',
    // fundo do story do livro e das outras imagens; as fotos não são salvas
    fundoLivro: { tipo: 'liso', fotos: [] }, fundoVista: { tipo: 'liso', fotos: [] }, transp: 50,
    formato: 'story',
    vista: '', // outra imagem aberta na tela do story: 'retro-2026', 'estante-2026' ou 'lendo'
    user: localStorage.getItem('marginalia.user') || '',
    tema: localStorage.getItem('marginalia.tema') || 'cereja',
    mostrarLidos: localStorage.getItem('marginalia.mostrarLidos') !== '0',
  };

  /* ---------- tema do app ---------- */
  function aplicarTema() {
    const t = T[st.tema] || T.cereja;
    const r = document.documentElement.style;
    r.setProperty('--bg', t.bg); r.setProperty('--fg', t.fg);
    r.setProperty('--line', t.line); r.setProperty('--accent', t.accent);
    document.body.classList.toggle('escuro', st.tema === 'noite');
    document.querySelector('meta[name=theme-color]').content = t.bg;
  }

  /* ---------- navegação ---------- */
  let telaAtual = 1, vistaDados = null; // dados da imagem em st.vista, lidos uma vez por visita
  function mostrarTela(n, vista = '') {
    telaAtual = n; st.vista = vista; vistaDados = null;
    [1, 2, 3, 4].forEach(i => { $('#tela' + i).hidden = i !== n; });
    document.querySelectorAll('.steps li').forEach(li => li.classList.toggle('on', +li.dataset.step === n && !vista));
    window.scrollTo(0, 0);
    if (timerRascunho) salvarRascunho();
    if (n === 1) { pintarRascunho(); pintarLendo(); pintarLembrete(); }
    if (n === 2) preencherAvaliar();
    if (n === 3) desenhar();
    if (n === 4) listarLeituras();
  }
  function ir(n, vista = '') {
    mostrarTela(n, vista);
    if (n === 1) setTimeout(() => $('#q').focus(), 50);
    if (history.state?.tela !== n || (history.state.vista || '') !== vista) history.pushState({ tela: n, vista }, '');
  }
  window.addEventListener('popstate', e => mostrarTela(e.state?.tela || 1, e.state?.vista || ''));
  document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => ir(+b.dataset.ir)));

  /* ---------- busca ---------- */
  let jsonpN = 0;
  function jsonp(url, ms = 9000) {
    return new Promise((ok, erro) => {
      const cb = '__mg' + (++jsonpN) + Date.now();
      const s = document.createElement('script');
      const fim = () => { delete window[cb]; s.remove(); clearTimeout(tm); };
      const tm = setTimeout(() => { fim(); erro(new Error('tempo')); }, ms);
      window[cb] = d => { fim(); ok(d); };
      s.onerror = () => { fim(); erro(new Error('rede')); };
      s.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cb;
      document.head.appendChild(s);
    });
  }

  async function buscaItunes(q) {
    const d = await jsonp(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=ebook&entity=ebook&country=br&limit=24`);
    return (d.results || []).filter(r => r.artworkUrl100).map(r => ({
      titulo: r.trackName, autor: r.artistName || '',
      thumb: r.artworkUrl100.replace(/\/\d+x\d+bb\./, '/300x450bb.'),
      capa: r.artworkUrl100.replace(/\/\d+x\d+bb\./, '/1000x1500bb.'),
    }));
  }

  async function buscaOpenLibrary(q) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=24&fields=title,author_name,cover_i`, { signal: ctl.signal });
      const d = await r.json();
      return (d.docs || []).filter(x => x.cover_i).map(x => ({
        titulo: x.title, autor: (x.author_name || [])[0] || '',
        thumb: `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg`,
        capa: `https://covers.openlibrary.org/b/id/${x.cover_i}-L.jpg`,
      }));
    } finally { clearTimeout(tm); }
  }

  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  let buscaId = 0;
  async function buscar(q) {
    q = q.trim();
    const id = ++buscaId;
    const grade = $('#resultados');
    if (q.length < 2) { grade.innerHTML = ''; $('#status').textContent = ''; return; }
    $('#status').textContent = 'Buscando…';
    const vistos = new Set(); const lista = [];
    const juntar = arr => {
      if (id !== buscaId) return;
      arr.forEach(l => { const k = norm(l.titulo) + '|' + norm(l.autor); if (!vistos.has(k)) { vistos.add(k); lista.push(l); } });
      mostrar(lista);
    };
    const res = await Promise.allSettled([buscaItunes(q).then(juntar), buscaOpenLibrary(q).then(juntar)]);
    if (id !== buscaId) return;
    if (!lista.length) {
      $('#status').textContent = res.every(r => r.status === 'rejected')
        ? 'Sem conexão com a busca. Tente de novo ou envie uma foto da capa.'
        : 'Nada encontrado. Tente outro nome ou envie uma foto da capa.';
    } else $('#status').textContent = 'Toque na capa certa';
  }

  function mostrar(lista) {
    const grade = $('#resultados');
    grade.innerHTML = '';
    lista.slice(0, 30).forEach(l => {
      const b = document.createElement('button');
      b.className = 'livro'; b.type = 'button';
      b.innerHTML = '<div class="c"><img loading="lazy" alt=""></div><div class="t"></div><div class="a"></div>';
      const img = b.querySelector('img');
      img.src = l.thumb; img.alt = 'Capa de ' + l.titulo;
      img.onerror = () => b.remove();
      b.querySelector('.t').textContent = l.titulo;
      b.querySelector('.a').textContent = l.autor;
      b.addEventListener('click', () => escolher(l));
      grade.appendChild(b);
    });
  }

  let debounce;
  $('#q').addEventListener('input', e => { clearTimeout(debounce); debounce = setTimeout(() => buscar(e.target.value), 450); });
  $('#formBusca').addEventListener('submit', e => { e.preventDefault(); clearTimeout(debounce); $('#q').blur(); buscar($('#q').value); });

  /* ---------- livros lidos no ano (um número por ano, salvo no aparelho) ---------- */
  const anoAtual = () => new Date().getFullYear();
  const chaveLidos = ano => 'marginalia.lidos.' + ano;
  const lerLidos = (ano = anoAtual()) => parseInt(localStorage.getItem(chaveLidos(ano)), 10) || 0;
  const chaveMeta = ano => 'marginalia.meta.' + ano;
  const lerMeta = (ano = anoAtual()) => parseInt(localStorage.getItem(chaveMeta(ano)), 10) || 0;
  function salvarMeta(n, ano = anoAtual()) {
    if (n > 0) localStorage.setItem(chaveMeta(ano), Math.min(999, n)); else localStorage.removeItem(chaveMeta(ano));
    pintarLidos();
  }
  function pintarLidos() {
    const n = lerLidos();
    $('#lidosNum').value = n;
    $('#lidosMenos').disabled = n <= 0;
    $('#lidosMais').disabled = n >= 999;
    const meta = lerMeta();
    $('#lidosTxt').textContent = (meta ? `de ${meta} ${meta === 1 ? 'livro' : 'livros'} em ` : n === 1 ? 'livro lido em ' : 'livros lidos em ') + anoAtual();
    $('#metaBarra').hidden = !meta;
    $('#metaBarra i').style.width = (meta ? Math.min(100, n / meta * 100) : 0) + '%';
    $('#metaTxt').textContent = meta && n >= meta ? 'Meta batida!' : 'Meta do ano';
    $('#metaNum').value = meta || '';
  }
  function salvarLidos(n, ano = anoAtual()) {
    localStorage.setItem(chaveLidos(ano), Math.max(0, Math.min(999, n || 0)));
    pintarLidos();
  }
  $('#lidosMenos').addEventListener('click', () => salvarLidos(lerLidos() - 1));
  $('#lidosMais').addEventListener('click', () => salvarLidos(lerLidos() + 1));
  $('#metaNum').addEventListener('focus', e => e.target.select());
  $('#metaNum').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('#metaNum').addEventListener('change', e => salvarMeta(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)); // vazio tira a meta
  $('#lidosNum').addEventListener('focus', e => e.target.select());
  $('#lidosNum').addEventListener('change', e => {
    const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
    if (Number.isNaN(n)) pintarLidos(); else salvarLidos(n); // vazio ou letra: mantém o que já tinha
  });
  $('#lidosNum').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

  /* ---------- capas com CORS ---------- */
  function carregar(src, cors) {
    return new Promise((ok, erro) => {
      const i = new Image();
      if (cors) i.crossOrigin = 'anonymous';
      i.decoding = 'async';
      i.onload = () => ok(i); i.onerror = () => erro(new Error('img'));
      i.src = src;
    });
  }
  function exportavel(img) {
    try { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); return true; }
    catch { return false; }
  }
  async function capaExportavel(url) {
    const tentativas = [url, 'https://wsrv.nl/?url=' + encodeURIComponent(url) + '&output=jpg&q=92'];
    for (const u of tentativas) {
      try { const i = await carregar(u, true); if (exportavel(i) && i.naturalWidth > 20) return i; } catch { /* próxima */ }
    }
    return null;
  }

  async function escolher(l) {
    const livro = st.livro = { titulo: l.titulo, autor: l.autor, capaUrl: l.thumb, capaImg: null };
    novaAvaliacao();
    ir(2); mudou();
    $('#status').textContent = '';
    let img = await capaExportavel(l.capa);
    if (!img && l.thumb !== l.capa) img = await capaExportavel(l.thumb);
    const lendo = lerLendo();
    if (livro.lendoId && lendo?.id === livro.lendoId) { // virou "lendo agora" antes de a capa chegar
      salvarLendo({ ...lendo, capa: capaParaSalvar(img) || lendo.capa });
      return;
    }
    if (st.livro !== livro || livro.capaUrl !== l.thumb) return; // trocou de livro ou de capa no meio
    if (img) { st.livro.capaImg = img; st.livro.capaUrl = img.src; }
    else st.livro.capaUrl = '';
    mostrarCapa();
    if (st.id) Leituras.salvar(registro()).catch(() => {}); // a capa chegou depois de salvar
    else mudou();
    if (telaAtual === 3) desenhar();
  }

  function usarFoto(file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    carregar(url, false).then(img => {
      if (telaAtual !== 2) { st.livro = { titulo: $('#q').value.trim(), autor: '', capaUrl: url, capaImg: img }; novaAvaliacao(); ir(2); }
      else { st.livro.capaImg = img; st.livro.capaUrl = url; mostrarCapa(); }
      mudou();
      if (!st.livro.titulo) setTimeout(() => $('#titulo').focus(), 100);
    });
  }
  $('#foto').addEventListener('change', e => { usarFoto(e.target.files[0]); e.target.value = ''; });
  $('#foto2').addEventListener('change', e => { usarFoto(e.target.files[0]); e.target.value = ''; });
  $('#btnTrocarCapa').addEventListener('click', () => $('#foto2').click());

  /* ---------- avaliar ---------- */
  function novaAvaliacao() {
    st.nota = 0; st.resenha = ''; st.genero = ''; st.selos = [];
    st.id = ''; st.criado = 0; st.ano = 0; st.num = 0; st.daLista = false; st.lendoId = '';
    st.data = ''; st.modelo = 'avaliacao'; st.citacao = '';
    st.fundoLivro = { tipo: 'liso', fotos: [] };
  }

  function mostrarCapa() {
    const img = $('#capaAval');
    if (st.livro.capaUrl) { img.src = st.livro.capaUrl; img.hidden = false; $('#semCapa').hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; $('#semCapa').hidden = false; }
  }

  function autoAltura(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }

  function preencherAvaliar() {
    mostrarCapa();
    $('#titulo').value = st.livro.titulo; autoAltura($('#titulo'));
    $('#autor').value = st.livro.autor;
    $('#resenha').value = st.resenha; contar();
    $('#user').value = st.user;
    $('#data').max = hoje(); $('#data').value = st.data; pintarDicaData();
    $('#btnExcluir').hidden = !st.id; armarExcluir(false);
    $('#btnAindaLendo').hidden = !!st.id; armarAindaLendo(false);
    pintarEstrelas(); pintarChips();
  }
  $('#titulo').addEventListener('input', e => { st.livro.titulo = e.target.value.replace(/\n/g, ' '); autoAltura(e.target); mudou(); });
  $('#autor').addEventListener('input', e => { st.livro.autor = e.target.value; mudou(); });
  function contar() { $('#contador').textContent = $('#resenha').value.length + '/180'; }
  $('#resenha').addEventListener('input', e => { st.resenha = e.target.value.slice(0, 180); contar(); mudou(); });
  $('#user').addEventListener('input', e => {
    st.user = e.target.value.replace(/^@+/, '').replace(/\s/g, '');
    if (e.target.value !== st.user) e.target.value = st.user;
    localStorage.setItem('marginalia.user', st.user);
  });

  const hoje = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const dataValida = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && v >= '1900-01-01' && v <= hoje() ? v : '');
  function pintarDicaData() {
    $('#dicaData').textContent = 'Conta nas leituras de ' + (st.data ? +st.data.slice(0, 4) : st.ano || anoAtual()) + '.';
  }
  $('#data').addEventListener('change', e => {
    st.data = dataValida(e.target.value);
    if (e.target.value !== st.data) e.target.value = st.data; // data futura ou inválida
    pintarDicaData(); mudou();
  });

  /* rascunho: guarda sozinho o que ainda não virou story */
  const RASCUNHO = 'marginalia.rascunho';
  let timerRascunho = 0, capaCache = { img: null, url: '' };
  function capaDoLivro() {
    if (capaCache.img !== st.livro.capaImg) capaCache = { img: st.livro.capaImg, url: capaParaSalvar(st.livro.capaImg) };
    return capaCache.url || (/^https:/.test(st.livro.capaUrl) ? st.livro.capaUrl : '');
  }
  function mudou() { clearTimeout(timerRascunho); timerRascunho = setTimeout(salvarRascunho, 400); }
  function salvarRascunho() {
    clearTimeout(timerRascunho); timerRascunho = 0;
    const { titulo, autor } = st.livro;
    const r = { titulo, autor, capa: capaDoLivro(), nota: st.nota, resenha: st.resenha, genero: st.genero, selos: st.selos,
      data: st.data, citacao: st.citacao, id: st.id, criado: st.criado, ano: st.ano, num: st.num, daLista: st.daLista, lendoId: st.lendoId };
    try { localStorage.setItem(RASCUNHO, JSON.stringify(r)); } catch { /* sem espaço */ }
  }
  function lerRascunho() { try { return JSON.parse(localStorage.getItem(RASCUNHO)); } catch { return null; } }
  function apagarRascunho() { clearTimeout(timerRascunho); timerRascunho = 0; localStorage.removeItem(RASCUNHO); pintarRascunho(); }
  function pintarRascunho() {
    const r = lerRascunho();
    $('#rascunho').hidden = !r;
    $('#rascunhoTitulo').textContent = r?.titulo?.trim() ? ' de ' + r.titulo.trim() : '';
  }
  // saiu do app no meio da digitação
  document.addEventListener('visibilitychange', () => { if (document.hidden && timerRascunho) salvarRascunho(); });
  window.addEventListener('pagehide', () => { if (timerRascunho) salvarRascunho(); });
  $('#btnDescartar').addEventListener('click', apagarRascunho);
  $('#btnRascunho').addEventListener('click', async () => {
    const r = lerRascunho();
    if (!r) return;
    const img = await abrirCapa(r.capa);
    novaAvaliacao();
    st.livro = { titulo: r.titulo, autor: r.autor, capaUrl: img ? img.src : '', capaImg: img };
    ['nota', 'resenha', 'genero', 'selos', 'data', 'citacao', 'id', 'criado', 'ano', 'num', 'daLista'].forEach(k => { st[k] = r[k]; });
    st.lendoId = r.lendoId || '';
    ir(2);
  });
  async function abrirCapa(capa) {
    if (!capa) return null;
    return capa.startsWith('data:') ? carregar(capa).catch(() => null) : capaExportavel(capa);
  }

  /* ---------- lendo agora: um livro por vez, com a página; guarda também o que já foi escrito na avaliação ---------- */
  const LENDO = 'marginalia.lendo', ESCRITO = ['nota', 'resenha', 'genero', 'selos', 'data', 'citacao'];
  function lerLendo() { try { return JSON.parse(localStorage.getItem(LENDO)); } catch { return null; } }
  function salvarLendo(l) {
    try { if (l) localStorage.setItem(LENDO, JSON.stringify(l)); else localStorage.removeItem(LENDO); } catch { return false; }
    pintarLendo();
    return true;
  }
  function pintarLendo() {
    const l = lerLendo();
    $('#lendo').hidden = !l;
    armarTirar(false);
    if (!l) return;
    const img = $('#lendoCapa');
    img.hidden = !l.capa;
    if (!l.capa) img.removeAttribute('src'); else if (img.getAttribute('src') !== l.capa) img.src = l.capa;
    $('#lendoTitulo').textContent = l.titulo;
    $('#lendoPag').value = l.pagina || '';
    $('#lendoTotal').value = l.total || '';
    $('#lendoBarra').hidden = !l.total;
    $('#lendoBarra i').style.width = (l.total ? l.pagina / l.total * 100 : 0) + '%';
  }
  [['#lendoPag', 'pagina'], ['#lendoTotal', 'total']].forEach(([id, campo]) => {
    $(id).addEventListener('focus', e => e.target.select());
    $(id).addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
    $(id).addEventListener('change', e => {
      const l = lerLendo();
      if (!l) return;
      l[campo] = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0;
      if (l.total && l.pagina > l.total) l.pagina = l.total;
      salvarLendo(l);
    });
  });
  let trocaArmada = false;
  function armarAindaLendo(sim) {
    trocaArmada = sim;
    $('#btnAindaLendo').textContent = sim ? 'Toque de novo para trocar “' + lerLendo().titulo + '” por este' : 'Ainda estou lendo';
    $('#btnAindaLendo').classList.toggle('confirmar', sim);
  }
  $('#btnAindaLendo').addEventListener('click', () => {
    const titulo = st.livro.titulo.trim(), atual = lerLendo(), mesmo = atual && atual.id === st.lendoId;
    if (!titulo) { $('#titulo').focus(); return; }
    if (atual && !mesmo && !trocaArmada) { armarAindaLendo(true); return; }
    const l = { id: mesmo ? atual.id : Leituras.novoId(), titulo, autor: st.livro.autor.trim(), capa: capaDoLivro(),
      pagina: mesmo ? atual.pagina : 0, total: mesmo ? atual.total : 0 };
    ESCRITO.forEach(k => { l[k] = st[k]; });
    if (!salvarLendo(l)) { $('#btnAindaLendo').textContent = 'Não deu para salvar neste navegador'; return; }
    st.livro.lendoId = st.lendoId = l.id;
    apagarRascunho();
    $('#q').value = ''; $('#resultados').innerHTML = ''; $('#status').textContent = '';
    ir(1);
  });
  $('#btnLendoTerminei').addEventListener('click', async () => {
    const l = lerLendo();
    if (!l) return;
    const img = await abrirCapa(l.capa);
    novaAvaliacao();
    st.livro = { titulo: l.titulo, autor: l.autor, capaUrl: img ? img.src : '', capaImg: img };
    ESCRITO.forEach(k => { st[k] = l[k]; });
    st.lendoId = l.id;
    ir(2); mudou();
  });
  $('#btnLendoStory').addEventListener('click', () => abrirVista('lendo'));
  let tirarArmado = false;
  function armarTirar(sim) {
    tirarArmado = sim;
    $('#btnLendoTirar').textContent = sim ? 'Tirar mesmo?' : 'Tirar';
    $('#btnLendoTirar').classList.toggle('confirmar', sim);
  }
  $('#btnLendoTirar').addEventListener('click', () => { if (tirarArmado) salvarLendo(null); else armarTirar(true); });

  // estrelas com meia estrela
  const STAR = 'M12 2.6l2.75 5.95 6.5.72-4.85 4.4 1.35 6.4L12 16.8l-5.75 3.27 1.35-6.4-4.85-4.4 6.5-.72z';
  const est = $('#estrelas');
  est.innerHTML = [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 24 24"><defs><clipPath id="m${i}"><rect x="0" y="0" width="12" height="24"/></clipPath></defs>
    <path d="${STAR}" fill="var(--line)" stroke="var(--line)" stroke-width="1.4" stroke-linejoin="round"/>
    <path class="f" d="${STAR}" fill="var(--accent)" stroke="var(--accent)" stroke-width="1.4" stroke-linejoin="round"/></svg>`).join('');
  function pintarEstrelas() {
    est.querySelectorAll('svg').forEach((svg, i) => {
      const f = st.nota - i, p = svg.querySelector('.f');
      p.style.display = f > 0 ? '' : 'none';
      p.setAttribute('clip-path', f > 0 && f < 1 ? `url(#m${i})` : '');
    });
    est.setAttribute('aria-valuenow', st.nota);
    const n = $('#nota');
    n.textContent = st.nota ? Story.formatRating(st.nota) : 'toque nas estrelas';
    n.classList.toggle('vazia', !st.nota);
  }
  function notaPorX(x) {
    const svgs = est.querySelectorAll('svg');
    for (let i = 0; i < 5; i++) {
      const r = svgs[i].getBoundingClientRect();
      if (x < r.right + 4 || i === 4) return x < r.left + r.width / 2 ? i + 0.5 : i + 1;
    }
  }
  let arrastando = false;
  est.addEventListener('pointerdown', e => { arrastando = true; est.setPointerCapture(e.pointerId); st.nota = notaPorX(e.clientX); pintarEstrelas(); });
  est.addEventListener('pointermove', e => { if (arrastando) { st.nota = notaPorX(e.clientX); pintarEstrelas(); } });
  est.addEventListener('pointerup', () => { arrastando = false; mudou(); });
  est.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') st.nota = Math.min(5, st.nota + 0.5);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') st.nota = Math.max(0.5, st.nota - 0.5);
    else return;
    e.preventDefault(); pintarEstrelas(); mudou();
  });

  function pintarChips() {
    const g = $('#generos'), s = $('#selos');
    g.innerHTML = ''; s.innerHTML = '';
    GENEROS.forEach(nome => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (st.genero === nome ? ' on' : ''); b.textContent = nome;
      b.setAttribute('aria-pressed', st.genero === nome);
      b.onclick = () => { st.genero = st.genero === nome ? '' : nome; pintarChips(); mudou(); };
      g.appendChild(b);
    });
    SELOS.forEach(nome => {
      const on = st.selos.includes(nome);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (on ? ' on' : ''); b.textContent = nome;
      b.setAttribute('aria-pressed', on);
      b.disabled = !on && st.selos.length >= 3;
      b.onclick = () => { st.selos = on ? st.selos.filter(x => x !== nome) : [...st.selos, nome].slice(0, 3); pintarChips(); mudou(); };
      s.appendChild(b);
    });
  }

  $('#btnVoltar').addEventListener('click', () => ir(st.daLista ? 4 : 1));
  $('#btnGerar').addEventListener('click', async () => {
    if (!st.livro.titulo.trim()) { $('#titulo').focus(); return; }
    if (!st.nota) { $('#nota').textContent = 'dê uma nota primeiro'; est.focus(); return; }
    await guardar();
    ir(3);
  });

  /* ---------- minhas leituras ---------- */
  function capaParaSalvar(img) {
    if (!img || !img.naturalWidth) return '';
    try {
      const k = Math.min(1, 600 / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); // PNG transparente
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.84);
    } catch { return ''; }
  }
  function registro() {
    return { id: st.id, criado: st.criado, atualizado: Date.now(), ano: st.ano, num: st.num,
      titulo: st.livro.titulo.trim(), autor: st.livro.autor.trim(), capa: capaParaSalvar(st.livro.capaImg),
      nota: st.nota, resenha: st.resenha.trim(), genero: st.genero, selos: [...st.selos], data: st.data, citacao: st.citacao.trim() };
  }
  async function guardar() {
    const nova = !st.id;
    // a data é opcional: sem ela, vale o ano que a leitura já tinha ou o atual
    const ano = st.data ? +st.data.slice(0, 4) : st.ano || anoAtual();
    if (nova) { st.id = Leituras.novoId(); st.criado = Date.now(); }
    if (nova || ano !== st.ano) { // soma no contador do ano; se mudou de ano, tira do anterior
      if (!nova) salvarLidos(lerLidos(st.ano) - 1, st.ano);
      salvarLidos(lerLidos(ano) + 1, ano);
      st.ano = ano; st.num = lerLidos(ano);
    }
    try {
      await Leituras.salvar(registro());
      $('#salvo').textContent = 'Salvo em “Minhas leituras”.';
      apagarRascunho();
      if (st.lendoId && lerLendo()?.id === st.lendoId) salvarLendo(null); // terminou o livro
    } catch {
      if (nova) { st.id = ''; salvarLidos(lerLidos(ano) - 1, ano); }
      $('#salvo').textContent = 'Não deu para salvar a leitura neste navegador, mas você pode compartilhar o story.';
    }
  }

  async function listarLeituras() {
    pintarUltimoBackup();
    const alvo = $('#listaLeituras');
    let ls = [];
    try { ls = await Leituras.todas(); } catch { /* navegador sem armazenamento */ }
    alvo.innerHTML = '';
    $('#semLeituras').hidden = ls.length > 0;
    [...new Set(ls.map(l => l.ano))].sort((a, b) => b - a).forEach(ano => {
      const doAno = ls.filter(l => l.ano === ano);
      const topo = document.createElement('div'); topo.className = 'ano-topo';
      topo.innerHTML = '<h2></h2><span class="muted"></span>';
      topo.querySelector('h2').textContent = ano;
      topo.querySelector('span').textContent = doAno.length + (doAno.length === 1 ? ' avaliação' : ' avaliações');
      const grade = document.createElement('div'); grade.className = 'grade';
      doAno.forEach(l => grade.appendChild(cartao(l)));
      const botoes = document.createElement('div'); botoes.className = 'do-ano';
      [['retro', 'Retrospectiva de '], ['estante', 'Estante de ']].forEach(([tipo, nome]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ghost ' + tipo; b.textContent = nome + ano;
        b.addEventListener('click', () => abrirVista(tipo + '-' + ano));
        botoes.append(b);
      });
      alvo.append(topo, grade, botoes);
    });
  }
  function abrirVista(vista) { st.fundoVista = { tipo: 'liso', fotos: [] }; ir(3, vista); }
  const tipoVista = () => st.vista.split('-')[0];
  const anoVista = () => +st.vista.split('-')[1];
  $('#btnVoltarVista').addEventListener('click', () => ir(tipoVista() === 'lendo' ? 1 : 4));
  async function dadosEstante(ano) {
    const ls = (await Leituras.todas()).filter(l => l.ano === ano).reverse(); // da primeira para a última do ano
    const books = await Promise.all(ls.map(async l => ({ title: l.titulo, cover: l.capa ? await carregar(l.capa).catch(() => null) : null })));
    return { year: ano, books, user: st.user };
  }
  async function dadosLendo() {
    const l = lerLendo();
    return l && { title: l.titulo, author: l.autor, page: l.pagina, pages: l.total, cover: await abrirCapa(l.capa), user: st.user };
  }
  async function dadosRetro(ano) {
    const ls = (await Leituras.todas()).filter(l => l.ano === ano);
    const favoritos = ls.filter(l => l.selos.includes('Favorito'));
    const destaques = (favoritos.length ? favoritos : ls).filter(l => l.capa).sort((a, b) => b.nota - a.nota || b.criado - a.criado).slice(0, 3);
    const covers = (await Promise.all(destaques.map(l => carregar(l.capa).catch(() => null)))).filter(Boolean);
    const vezes = {};
    ls.forEach(l => { if (l.genero) vezes[l.genero] = (vezes[l.genero] || 0) + 1; });
    const um = covers.length === 1;
    return {
      year: ano, total: Math.max(lerLidos(ano), ls.length), covers, user: st.user,
      avg: ls.length ? ls.reduce((s, l) => s + l.nota, 0) / ls.length : 0,
      genre: Object.keys(vezes).sort((a, b) => vezes[b] - vezes[a])[0] || '',
      caption: favoritos.length ? (um ? 'Favorito do ano' : 'Favoritos do ano') : (um ? 'Destaque do ano' : 'Destaques do ano'),
    };
  }
  function cartao(l) {
    const b = document.createElement('button');
    b.className = 'livro'; b.type = 'button';
    b.innerHTML = '<div class="c"></div><div class="t"></div><div class="n"></div>';
    if (l.capa) { const i = new Image(); i.alt = ''; i.src = l.capa; b.querySelector('.c').append(i); }
    else { const s = document.createElement('span'); s.className = 'sem-capa'; s.textContent = 'sem capa'; b.querySelector('.c').append(s); }
    b.querySelector('.t').textContent = l.titulo;
    b.querySelector('.n').textContent = '★ ' + Story.formatRating(l.nota);
    b.addEventListener('click', () => abrirLeitura(l));
    return b;
  }
  async function abrirLeitura(l) {
    let img = null;
    if (l.capa) try { img = await carregar(l.capa); } catch { /* segue sem capa */ }
    st.livro = { titulo: l.titulo, autor: l.autor, capaUrl: img ? l.capa : '', capaImg: img };
    novaAvaliacao();
    Object.assign(st, { id: l.id, criado: l.criado, ano: l.ano, num: l.num, daLista: true,
      nota: l.nota, resenha: l.resenha, genero: l.genero, selos: [...l.selos], data: l.data || '', citacao: l.citacao || '' });
    ir(2);
  }

  /* ---------- backup ---------- */
  const avisoBackup = t => { $('#statusBackup').textContent = t; };
  /* lembrete: aparece se há leituras fora do último backup e já faz 30 dias (ou se nunca houve um) */
  const ULTIMO = 'marginalia.backup', ADIADO = 'marginalia.backupAdiado', DIA = 864e5;
  const lerMomento = k => parseInt(localStorage.getItem(k), 10) || 0;
  async function pintarLembrete() {
    let ls = [];
    try { ls = await Leituras.todas(); } catch { /* sem armazenamento, sem lembrete */ }
    const ultimo = lerMomento(ULTIMO), dias = Math.floor((Date.now() - ultimo) / DIA);
    const novas = ls.filter(l => l.atualizado > ultimo).length;
    const mostrar = Date.now() - lerMomento(ADIADO) >= 30 * DIA && (ultimo ? novas > 0 && dias >= 30 : ls.length >= 3);
    $('#lembrete').hidden = !mostrar;
    $('#btnLembrete').hidden = false;
    $('#lembreteTxt').textContent = ultimo ? `Seu último backup foi há ${dias} dias.` : 'Suas leituras ainda não têm backup.';
  }
  function pintarUltimoBackup() {
    const u = lerMomento(ULTIMO);
    $('#ultimoBackup').textContent = u ? 'Último backup: ' + new Date(u).toLocaleDateString('pt-BR') + '.' : '';
  }
  $('#btnLembreteDepois').addEventListener('click', () => { localStorage.setItem(ADIADO, Date.now()); $('#lembrete').hidden = true; });
  $('#btnLembrete').addEventListener('click', async () => {
    const ok = await gerarBackup();
    $('#lembreteTxt').textContent = $('#statusBackup').textContent;
    $('#btnLembrete').hidden = ok;
  });
  $('#btnBaixarBackup').addEventListener('click', gerarBackup);
  async function gerarBackup() {
    try {
      const agora = Date.now();
      const leituras = await Leituras.todas();
      const lidos = {}, metas = {};
      Object.keys(localStorage).forEach(k => {
        const m = /^marginalia\.(lidos|meta)\.(\d{4})$/.exec(k);
        if (m) (m[1] === 'lidos' ? lidos : metas)[m[2]] = parseInt(localStorage.getItem(k), 10) || 0;
      });
      const blob = new Blob([JSON.stringify({ app: 'marginalia', versao: 1, user: st.user, lidos, metas, leituras, lendo: lerLendo() })], { type: 'application/json' });
      const d = new Date(), dois = n => String(n).padStart(2, '0');
      baixar(blob, `marginalia-backup-${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}.json`);
      localStorage.setItem(ULTIMO, agora); pintarUltimoBackup();
      avisoBackup('Backup gerado. Guarde o arquivo em um lugar seguro.');
      return true;
    } catch { avisoBackup('Não deu para gerar o backup.'); return false; }
  }

  // aceita só o que o app entende, mesmo que o arquivo tenha sido alterado
  function limparLeitura(l) {
    const txt = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
    const num = v => (Number.isFinite(v) ? v : 0);
    if (!l || !txt(l.id, 40) || !txt(l.titulo, 300).trim()) return null;
    const data = dataValida(txt(l.data, 10));
    const nota = Math.round(num(l.nota) * 2) / 2, ano = data ? +data.slice(0, 4) : Math.round(num(l.ano));
    if (nota < 0.5 || nota > 5 || ano < 1900 || ano > 9999) return null;
    return {
      id: txt(l.id, 40), criado: num(l.criado), atualizado: num(l.atualizado), ano,
      num: Math.max(0, Math.min(999, Math.round(num(l.num)))),
      titulo: txt(l.titulo, 300), autor: txt(l.autor, 300), nota, resenha: txt(l.resenha, 180),
      data, citacao: txt(l.citacao, 280),
      genero: GENEROS.includes(l.genero) ? l.genero : '',
      selos: SELOS.filter(s => Array.isArray(l.selos) && l.selos.includes(s)).slice(0, 3),
      capa: /^data:image\/(jpeg|png|webp);base64,/.test(l.capa) ? l.capa : '',
    };
  }
  function limparLendo(l) {
    const pag = v => (Number.isInteger(v) ? Math.max(0, Math.min(99999, v)) : 0);
    const r = l && limparLeitura({ ...l, ano: anoAtual(), nota: l.nota || 5 });
    if (!r) return null;
    const total = pag(l.total), pagina = total ? Math.min(total, pag(l.pagina)) : pag(l.pagina);
    const x = { id: r.id, titulo: r.titulo, autor: r.autor, capa: r.capa, pagina, total };
    ESCRITO.forEach(k => { x[k] = r[k]; });
    if (!l.nota) x.nota = 0;
    return x;
  }
  $('#arquivoBackup').addEventListener('change', async e => {
    const arq = e.target.files[0]; e.target.value = '';
    if (!arq) return;
    try {
      const b = JSON.parse(await arq.text());
      if (b?.app !== 'marginalia' || !Array.isArray(b.leituras)) throw new Error('formato');
      const atuais = new Map((await Leituras.todas()).map(l => [l.id, l]));
      // junta com o que já existe; se a leitura estiver nos dois, fica a mais recente
      const entram = b.leituras.map(limparLeitura).filter(l => l && !(atuais.get(l.id)?.atualizado >= l.atualizado));
      await Leituras.salvarVarias(entram);
      const total = {};
      (await Leituras.todas()).forEach(l => { total[l.ano] = (total[l.ano] || 0) + 1; });
      Object.entries(b.lidos || {}).forEach(([ano, n]) => { if (/^\d{4}$/.test(ano) && Number.isInteger(n)) total[ano] = Math.max(total[ano] || 0, n); });
      Object.entries(total).forEach(([ano, n]) => { if (n > lerLidos(ano)) salvarLidos(n, ano); });
      Object.entries(b.metas || {}).forEach(([ano, n]) => { if (/^\d{4}$/.test(ano) && Number.isInteger(n) && n > 0 && !lerMeta(ano)) salvarMeta(n, ano); });
      if (!st.user && typeof b.user === 'string') { st.user = b.user.replace(/[@\s]/g, '').slice(0, 60); localStorage.setItem('marginalia.user', st.user); }
      const lendo = limparLendo(b.lendo);
      if (lendo && !lerLendo() && !atuais.size) salvarLendo(lendo); // só em aparelho vazio, para não trazer de volta um livro já terminado
      if (!atuais.size && entram.length) localStorage.setItem(ULTIMO, Date.now()); // tudo o que está aqui veio do arquivo
      await listarLeituras();
      avisoBackup(!entram.length ? 'Tudo desse backup já estava aqui.' : entram.length === 1 ? '1 leitura restaurada.' : entram.length + ' leituras restauradas.');
    } catch { avisoBackup('Esse arquivo não parece ser um backup do Marginália.'); }
  });

  // excluir pede um segundo toque
  let excluirArmado = false;
  function armarExcluir(sim) {
    excluirArmado = sim;
    $('#btnExcluir').textContent = sim ? 'Toque de novo para excluir' : 'Excluir leitura';
    $('#btnExcluir').classList.toggle('confirmar', sim);
  }
  $('#btnExcluir').addEventListener('click', async () => {
    if (!excluirArmado) { armarExcluir(true); return; }
    const { id, ano } = st;
    if (!id) return;
    try { await Leituras.excluir(id); } catch { armarExcluir(false); return; }
    salvarLidos(lerLidos(ano) - 1, ano); apagarRascunho();
    st.livro = { titulo: '', autor: '', capaUrl: '', capaImg: null }; novaAvaliacao();
    ir(4);
  });
  $('#btnLeituras').addEventListener('click', () => { avisoBackup(''); ir(4); });

  /* ---------- story ---------- */
  function dados() {
    return { cover: st.livro.capaImg, title: st.livro.titulo.trim(), author: st.livro.autor.trim(), rating: st.nota,
      review: st.resenha.trim(), genre: st.genero, badges: st.selos, user: st.user,
      readCount: st.mostrarLidos ? st.num : 0, readYear: st.ano || anoAtual(), post: st.formato === 'post' };
  }
  $('#mostrarLidos').addEventListener('change', e => {
    st.mostrarLidos = e.target.checked;
    localStorage.setItem('marginalia.mostrarLidos', st.mostrarLidos ? '1' : '0');
    desenhar();
  });
  /* modelo: avaliação ou citação */
  let timerCitacao = 0;
  const comCitacao = () => st.modelo === 'citacao' && !st.vista;
  document.querySelectorAll('[data-formato]').forEach(b => b.addEventListener('click', () => { st.formato = b.dataset.formato; desenhar(); }));
  document.querySelectorAll('[data-modelo]').forEach(b => b.addEventListener('click', () => { st.modelo = b.dataset.modelo; desenhar(); }));
  $('#citacao').addEventListener('input', e => { st.citacao = e.target.value.replace(/\n/g, ' ').slice(0, 280); desenhar();
    clearTimeout(timerCitacao); timerCitacao = setTimeout(() => { if (st.id) Leituras.salvar(registro()).catch(() => {}); }, 400);
  });

  /* fundo com fotos */
  const fundoAtual = () => (st.vista ? st.fundoVista : st.fundoLivro);
  const comFotos = () => fundoAtual().tipo === 'fotos';
  let areas = null, trocar = -1; // trocar: qual foto será substituída (-1 = adicionar)

  async function lerFoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await carregar(url);
      const k = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight)); // foto de celular é enorme
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const m = document.createElement('canvas'); m.width = m.height = 160;
      const q = Math.min(c.width, c.height);
      m.getContext('2d').drawImage(c, (c.width - q) / 2, (c.height - q) / 2, q, q, 0, 0, 160, 160);
      return { img: c, mini: m.toDataURL('image/jpeg', 0.8), fx: 0.5, fy: 0.5 };
    } finally { URL.revokeObjectURL(url); }
  }
  function pedirFoto(i) {
    trocar = i < fundoAtual().fotos.length ? i : -1;
    $('#fotosFundo').multiple = trocar < 0;
    $('#fotosFundo').click();
  }
  $('#fotosFundo').addEventListener('change', async e => {
    const arqs = [...e.target.files], qual = trocar, lista = fundoAtual().fotos; e.target.value = '';
    let falhou = false;
    for (const a of arqs.slice(0, qual < 0 ? 4 - lista.length : 1)) {
      try {
        const f = await lerFoto(a);
        if (qual >= 0) lista[qual] = f; else if (lista.length < 4) lista.push(f);
      } catch { falhou = true; }
    }
    await desenhar();
    if (falhou) $('#dicaFotos').textContent = 'Não deu para abrir uma das fotos. Tente outra, em JPG ou PNG.';
  });
  document.querySelectorAll('[data-fundo]').forEach(b => b.addEventListener('click', () => { fundoAtual().tipo = b.dataset.fundo; desenhar(); }));
  $('#transp').addEventListener('input', e => { st.transp = +e.target.value; pintarStory(); });

  // arrastar uma miniatura sobre outra troca as duas de lugar (no teclado: setas)
  let ordenou = false;
  function trocarLugar(a, b) {
    [fundoAtual().fotos[a], fundoAtual().fotos[b]] = [fundoAtual().fotos[b], fundoAtual().fotos[a]];
    return desenhar();
  }
  function ordenavel(d, b, i) {
    let ini = null, alvo = -1;
    const cheias = () => [...document.querySelectorAll('#fotosLista .foto.cheia')];
    const soltar = () => { ini = null; d.classList.remove('levando'); d.style.transform = ''; cheias().forEach(x => x.classList.remove('alvo')); };
    d.classList.add('ordenavel');
    b.addEventListener('pointerdown', e => { ordenou = false; alvo = -1; ini = { x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', e => {
      if (!ini) return;
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!ordenou && Math.hypot(dx, dy) < 8) return;
      ordenou = true;
      d.classList.add('levando'); d.style.transform = `translate(${dx}px, ${dy}px)`;
      const fotos = cheias();
      alvo = fotos.findIndex((x, k) => { if (k === i) return false; const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 30 && e.clientY <= r.bottom + 30; });
      fotos.forEach((x, k) => x.classList.toggle('alvo', k === alvo));
    });
    b.addEventListener('pointerup', () => { const k = alvo, foi = ini && ordenou; soltar(); if (foi && k >= 0) setTimeout(() => trocarLugar(i, k)); });
    b.addEventListener('pointercancel', soltar);
    b.addEventListener('keydown', async e => {
      ordenou = false;
      const k = i + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
      if (k === i || !fundoAtual().fotos[k]) return;
      e.preventDefault(); await trocarLugar(i, k);
      cheias()[k]?.firstElementChild.focus();
    });
  }

  function pintarFundo() {
    const fotos = comFotos(), n = fundoAtual().fotos.length;
    document.querySelectorAll('[data-fundo]').forEach(b => {
      const on = b.dataset.fundo === fundoAtual().tipo;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    $('#painelFotos').hidden = !fotos;
    $('#transp').value = st.transp;
    $('.preview').classList.toggle('arrastavel', fotos && n > 0);
    $('#btnCompartilhar').disabled = (fotos && !n) || (comCitacao() && !st.citacao.trim());
    $('#opModelo').hidden = !!st.vista;
    $('#opFundo').hidden = tipoVista() === 'estante'; // na estante, as capas já são a imagem
    $('.preview').classList.toggle('post', st.formato === 'post');
    [['modelo', st.modelo], ['formato', st.formato]].forEach(([nome, valor]) => document.querySelectorAll(`[data-${nome}]`).forEach(b => {
      const on = b.dataset[nome] === valor;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    }));
    $('#campoCitacao').hidden = !comCitacao();
    if ($('#citacao').value !== st.citacao) $('#citacao').value = st.citacao;
    $('#contadorCitacao').textContent = st.citacao.length + '/280';
    $('#dicaFotos').textContent = !n ? 'Escolha de 1 a 4 fotos.' : n === 1 ? 'Arraste a foto na imagem para ajustar.'
      : 'Arraste as miniaturas para trocar as fotos de lugar. Na imagem, arraste para ajustar.';
    const lista = $('#fotosLista');
    lista.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const f = fundoAtual().fotos[i], d = document.createElement('div'), b = document.createElement('button');
      d.className = 'foto' + (f ? ' cheia' : ''); b.type = 'button';
      b.setAttribute('aria-label', f ? 'Trocar foto ' + (i + 1) : 'Adicionar foto');
      if (f) b.style.backgroundImage = `url(${f.mini})`; else b.textContent = '+';
      b.onclick = () => { if (!ordenou) pedirFoto(i); };
      if (f && n > 1) ordenavel(d, b, i);
      d.append(b);
      if (f) {
        const x = document.createElement('button'); x.type = 'button'; x.className = 'tirar'; x.textContent = '×';
        x.setAttribute('aria-label', 'Tirar foto ' + (i + 1));
        x.onclick = () => { fundoAtual().fotos.splice(i, 1); desenhar(); };
        d.append(x);
      }
      lista.append(d);
    }
  }
  function pintarStory() {
    if (st.vista && !vistaDados) return; // ainda carregando
    // transparência de 0 a 100 vira cartão de 100% a 70% opaco: abaixo disso o texto some
    const fundo = comFotos() ? { photos: fundoAtual().fotos, opacity: 1 - st.transp / 100 * 0.3 } : null;
    const tela = $('#canvas');
    if (st.vista) {
      const desenho = { retro: 'renderRetro', estante: 'renderEstante', lendo: 'renderLendo' }[tipoVista()];
      areas = Story[desenho](tela, { ...vistaDados, post: st.formato === 'post' }, st.tema, fundo);
    }
    else if (comCitacao()) areas = Story.renderQuote(tela, { ...dados(), quote: st.citacao.trim() || 'Sua frase aparece aqui' }, st.tema, fundo);
    else areas = Story.render(tela, dados(), st.tema, fundo) || null;
    const s = $('#sobreCartao');
    s.hidden = !areas;
    if (areas) {
      const c = areas.card, pc = (v, t) => v / t * 100 + '%';
      Object.assign(s.style, { left: pc(c.x, Story.W), top: pc(c.y, Story.H), width: pc(c.w, Story.W), height: pc(c.h, Story.H) });
    }
  }

  // arrastar move a foto dentro do quadro; um toque simples troca a foto
  let arrasto = null, moveu = false, quadro = 0;
  const pontoCanvas = e => { const r = $('#canvas').getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * Story.W, y: (e.clientY - r.top) / r.height * Story.H }; };
  const fotoEm = p => (areas ? areas.cells.findIndex(c => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) : -1);
  $('#canvas').addEventListener('pointerdown', e => {
    moveu = false; arrasto = null;
    if (!comFotos()) return;
    const p = pontoCanvas(e), i = fotoEm(p), f = fundoAtual().fotos[i];
    if (!f) return;
    arrasto = { p, f, fx: f.fx, fy: f.fy, cx: e.clientX, cy: e.clientY, ...Story.photoFit(f.img, areas.cells[i]) };
    $('#canvas').setPointerCapture(e.pointerId);
  });
  $('#canvas').addEventListener('pointermove', e => {
    if (!arrasto) return;
    if (!moveu && Math.hypot(e.clientX - arrasto.cx, e.clientY - arrasto.cy) < 8) return;
    moveu = true;
    const p = pontoCanvas(e), a = arrasto, lim = v => Math.max(0, Math.min(1, v));
    if (a.sobraX > 1) a.f.fx = lim(a.fx - (p.x - a.p.x) / a.sobraX);
    if (a.sobraY > 1) a.f.fy = lim(a.fy - (p.y - a.p.y) / a.sobraY);
    if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; if (telaAtual === 3 && comFotos()) pintarStory(); });
  });
  ['pointerup', 'pointercancel'].forEach(t => $('#canvas').addEventListener(t, () => { arrasto = null; }));
  $('#canvas').addEventListener('click', e => {
    if (!comFotos() || moveu) return;
    const i = fotoEm(pontoCanvas(e));
    if (i >= 0) pedirFoto(i);
  });

  // número errado (ex.: já tinha lido outros livros antes de usar o app)
  $('#numLeitura').addEventListener('focus', e => e.target.select());
  $('#numLeitura').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('#numLeitura').addEventListener('change', e => {
    const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
    if (n > 0) {
      st.num = n;
      if (n > lerLidos(st.ano)) salvarLidos(n, st.ano);
      if (st.id) Leituras.salvar(registro()).catch(() => {});
    }
    desenhar();
  });
  async function desenhar() {
    const vista = st.vista;
    $('#acoesRetro').hidden = !vista; $('#acoesLivro').hidden = !!vista; $('#salvo').hidden = !!vista;
    $('#opLidos').hidden = !st.num || !!vista;
    $('#numLeitura').value = st.num;
    $('#mostrarLidos').checked = st.mostrarLidos;
    try { await Promise.all(['400', '600', '700'].map(w => document.fonts.load(`${w} 40px Inter`))); } catch { }
    pintarFundo();
    if (vista) {
      const d = vistaDados || await ({ retro: dadosRetro, estante: dadosEstante, lendo: dadosLendo }[tipoVista()] || dadosLendo)(anoVista());
      if (st.vista !== vista) return;
      if (!d) { ir(1); return; } // o livro saiu do "lendo agora"
      vistaDados = d; pintarStory();
    } else if (!st.vista) pintarStory();
  }

  const temas = $('#temas');
  Object.entries(T).forEach(([k, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tema'; b.dataset.k = k;
    b.innerHTML = `<span class="sw" style="background:${t.bg}"><i style="background:${t.accent}"></i></span>${t.nome}`;
    b.onclick = () => { st.tema = k; localStorage.setItem('marginalia.tema', k); aplicarTema(); marcarTema(); desenhar(); };
    temas.appendChild(b);
  });
  function marcarTema() { temas.querySelectorAll('.tema').forEach(b => b.classList.toggle('on', b.dataset.k === st.tema)); }

  function nomeArquivo() {
    const curto = t => norm(t).slice(0, 40), fim = (st.formato === 'post' ? '-post' : '') + '.png';
    if (tipoVista() === 'lendo') return 'marginalia-lendo-' + curto(vistaDados?.title) + fim;
    if (st.vista) return 'marginalia-' + st.vista.replace('retro', 'retrospectiva') + fim;
    return 'marginalia-' + (comCitacao() ? 'citacao-' : '') + (curto(st.livro.titulo) || 'story') + fim;
  }
  $('#btnCompartilhar').addEventListener('click', async () => {
    const btn = $('#btnCompartilhar');
    btn.disabled = true;
    try {
      await desenhar();
      const blob = await new Promise(ok => $('#canvas').toBlob(ok, 'image/png'));
      const file = new File([blob], nomeArquivo(), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: tipoVista() === 'lendo' ? 'Lendo agora' : st.vista ? 'Meu ' + anoVista() + ' em livros' : st.livro.titulo }); }
        catch (e) { if (e.name !== 'AbortError') baixar(blob); }
      } else baixar(blob);
    } catch (e) {
      alertaErro();
    } finally { btn.disabled = false; }
  });
  function baixar(blob, nome = nomeArquivo()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function alertaErro() {
    const p = $('#dicaIos'); p.hidden = false;
    p.textContent = 'Não foi possível exportar esta capa. Troque a capa por uma foto em “Editar”.';
  }
  $('#btnNovo').addEventListener('click', () => {
    st.livro = { titulo: '', autor: '', capaUrl: '', capaImg: null }; novaAvaliacao();
    $('#q').value = ''; $('#resultados').innerHTML = ''; $('#status').textContent = '';
    ir(1);
  });

  /* ---------- instalar (PWA) ---------- */
  let pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; $('#btnInstalar').hidden = false; });
  $('#btnInstalar').addEventListener('click', async () => {
    if (!pedidoInstalar) return;
    pedidoInstalar.prompt(); await pedidoInstalar.userChoice; pedidoInstalar = null; $('#btnInstalar').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('#btnInstalar').hidden = true; });
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !instalado) $('#dicaIos').hidden = false;
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

  /* ---------- início ---------- */
  aplicarTema(); marcarTema(); pintarLidos();
  history.replaceState({ tela: 1 }, '');
  ir(1);
})();
