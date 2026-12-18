/* Buku Pop-Up Digital — Kesenian Tradisional Aceh
 * Halaman 1..8. Video N = transisi dari halaman N ke halaman N+1 (N = 1..7).
 * Tidak ada video penutup: halaman 8 adalah halaman terakhir.
 */
(function () {
  'use strict';

  var TOTAL = 8;
  var TITLES = [
    'Kesenian Tradisional Aceh',
    'Tari Saman',
    'Tari Ratoh Jaroe dan Seudati',
    'Alat Musik Aceh',
    'Didong dari Tanah Gayo',
    'Rapai Geleng',
    'Tari Ranup Lampuan',
    'Kuis Mini: Yuk, Uji Pengetahuanmu!'
  ];
  var IMG = function (n) { return 'images/gambar' + n + '.jpg'; };
  var VID = function (n) { return 'video/video' + n + '.mp4'; };
  var AUD = function (n) { return 'audio/audio' + n + '.mp3'; };

  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;
  var stage = $('stage'), vid = $('vid');
  var imgs = [$('imgA'), $('imgB')];
  var btnPrev = $('btnPrev'), btnNext = $('btnNext'), btnSkip = $('btnSkip');
  var btnSound = $('btnSound'), btnFull = $('btnFull'), btnNarr = $('btnNarr');
  var loadingEl = $('loading');

  var state = { page: 1, busy: false, muted: false, from: 0 };
  var top = 0;                 // indeks <img> yang sedang tampil
  var narr = new Audio();      // satu elemen audio dipakai ulang
  narr.preload = 'auto';
  var narrTimer = null, loadTimer = null, safetyTimer = null, swapTimer = null;

  /* ---------- Muat awal semua gambar ---------- */
  var cache = [];
  for (var i = 1; i <= TOTAL; i++) { var im = new Image(); im.src = IMG(i); cache.push(im); }

  /* ---------- Gambar diam (dengan transisi pudar opsional) ---------- */
  function showStill(n, fade) {
    var inc = imgs[1 - top], out = imgs[top];
    clearTimeout(swapTimer);
    inc.style.transition = fade ? 'opacity .5s ease' : 'none';
    inc.src = IMG(n);
    inc.style.zIndex = 2; out.style.zIndex = 1;
    void inc.offsetWidth;
    inc.style.opacity = 1;
    top = 1 - top;
    swapTimer = setTimeout(function () { out.style.opacity = 0; }, fade ? 540 : 30);
  }

  /* ---------- Audio narasi ---------- */
  function stopNarration() {
    clearTimeout(narrTimer);
    try { narr.pause(); } catch (e) {}
  }
  function playNarration(n, delay) {
    stopNarration();
    narrTimer = setTimeout(function () {
      if (state.busy || state.page !== n) return;
      narr.src = AUD(n);
      narr.muted = state.muted;
      narr.currentTime = 0;
      var p = narr.play();
      if (p && p.catch) p.catch(function () {});
    }, delay || 0);
  }
  // Buka kunci audio pada sentuhan pertama (aturan autoplay peramban / iOS)
  var unlocked = false;
  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    try {
      var rate = 8000, len = 400, buf = new ArrayBuffer(44 + len), v = new DataView(buf);
      var w = function (o, s) { for (var k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + len, true); w(8, 'WAVEfmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true);
      v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, len, true);
      for (var k = 0; k < len; k++) v.setUint8(44 + k, 128);
      narr.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
      var p = narr.play();
      if (p && p.then) p.then(function () { narr.pause(); }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- Tampilan (HUD, tombol) ---------- */
  function updateHUD() {
    var p = state.page;
    $('pageNum').textContent = p + '/' + TOTAL;
    $('pageTitle').textContent = TITLES[p - 1];
    body.classList.toggle('at-cover', p === 1);
    body.classList.toggle('is-busy', state.busy);
    btnPrev.disabled = state.busy || p === 1;
    btnNext.disabled = state.busy;
    var last = p === TOTAL;
    btnNext.classList.toggle('is-restart', last);
    $('nextIco').textContent = last ? '↻' : '▶';
    $('nextLbl').textContent = last ? 'Ulangi' : '';
    btnNext.setAttribute('aria-label',
      last ? 'Ulangi buku dari sampul depan' : (p === 1 ? 'Buka buku' : 'Halaman berikutnya'));
    stage.setAttribute('aria-label', 'Halaman ' + p + ' dari ' + TOTAL + ': ' + TITLES[p - 1]);
  }

  /* Siapkan video transisi berikutnya di elemen <video> (tersembunyi) */
  function armNext(p) {
    if (p >= TOTAL) return;
    var want = VID(p);
    if (vid.getAttribute('data-src') !== want) {
      vid.setAttribute('data-src', want);
      vid.src = want;
      vid.preload = 'auto';
      try { vid.load(); } catch (e) {}
    }
  }

  /* ---------- Transisi maju (video) ---------- */
  function goNext() {
    if (state.busy) return;
    if (state.page >= TOTAL) { restart(); return; }
    unlockAudio();
    var from = state.page;
    state.busy = true; state.from = from;
    stopNarration();
    updateHUD();
    armNext(from);
    vid.muted = state.muted;
    try { vid.currentTime = 0; } catch (e) {}

    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () { loadingEl.classList.add('show'); }, 450);
    clearTimeout(safetyTimer);
    safetyTimer = setTimeout(function () { if (state.busy && !body.classList.contains('video-on')) finish(from + 1, false); }, 12000);

    var started = false;
    var onPlaying = function () {
      if (started) return; started = true;
      clearTimeout(loadTimer); loadingEl.classList.remove('show');
      vid.classList.add('on');
      body.classList.add('video-on');
    };
    vid.onplaying = onPlaying;
    vid.onended = function () { finish(from + 1, false); };
    vid.onerror = function () { finish(from + 1, false); };

    var pr = vid.play();
    if (pr && pr.catch) {
      pr.catch(function (err) {
        // Bila peramban menolak video bersuara, coba lagi tanpa suara
        if (err && err.name === 'NotAllowedError' && !vid.muted) {
          vid.muted = true;
          var p2 = vid.play(); if (p2 && p2.catch) p2.catch(function () { finish(from + 1, false); });
        } else if (err && err.name !== 'AbortError') {
          finish(from + 1, false);
        }
      });
    }
  }

  function finish(n, skipped) {
    if (!state.busy) return;
    clearTimeout(loadTimer); clearTimeout(safetyTimer);
    loadingEl.classList.remove('show');
    vid.onplaying = vid.onended = vid.onerror = null;
    showStill(n, false);                 // gambar diam di bawah video
    try { vid.pause(); } catch (e) {}
    vid.classList.remove('on');          // video memudar, gambar diam terlihat
    body.classList.remove('video-on');
    state.page = n; state.busy = false;
    vid.removeAttribute('data-src');
    updateHUD();
    playNarration(n, 250);
    // Siapkan video berikutnya setelah video lama selesai memudar
    setTimeout(function () { if (!state.busy) armNext(state.page); }, 300);
  }

  function skip() {
    if (state.busy) finish(state.from + 1, true);
  }

  /* ---------- Kembali & ulangi ---------- */
  function goPrev() {
    if (state.busy || state.page <= 1) return;
    unlockAudio();
    stopNarration();
    state.page -= 1;
    showStill(state.page, true);
    updateHUD();
    playNarration(state.page, 650);
    armNext(state.page);
  }
  function restart() {
    if (state.busy) return;
    unlockAudio();
    stopNarration();
    state.page = 1;
    showStill(1, true);
    updateHUD();
    playNarration(1, 650);
    armNext(1);
  }

  /* ---------- Suara & layar penuh ---------- */
  function toggleMute() {
    state.muted = !state.muted;
    vid.muted = state.muted; narr.muted = state.muted;
    btnSound.setAttribute('aria-pressed', String(state.muted));
    btnSound.setAttribute('aria-label', state.muted ? 'Nyalakan suara' : 'Matikan suara');
  }
  var root = document.documentElement;
  var fsEnabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  function inFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFull() {
    if (!fsEnabled) return;
    if (inFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
    else { (root.requestFullscreen || root.webkitRequestFullscreen).call(root); }
  }
  function onFsChange() {
    body.classList.toggle('is-full', inFull());
    btnFull.setAttribute('aria-label', inFull() ? 'Keluar dari layar penuh' : 'Layar penuh');
  }
  if (!fsEnabled) btnFull.hidden = true;
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  /* ---------- Kontrol ---------- */
  btnNext.addEventListener('click', goNext);
  btnPrev.addEventListener('click', goPrev);
  btnSkip.addEventListener('click', skip);
  btnSound.addEventListener('click', toggleMute);
  btnFull.addEventListener('click', toggleFull);
  btnNarr.addEventListener('click', function () {
    if (state.busy) return;
    unlockAudio();
    playNarration(state.page, 0);
  });

  // Ketuk sampul untuk membuka buku
  var moved = false;
  stage.addEventListener('click', function () {
    if (moved) { moved = false; return; }
    if (state.page === 1 && !state.busy) goNext();
  });

  // Keyboard
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key, onBtn = e.target && e.target.closest && e.target.closest('button');
    if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); state.busy ? skip() : goNext(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); goPrev(); }
    else if ((k === ' ' || k === 'Enter') && !onBtn) { e.preventDefault(); state.busy ? skip() : goNext(); }
    else if (k === 'f' || k === 'F') { toggleFull(); }
    else if (k === 'm' || k === 'M') { toggleMute(); }
    else if (k === 'n' || k === 'N') { btnNarr.click(); }
  });

  // Usapan layar (sentuh maupun mouse)
  var sx = 0, sy = 0, tracking = false;
  document.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('button')) { tracking = false; return; }
    tracking = true; moved = false; sx = e.clientX; sy = e.clientY;
  });
  document.addEventListener('pointerup', function (e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 14) moved = true;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) { state.busy ? skip() : goNext(); } else { goPrev(); }
    }
  });
  document.addEventListener('pointercancel', function () { tracking = false; });
  document.addEventListener('dragstart', function (e) { e.preventDefault(); });

  // Hentikan narasi bila tab disembunyikan
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopNarration(); try { vid.pause(); } catch (e) {} }
    else if (state.busy && body.classList.contains('video-on')) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
  });

  /* ---------- Mulai ---------- */
  showStill(1, false);
  updateHUD();
  armNext(1);
})();
