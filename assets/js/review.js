/* Quan's Automotive - review request tools (customer /review/ page + staff /review-kit/ page). No dependencies. */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var CFG = window.QA_REVIEW || {};
  var GOOGLE = CFG.googleUrl || 'https://maps.google.com/';
  var SHOP = "Quan's Automotive";

  /* =====================================================================
     Minimal QR code encoder (byte mode, error correction M, versions 1-9).
     Based on the ISO/IEC 18004 algorithm as described by Project Nayuki.
     ===================================================================== */
  var QR = (function () {
    var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22];        // ECC codewords per block (M)
    var BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5];               // number of blocks (M)
    var TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292]; // total codewords
    var ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];

    function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
    function divisor(deg) {
      var r = []; for (var i = 0; i < deg - 1; i++) r.push(0); r.push(1);
      var root = 1;
      for (i = 0; i < deg; i++) {
        for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
        root = mul(root, 2);
      }
      return r;
    }
    function remainder(data, div) {
      var r = div.map(function () { return 0; });
      data.forEach(function (b) {
        var f = b ^ r.shift(); r.push(0);
        div.forEach(function (c, i) { r[i] ^= mul(c, f); });
      });
      return r;
    }
    function utf8(s) { var out = [], e = unescape(encodeURIComponent(s)); for (var i = 0; i < e.length; i++) out.push(e.charCodeAt(i)); return out; }

    function encode(text) {
      var bytes = utf8(text), ver = 0;
      for (var v = 1; v <= 9; v++) { if (12 + bytes.length * 8 <= (TOTAL[v] - ECC[v] * BLOCKS[v]) * 8) { ver = v; break; } }
      if (!ver) throw new Error('Text too long for QR');
      var cap = (TOTAL[ver] - ECC[ver] * BLOCKS[ver]) * 8;
      var bits = [];
      function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
      put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
      put(0, Math.min(4, cap - bits.length));
      put(0, (8 - bits.length % 8) % 8);
      for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
      var data = [];
      for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }

      // split into blocks + add ECC, then interleave
      var nb = BLOCKS[ver], ecl = ECC[ver], raw = TOTAL[ver];
      var nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(ecl), blocks = [], pos = 0;
      for (i = 0; i < nb; i++) {
        var dat = data.slice(pos, pos + shortLen - ecl + (i < nShort ? 0 : 1)); pos += dat.length;
        var ec = remainder(dat, div);
        if (i < nShort) dat.push(0);
        blocks.push(dat.concat(ec));
      }
      var cw = [];
      for (i = 0; i < blocks[0].length; i++) for (var j = 0; j < nb; j++) if (i !== shortLen - ecl || j >= nShort) cw.push(blocks[j][i]);

      var size = ver * 4 + 17, m = [], fn = [];
      for (i = 0; i < size; i++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
      function setF(x, y, d) { m[y][x] = d; fn[y][x] = true; }
      // timing
      for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
      // finders
      [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
        for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
          var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) setF(xx, yy, d !== 2 && d !== 4);
        }
      });
      // alignment
      var al = ALIGN[ver], last = al.length - 1;
      for (i = 0; i < al.length; i++) for (j = 0; j < al.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
        for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) setF(al[i] + ax, al[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
      }
      function drawFormat(mask) {
        var d = (0 << 3) | mask, r = d; // ECC level M = 0b00
        for (var q = 0; q < 10; q++) r = (r << 1) ^ ((r >>> 9) * 0x537);
        var b = ((d << 10) | r) ^ 0x5412, bit = function (n) { return ((b >>> n) & 1) !== 0; };
        for (var t = 0; t <= 5; t++) setF(8, t, bit(t));
        setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8));
        for (t = 9; t < 15; t++) setF(14 - t, 8, bit(t));
        for (t = 0; t < 8; t++) setF(size - 1 - t, 8, bit(t));
        for (t = 8; t < 15; t++) setF(8, size - 15 + t, bit(t));
        setF(8, size - 8, true);
      }
      drawFormat(0);
      if (ver >= 7) {
        var vr = ver; for (i = 0; i < 12; i++) vr = (vr << 1) ^ ((vr >>> 11) * 0x1F25);
        var vb = (ver << 12) | vr;
        for (i = 0; i < 18; i++) { var bt = ((vb >>> i) & 1) !== 0, a = size - 11 + i % 3, c2 = Math.floor(i / 3); setF(a, c2, bt); setF(c2, a, bt); }
      }
      // data
      var bi = 0;
      for (var right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
          var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
          if (!fn[y][x] && bi < cw.length * 8) { m[y][x] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; }
        }
      }
      // masks
      var MASKS = [
        function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; },
        function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; },
        function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
        function (x, y) { return x * y % 2 + x * y % 3 === 0; },
        function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
        function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }];
      function applyMask(k) { for (var yy = 0; yy < size; yy++) for (var xx = 0; xx < size; xx++) if (!fn[yy][xx] && MASKS[k](xx, yy)) m[yy][xx] = !m[yy][xx]; }
      function penalty() {
        var p = 0, dark = 0, yy, xx, run, prev;
        for (yy = 0; yy < size; yy++) { run = 0; prev = null; for (xx = 0; xx < size; xx++) { if (m[yy][xx] === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { prev = m[yy][xx]; run = 1; } if (m[yy][xx]) dark++; } }
        for (xx = 0; xx < size; xx++) { run = 0; prev = null; for (yy = 0; yy < size; yy++) { if (m[yy][xx] === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { prev = m[yy][xx]; run = 1; } } }
        for (yy = 0; yy < size - 1; yy++) for (xx = 0; xx < size - 1; xx++) { var c = m[yy][xx]; if (c === m[yy][xx + 1] && c === m[yy + 1][xx] && c === m[yy + 1][xx + 1]) p += 3; }
        p += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
        return p;
      }
      var best = 0, bestP = Infinity;
      for (k = 0; k < 8; k++) { applyMask(k); drawFormat(k); var pp = penalty(); if (pp < bestP) { bestP = pp; best = k; } applyMask(k); }
      applyMask(best); drawFormat(best);
      return m;
    }
    function svg(text, opts) {
      opts = opts || {};
      var m = encode(text), n = m.length, q = 4, d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + q) + ' ' + (y + q) + 'h1v1h-1z';
      var s = n + q * 2;
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + s + ' ' + s + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + s + '" height="' + s + '" fill="#fff"/><path fill="' + (opts.color || '#16181C') + '" d="' + d + '"/></svg>';
    }
    function png(text, px, cb) {
      var img = new Image(), url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(text));
      img.onload = function () { var c = document.createElement('canvas'); c.width = c.height = px; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, px, px); cb(c.toDataURL('image/png')); };
      img.src = url;
    }
    return { encode: encode, svg: svg, png: png };
  })();
  window.QA_QR = QR;

  function copy(text, btn) {
    function done() { if (!btn) return; var t = btn.textContent; btn.textContent = 'Copied!'; btn.classList.add('is-done'); setTimeout(function () { btn.textContent = t; btn.classList.remove('is-done'); }, 1600); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, fallback); } else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done(); }
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var params = new URLSearchParams(location.search);
  var staff = (params.get('by') || '').replace(/[^\w .'-]/g, '').slice(0, 30);

  /* =====================================================================
     Customer page: /review/
     ===================================================================== */
  var rv = $('[data-rv]');
  if (rv) {
    var rating = 0;
    var steps = $$('[data-step]', rv), back = $('[data-rv-back]', rv);
    if (staff) {
      var g = $('[data-rv-greet]', rv);
      if (g) g.textContent = staff + ' and the team would love to hear how your visit went. It takes 30 seconds.';
      $$('input[name="staff"]', rv).forEach(function (i) { i.value = staff; });
    }
    $$('[data-rv-google]', rv).forEach(function (a) { a.href = GOOGLE; a.target = '_blank'; a.rel = 'noopener'; });

    function show(name) {
      steps.forEach(function (s) { var on = s.getAttribute('data-step') === name; s.hidden = !on; });
      back.hidden = name === 'rate' || name === 'sent';
      rv.setAttribute('data-state', name);
      var h = $('[data-step="' + name + '"] h1, [data-step="' + name + '"] h2', rv);
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      rv.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    var starBtns = $$('[data-star]', rv);
    function paint(n) { starBtns.forEach(function (b) { b.classList.toggle('is-on', +b.getAttribute('data-star') <= n); }); }
    starBtns.forEach(function (b) {
      b.addEventListener('mouseenter', function () { paint(+b.getAttribute('data-star')); });
      b.addEventListener('mouseleave', function () { paint(rating); });
      b.addEventListener('click', function () {
        rating = +b.getAttribute('data-star');
        starBtns.forEach(function (s) { s.setAttribute('aria-checked', String(s === b)); });
        paint(rating);
        $$('input[name="rating"]', rv).forEach(function (i) { i.value = rating; });
        setTimeout(function () { show(rating >= 4 ? 'happy' : 'sad'); if (rating >= 4) buildDraft(); }, 250);
      });
    });
    back.addEventListener('click', function () { show('rate'); });

    // Draft helper: customer picks what applies, we suggest a starting sentence they can edit.
    var draft = $('[data-rv-draft]', rv), edited = false;
    if (draft) draft.addEventListener('input', function () { edited = true; });
    var LIKED = {
      price: ['The price was fair and they were upfront about the cost.', 'Pricing was very fair for the work done.'],
      fast: ['They got it done quickly.', 'Fast turnaround, which I really appreciated.'],
      explain: ['They took the time to explain what was wrong and what my options were.', 'Everything was explained clearly before any work started.'],
      friendly: ['The staff were friendly and easy to deal with.', 'Really friendly team.'],
      honest: ['They were honest about what needed doing and what could wait.', 'Honest advice, no pressure.'],
      hours: ['Their late hours made it easy to fit in around work.', 'Being open in the evening was a big help.'],
      shuttle: ['The shuttle service was a big help.', 'They even helped with a ride while I waited.'],
      quality: ['The vehicle is running great now.', 'Quality work, done right the first time.']
    };
    function chosen(group) { return $$('[data-group="' + group + '"] .chip[aria-pressed="true"]', rv).map(function (c) { return c.getAttribute('data-v'); }); }
    function buildDraft() {
      if (!draft || edited) return;
      var svc = chosen('svc'), liked = chosen('liked'), out = [];
      out.push(rating === 5 ? pick(['Great experience at ' + SHOP + '.', 'Really happy with ' + SHOP + '.', 'Highly recommend ' + SHOP + ' in Prince Albert.']) : pick(['Good experience at ' + SHOP + '.', 'Solid service at ' + SHOP + '.']));
      if (svc.length) out.push('I came in for ' + svc.join(' and ').toLowerCase() + '.');
      liked.forEach(function (k) { if (LIKED[k]) out.push(pick(LIKED[k])); });
      if (staff) out.push('Thanks to ' + staff + ' for looking after me.');
      out.push(pick(['Would recommend.', "I'll be back.", 'Will definitely use them again.']));
      draft.value = out.join(' ');
    }
    $$('.rv__chips .chip', rv).forEach(function (c) {
      c.addEventListener('click', function () {
        var group = c.parentElement, multi = group.hasAttribute('data-multi');
        if (!multi) $$('.chip', group).forEach(function (o) { if (o !== c) o.setAttribute('aria-pressed', 'false'); });
        c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        edited = false; buildDraft();
      });
    });
    var copyBtn = $('[data-rv-copy]', rv);
    if (copyBtn) copyBtn.addEventListener('click', function () { copy(draft.value, copyBtn); });
    var post = $('[data-rv-post]', rv);
    if (post) post.addEventListener('click', function () { if (draft && draft.value.trim()) copy(draft.value); });

    // Private feedback form (1-3 stars)
    var form = $('[data-rv-form]', rv);
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var btn = $('button[type=submit]', form), msg = $('[data-form-msg]', form);
      btn.disabled = true; msg.className = 'form__msg'; msg.textContent = 'Sending…';
      var fd = new FormData(form), endpoint = window.QA_FORM;
      var req = endpoint
        ? fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        : fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fd).toString() });
      req.then(function (r) { if (!r.ok) throw new Error(r.status); show('sent'); })
        .catch(function () {
          btn.disabled = false; msg.className = 'form__msg is-err';
          msg.innerHTML = 'Sorry, that didn’t send. Please call us at <a href="tel:+13069221626">(306) 922-1626</a> and ask for the manager.';
        });
    });
  }

  /* =====================================================================
     Staff page: /review-kit/
     ===================================================================== */
  var kit = $('[data-kit]');
  if (kit) {
    var base = location.origin + '/quansauto-preview/review/';
    var staffIn = $('[data-kit-staff]'), custIn = $('[data-kit-cust]'), phoneIn = $('[data-kit-phone]'), linkIn = $('[data-kit-link]');
    try { staffIn.value = localStorage.getItem('qa_staff') || ''; } catch (e) {}
    function link() { var s = staffIn.value.trim(); return base + (s ? '?by=' + encodeURIComponent(s) : ''); }
    function fill(t) {
      var c = custIn.value.trim(), s = staffIn.value.trim();
      return t.replace(/\{hi\}/g, c ? 'Hi ' + c : 'Hi there').replace(/\{name\}/g, c || 'there').replace(/\{staff\}/g, s || 'the team').replace(/\{link\}/g, link());
    }
    function render() {
      var l = link();
      linkIn.value = l;
      $$('[data-kit-qr]').forEach(function (b) { b.innerHTML = QR.svg(l); });
      $$('[data-kit-url]').forEach(function (b) { b.textContent = l.replace(/^https?:\/\//, ''); });
      $$('[data-tpl]').forEach(function (card) {
        var ta = $('textarea', card); if (!ta.dataset.dirty) ta.value = fill(card.getAttribute('data-tpl'));
      });
      try { localStorage.setItem('qa_staff', staffIn.value.trim()); } catch (e) {}
    }
    [staffIn, custIn, phoneIn].forEach(function (i) { i.addEventListener('input', render); });
    $$('[data-tpl] textarea').forEach(function (ta) { ta.addEventListener('input', function () { ta.dataset.dirty = '1'; }); });
    $$('[data-tpl-reset]').forEach(function (b) { b.addEventListener('click', function () { var ta = $('textarea', b.closest('[data-tpl]')); delete ta.dataset.dirty; render(); }); });
    $('[data-kit-copy]').addEventListener('click', function (e) { copy(linkIn.value, e.currentTarget); });

    $$('[data-send]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = b.closest('[data-tpl]'), text = $('textarea', card).value, how = b.getAttribute('data-send');
        var phone = (phoneIn.value || '').replace(/[^\d+]/g, '');
        if (how === 'copy') return copy(text, b);
        if (how === 'sms') location.href = 'sms:' + phone + (/iPhone|iPad|Mac/i.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(text);
        if (how === 'wa') window.open('https://wa.me/' + phone.replace(/^\+/, '').replace(/^(\d{10})$/, '1$1') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
        if (how === 'email') location.href = 'mailto:?subject=' + encodeURIComponent(card.getAttribute('data-subject') || 'How did we do?') + '&body=' + encodeURIComponent(text);
        if (how === 'share' && navigator.share) navigator.share({ title: SHOP, text: text }).catch(function () {});
      });
    });
    if (!navigator.share) $$('[data-send="share"]').forEach(function (b) { b.hidden = true; });

    $('[data-kit-dl]').addEventListener('click', function () {
      QR.png(link(), 1200, function (data) { var a = document.createElement('a'); a.href = data; a.download = 'quans-automotive-review-qr.png'; document.body.appendChild(a); a.click(); a.remove(); });
    });
    $('[data-kit-print]').addEventListener('click', function () { window.print(); });
    $$('[data-copy-text]').forEach(function (b) { b.addEventListener('click', function () { copy(b.getAttribute('data-copy-text'), b); }); });
    render();
  }
})();
