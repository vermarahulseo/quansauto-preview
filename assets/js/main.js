/* Quan's Automotive - site script (no dependencies) */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Header: scroll state + mobile menu ---------- */
  var hdr = $('[data-hdr]'), nav = $('#site-nav'), burger = $('.burger');
  function onScroll() { if (hdr) hdr.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  function setMenu(open) {
    if (!nav || !burger) return;
    nav.style.setProperty('--nav-top', hdr.getBoundingClientRect().bottom + 'px');
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (burger) burger.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 960) setMenu(false); });
  $$('.nav__subbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = b.parentElement, open = !li.classList.contains('is-open');
      li.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open);
    });
  });

  /* Active nav link */
  var path = location.pathname;
  $$('[data-nav]').forEach(function (a) {
    var p = a.getAttribute('data-nav');
    if (path === p || (p !== '/quansauto-preview/' && path.indexOf(p) === 0)) { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); }
  });

  /* ---------- Live open / closed status (Saskatchewan time, no DST) ---------- */
  var H = window.QA_HOURS || {};
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function fmt(t) {
    var p = t.split(':'), h = +p[0], m = p[1], ap = h >= 12 ? 'PM' : 'AM', h12 = h % 12 || 12;
    return h12 + (m === '00' ? '' : ':' + m) + ' ' + ap;
  }
  function mins(t) { var p = t.split(':'); return (+p[0]) * 60 + (+p[1]); }
  function nowSK() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Regina', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var o = {}; parts.forEach(function (x) { o[x.type] = x.value; });
      return { day: o.weekday, m: (+o.hour % 24) * 60 + (+o.minute) };
    } catch (e) { var d = new Date(); return { day: DAYS[d.getDay()], m: d.getHours() * 60 + d.getMinutes() }; }
  }
  var HOLIDAY_HOURS = window.QA_HOLIDAY_HOURS || {};
  function skDate(add) {
    var d = new Date(Date.now() - 6 * 36e5 + (add || 0) * 864e5);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay(), key: d.toISOString().slice(0, 10) };
  }
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1);
  }
  /* Saskatchewan public holidays. Hours can differ, so we ask people to call instead of guessing. */
  function holiday(add) {
    var t = skDate(add), nth = Math.ceil(t.d / 7), mon = t.w === 1;
    if (t.m === 1 && t.d === 1) return 'New Year\u2019s Day';
    if (t.m === 2 && mon && nth === 3) return 'Family Day';
    if (new Date(easter(t.y) - 2 * 864e5).toISOString().slice(0, 10) === t.key) return 'Good Friday';
    if (t.m === 5 && mon && t.d >= 18 && t.d <= 24) return 'Victoria Day';
    if (t.m === 7 && t.d === 1) return 'Canada Day';
    if (t.m === 8 && mon && nth === 1) return 'Saskatchewan Day';
    if (t.m === 9 && mon && nth === 1) return 'Labour Day';
    if (t.m === 10 && mon && nth === 2) return 'Thanksgiving';
    if (t.m === 11 && t.d === 11) return 'Remembrance Day';
    if (t.m === 12 && t.d === 25) return 'Christmas Day';
    return '';
  }
  window.QA_HOLIDAY = holiday;
  function status() {
    var n = nowSK(), today = H[n.day], hol = holiday(0), own = HOLIDAY_HOURS[skDate(0).key];
    if (own !== undefined) { today = own; hol = ''; }
    if (hol) return { day: n.day, open: false, head: hol + ' \u00b7 call for hours', short: hol + ' \u00b7 call for hours', sub: 'Holiday hours can differ. Please call before you drive over.' };
    var res = { day: n.day };
    if (today && n.m >= mins(today[0]) && n.m < mins(today[1])) {
      res.open = true;
      var left = mins(today[1]) - n.m;
      res.head = left <= 60 ? 'Open now · closing soon' : 'Open now';
      res.sub = 'Open today until ' + fmt(today[1]) + '. Call ahead and we’ll get you in.';
      res.short = 'Open now · until ' + fmt(today[1]);
      return res;
    }
    res.open = false;
    var idx = DAYS.indexOf(n.day);
    if (today && n.m < mins(today[0])) {
      res.head = 'Closed · opens ' + fmt(today[0]) + ' today';
    } else {
      for (var i = 1; i <= 7; i++) {
        var d = DAYS[(idx + i) % 7];
        if (i === 1 && holiday(1) && HOLIDAY_HOURS[skDate(1).key] === undefined) { res.head = 'Closed \u00b7 call for ' + holiday(1) + ' hours'; break; }
        if (H[d]) { res.head = 'Closed · opens ' + fmt(H[d][0]) + ' ' + (i === 1 ? 'tomorrow' : d); break; }
      }
    }
    res.sub = 'Leave a booking request any time and we’ll call you when we open.';
    res.short = res.head;
    return res;
  }
  (function () {
    for (var i = 0; i <= 7; i++) {
      var h = holiday(i); if (!h || HOLIDAY_HOURS[skDate(i).key] !== undefined) continue;
      $$('main [data-hours]').forEach(function (t) { var p = document.createElement('p'); p.className = 'holiday'; p.textContent = h + ' is ' + (i === 0 ? 'today' : i === 1 ? 'tomorrow' : 'coming up') + '. Hours may differ, so please call first.'; t.insertAdjacentElement('afterend', p); });
      break;
    }
  })();
  function paintStatus() {
    var s = status();
    $$('[data-status-dot]').forEach(function (el) { el.classList.toggle('is-open', s.open); el.classList.toggle('is-closed', !s.open); });
    $$('[data-status-headline]').forEach(function (el) { el.textContent = s.head; });
    $$('[data-status-sub]').forEach(function (el) { el.textContent = s.sub; });
    $$('[data-status-text]').forEach(function (el) { el.textContent = s.short; });
    $$('[data-status]').forEach(function (el) { el.classList.toggle('is-open', s.open); });
    $$('[data-status-inline]').forEach(function (el) {
      el.innerHTML = '<span class="pulse ' + (s.open ? 'is-open' : 'is-closed') + '"></span>';
      el.appendChild(document.createTextNode(s.short));
    });
    $$('[data-hours] tr').forEach(function (tr) { tr.classList.toggle('is-today', tr.getAttribute('data-day') === s.day); });
  }
  paintStatus(); setInterval(paintStatus, 60000);

  /* ---------- Symptom checker ---------- */
  $$('[data-symptom]').forEach(function (box) {
    var data = {}; try { data = JSON.parse($('[data-sym-data]', box).textContent); } catch (e) {}
    var out = $('[data-sym-out]', box);
    $$('.chip', box).forEach(function (chip) {
      chip.addEventListener('click', function () {
        $$('.chip', box).forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
        var d = data[chip.getAttribute('data-sym')]; if (!d) return;
        out.innerHTML = '';
        var wrap = document.createElement('div'); wrap.className = 'sym__res';
        wrap.innerHTML = '<small>Most likely you need</small><h3></h3><p></p><div class="btn-row"><a class="btn btn--red btn--sm" href="/quansauto-preview/contact/#book">Book this</a><a class="btn btn--outline btn--sm"></a></div>';
        $('h3', wrap).textContent = d.t;
        $('p', wrap).textContent = d.tip;
        var more = $('.btn--outline', wrap); more.href = d.u; more.textContent = 'Learn more';
        $('.btn--red', wrap).addEventListener('click', function () { try { sessionStorage.setItem('qa_service', d.t); } catch (e) {} });
        out.appendChild(wrap);
      });
    });
  });

  /* Remember chosen service for the booking form */
  $$('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () { try { sessionStorage.setItem('qa_service', a.getAttribute('data-service')); } catch (e) {} });
  });

  /* ---------- Booking form ---------- */
  var form = $('[data-form]');
  if (form) {
    var sel = $('[data-service-select]', form), chosen = null;
    try { chosen = sessionStorage.getItem('qa_service'); } catch (e) {}
    if (sel && chosen) { $$('option', sel).forEach(function (o) { if (o.textContent === chosen) sel.value = o.value || o.textContent; }); }
    var dt = $('[data-min-today]', form);
    if (dt) { var t = new Date(); dt.min = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
    var msg = $('[data-form-msg]', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var btn = $('button[type=submit]', form); btn.disabled = true; btn.style.opacity = '.7';
      msg.className = 'form__msg'; msg.textContent = 'Sending…';
      var fd = new FormData(form), endpoint = window.QA_FORM, req;
      if (endpoint) {
        req = fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      } else {
        req = fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fd).toString() });
      }
      req.then(function (r) {
        if (!r.ok) throw new Error(r.status);
        try { sessionStorage.removeItem('qa_service'); } catch (e) {}
        location.href = '/quansauto-preview/thank-you/';
      }).catch(function () {
        msg.className = 'form__msg is-err';
        msg.innerHTML = 'Sorry, the request didn’t go through. Please call us at <a href="tel:+13069221626">(306) 922-1626</a>.';
        btn.disabled = false; btn.style.opacity = '';
      });
    });
  }

  /* ---------- Google reviews widget (saved reviews, upgraded to live when an API key is set) ---------- */
  function relTime(d) {
    var days = Math.round((Date.now() - d.getTime()) / 86400000);
    if (days < 1) return 'today';
    if (days < 7) return days === 1 ? 'yesterday' : days + ' days ago';
    if (days < 30) { var w = Math.round(days / 7); return w === 1 ? 'a week ago' : w + ' weeks ago'; }
    if (days < 365) { var m = Math.round(days / 30.4); return m <= 1 ? 'a month ago' : m + ' months ago'; }
    var y = Math.round(days / 365); return y === 1 ? 'a year ago' : y + ' years ago';
  }
  function initials(n) { return (n || '?').split(/\s+/).map(function (p) { return p.charAt(0); }).join('').slice(0, 2).toUpperCase(); }

  $$('[data-grw]').forEach(function (w) {
    var track = $('[data-grw-track]', w), prev = $('[data-grw-prev]', w), next = $('[data-grw-next]', w);

    function setupCards() {
      $$('time[data-rel]', track).forEach(function (t) { var d = new Date(t.getAttribute('datetime')); if (!isNaN(d)) t.textContent = relTime(d); });
      $$('.grw-card', track).forEach(function (c) {
        var txt = $('.grw-card__text', c), more = $('.grw-card__more', c);
        if (!txt || !more || more.dataset.ready) return;
        more.dataset.ready = '1';
        more.hidden = txt.scrollHeight <= txt.clientHeight + 2;
        more.addEventListener('click', function () {
          var open = c.classList.toggle('is-open');
          more.textContent = open ? 'Show less' : 'Read more';
        });
      });
      updateNav();
    }
    function step() { var c = $('.grw-card', track); return c ? c.getBoundingClientRect().width + 20 : 300; }
    function updateNav() {
      if (!prev) return;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    }
    prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });
    track.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);
    setupCards();

    var key = w.getAttribute('data-key');
    if (!key) return;

    function loadMaps() {
      return new Promise(function (res, rej) {
        if (window.google && google.maps && google.maps.importLibrary) return res();
        window.__qaMapsReady = res;
        var s = document.createElement('script');
        s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&loading=async&callback=__qaMapsReady';
        s.async = true; s.onerror = rej; document.head.appendChild(s);
      });
    }
    function card(r) {
      var a = r.authorAttribution || {}, el = document.createElement('article');
      el.className = 'grw-card grw-card--live';
      var head = document.createElement('header'); head.className = 'grw-card__head';
      var av;
      if (a.photoURI) { av = document.createElement('img'); av.src = a.photoURI; av.alt = ''; av.loading = 'lazy'; av.referrerPolicy = 'no-referrer'; av.className = 'grw-card__av'; }
      else { av = document.createElement('span'); av.className = 'grw-card__av'; av.textContent = initials(a.displayName); }
      var who = document.createElement('span'); who.className = 'grw-card__who';
      var name = document.createElement(a.uri ? 'a' : 'strong');
      if (a.uri) { name.href = a.uri; name.target = '_blank'; name.rel = 'noopener'; }
      name.textContent = a.displayName || 'Google user';
      var when = document.createElement('time');
      when.textContent = r.relativePublishTimeDescription || (r.publishTime ? relTime(new Date(r.publishTime)) : '');
      who.appendChild(name); who.appendChild(when);
      head.appendChild(av); head.appendChild(who);
      head.insertAdjacentHTML('beforeend', $('.g-logo', w).outerHTML);
      var stars = document.createElement('div'); stars.className = 'grw-card__stars';
      stars.textContent = '★★★★★'.slice(0, Math.round(r.rating || 5));
      stars.setAttribute('aria-label', (r.rating || 5) + ' out of 5 stars');
      var p = document.createElement('p'); p.className = 'grw-card__text';
      p.textContent = typeof r.text === 'string' ? r.text : (r.text && r.text.text) || '';
      var more = document.createElement('button'); more.type = 'button'; more.className = 'grw-card__more'; more.hidden = true; more.textContent = 'Read more';
      el.appendChild(head); el.appendChild(stars); el.appendChild(p); el.appendChild(more);
      return el;
    }
    loadMaps().then(function () { return google.maps.importLibrary('places'); }).then(function (lib) {
      var Place = lib.Place, pid = w.getAttribute('data-place-id');
      if (pid) return new Place({ id: pid });
      return Place.searchByText({ textQuery: w.getAttribute('data-query'), fields: ['id'], maxResultCount: 1 }).then(function (r) { return r.places && r.places[0]; });
    }).then(function (place) {
      if (!place) throw new Error('place not found');
      return place.fetchFields({ fields: ['rating', 'userRatingCount', 'reviews', 'googleMapsURI'] }).then(function () { return place; });
    }).then(function (place) {
      if (place.rating) {
        $('[data-grw-rating]', w).textContent = place.rating.toFixed(1);
        var fg = $('.starbar__fg', w); if (fg) fg.style.width = (place.rating / 5 * 100) + '%';
      }
      if (place.userRatingCount) $('[data-grw-count]', w).textContent = 'Based on ' + place.userRatingCount + ' reviews';
      $('[data-grw-write]', w).href = 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(place.id);
      if (place.googleMapsURI) $('[data-grw-all]', w).href = place.googleMapsURI;
      var live = place.reviews || [];
      if (live.length) {
        var names = live.map(function (r) { return ((r.authorAttribution || {}).displayName || '').toLowerCase(); });
        var frag = document.createDocumentFragment();
        live.forEach(function (r) { frag.appendChild(card(r)); });
        $$('.grw-card', track).forEach(function (c) {
          var n = ($('strong', c) || {}).textContent || '';
          if (names.indexOf(n.toLowerCase()) === -1) frag.appendChild(c); else c.remove();
        });
        track.innerHTML = ''; track.appendChild(frag);
      }
      $('[data-grw-status]', w).textContent = 'Live from Google · updated just now';
      w.classList.add('is-live');
      setupCards();
    }).catch(function () { /* keep saved reviews */ });
  });

  /* ---------- Reveal on scroll ---------- */
  var els = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var el = en.target, sib = Array.prototype.indexOf.call(el.parentElement.children, el);
          el.style.transitionDelay = Math.min(sib, 6) * 60 + 'ms';
          el.classList.add('is-in'); io.unobserve(el);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add('is-in'); }); }
})();

/* ---------- Quick booking bar, winter check and form prefill ---------- */
(function () {
  'use strict';
  var set = function (k, v) { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) {} };
  var get = function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } };

  var qb = document.querySelector('[data-quick]');
  if (qb) qb.addEventListener('submit', function (e) {
    e.preventDefault();
    set('qa_service', qb.elements.service.value);
    set('qa_vehicle', qb.elements.vehicle.value.trim());
    set('qa_time', qb.elements.time.value);
    location.href = '/quansauto-preview/contact/#book';
  });

  var wc = document.querySelector('[data-winter]');
  if (wc) {
    var boxes = [].slice.call(wc.querySelectorAll('input')), head = wc.querySelector('[data-winter-head]'), sub = wc.querySelector('[data-winter-sub]');
    var missing = function () { return boxes.filter(function (b) { return !b.checked; }).map(function (b) { return b.value; }); };
    var paint = function () {
      var m = missing(), done = boxes.length - m.length;
      head.textContent = done + ' of ' + boxes.length + ' ready';
      sub.textContent = !done ? 'Tick everything that is already done.' : m.length ? 'Still to check: ' + m.join(', ') + '.' : 'You look set for winter. Keep an emergency kit in the vehicle.';
    };
    boxes.forEach(function (b) { b.addEventListener('change', paint); }); paint();
    wc.querySelector('[data-winter-book]').addEventListener('click', function () {
      var m = missing(); set('qa_message', m.length ? 'Winter check, please look at: ' + m.join(', ') + '.' : 'Winter check, please.');
    });
  }

  var form = document.querySelector('[data-form]');
  if (form) ['vehicle', 'time', 'message'].forEach(function (n) {
    var v = get('qa_' + n), el = form.elements[n];
    if (v && el && (n === 'time' || !el.value)) el.value = v;
    set('qa_' + n, '');
  });
})();

/* ---------- Problem finder, dashboard lights and maintenance planner ---------- */
(function () {
  'use strict';
  var all = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };

  all('[data-finder]').forEach(function (box) {
    var btns = all('[data-sym]', box);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (o) { o.setAttribute('aria-pressed', String(o.getAttribute('data-sym') === b.getAttribute('data-sym'))); });
      });
    });
    var first = box.querySelector('.hot[data-sym="brakes"]'); if (first) first.click();
  });

  all('[data-lights]').forEach(function (box) {
    var f = all('[data-f]', box);
    f.forEach(function (b) {
      b.addEventListener('click', function () {
        f.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        var k = b.getAttribute('data-f');
        all('[data-l]', box).forEach(function (li) { li.hidden = k !== 'all' && li.getAttribute('data-l') !== k; });
      });
    });
  });

  all('[data-planner]').forEach(function (box) {
    var form = box.querySelector('form'), out = box.querySelector('[data-planner-out]'), plan = JSON.parse(box.querySelector('[data-plan]').textContent);
    var n = function (v) { return v.toLocaleString('en-CA'); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var km = Math.round(+form.elements.km.value), col = +form.elements.use.value;
      var rows = plan.map(function (p) {
        var every = p[col], past = km % every, left = every - past;
        if (km >= every && past <= every * 0.08) return { o: 0, name: p[0], c: 'now', t: 'Due about now' };
        if (left <= every * 0.15) return { o: 1, name: p[0], c: 'soon', t: 'In about ' + n(left) + ' km' };
        return { o: 2, name: p[0], c: 'ok', t: 'Next near ' + n(km + left) + ' km' };
      }).sort(function (a, b) { return a.o - b.o; });
      var due = rows.filter(function (r) { return r.o < 2; }).map(function (r) { return r.name.toLowerCase(); });
      out.innerHTML = '';
      var h = document.createElement('h2'); h.textContent = due.length ? due.length + (due.length === 1 ? ' item' : ' items') + ' to look at around ' + n(km) + ' km' : 'Nothing major due around ' + n(km) + ' km'; out.appendChild(h);
      var ul = document.createElement('ul'); ul.className = 'mp__list';
      rows.forEach(function (r) { var li = document.createElement('li'); li.className = 'is-' + r.c; var a = document.createElement('span'); a.textContent = r.name; var b = document.createElement('strong'); b.textContent = r.t; li.appendChild(a); li.appendChild(b); ul.appendChild(li); });
      out.appendChild(ul);
      var p = document.createElement('p'); p.className = 'note note--l'; p.textContent = 'This assumes earlier services were done on time. If you are not sure, we can check.'; out.appendChild(p);
      var go = document.createElement('a'); go.className = 'btn btn--red'; go.href = '/quansauto-preview/contact/#book'; go.textContent = 'Book this service';
      go.addEventListener('click', function () { try { sessionStorage.setItem('qa_service', 'Oil Changes & Maintenance'); sessionStorage.setItem('qa_message', 'Maintenance at ' + n(km) + ' km' + (due.length ? ': ' + due.join(', ') + '.' : '.')); } catch (x) {} });
      out.appendChild(go);
    });
  });
})();

/* ---------- Links such as /quansauto-preview/contact/#book land on their section straight away ---------- */
(function () {
  'use strict';
  function go() {
    var el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el || window.scrollY > 40) return;
    var root = document.documentElement; root.style.scrollBehavior = 'auto'; el.scrollIntoView(); root.style.scrollBehavior = '';
  }
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
})();

/* ---------- FAQ search, phone check and "can you drive it" advice ---------- */
(function () {
  'use strict';
  var all = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };

  all('[data-faqs]').forEach(function (box) {
    var q = box.querySelector('input'), n = box.querySelector('[data-faq-n]'), none = box.querySelector('[data-faq-none]');
    var secs = all('.faqs__sec', box), items = all('.faq__item', box);
    q.addEventListener('input', function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; }), hits = 0;
      items.forEach(function (d) {
        var text = d.textContent.toLowerCase(), ok = words.every(function (w) { return text.indexOf(w) > -1; });
        d.hidden = !ok; if (ok) hits++; else d.open = false;
      });
      secs.forEach(function (s) { s.hidden = !all('.faq__item', s).some(function (d) { return !d.hidden; }); });
      if (words.length && hits && hits <= 2) items.forEach(function (d) { if (!d.hidden) d.open = true; });
      n.textContent = words.length ? (hits === 1 ? '1 answer' : hits + ' answers') : '';
      none.hidden = hits > 0;
    });
    all('.faqs__nav a', box).forEach(function (a) { a.addEventListener('click', function () { if (q.value) { q.value = ''; q.dispatchEvent(new Event('input')); } }); });
  });

  all('form[name="booking"], form[name="feedback"]').forEach(function (f) {
    var p = f.elements.phone;
    function check() { var d = p.value.replace(/\D/g, ''); p.setCustomValidity(p.value && d.length < 10 ? 'Please enter a 10-digit phone number, such as 306 555 0100.' : ''); }
    if (p) { p.addEventListener('input', check); p.addEventListener('change', check); }
  });

  all('[data-drive]').forEach(function (s) {
    var tip = document.querySelector('[data-drive-tip]');
    s.addEventListener('change', function () { tip.hidden = s.selectedIndex < 1 || s.value === 'Yes'; });
  });
})();

/* ---------- Services browser, x-ray truck, planner link and gentle reveals ---------- */
(function () {
  'use strict';
  var all = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var seen = function (el, margin, fn) {
    if (!('IntersectionObserver' in window)) return fn(el);
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); fn(el); } }, { rootMargin: margin });
    io.observe(el);
  };

  all('[data-svx]').forEach(function (box) {
    var links = all('.svx__list a', box), pics = all('.svx__pic>img', box), caps = all('.svx__cap p', box);
    var wide = window.matchMedia('(min-width:961px)');
    function load(i) { var p = pics[i], u = p.getAttribute('data-src'); if (u) { p.src = u; p.removeAttribute('data-src'); } }
    function pick(i) {
      if (!wide.matches) return;
      load(i);
      [links, pics, caps].forEach(function (set) { set.forEach(function (el, n) { el.classList.toggle('is-on', n === i); }); });
    }
    links.forEach(function (a, i) {
      a.addEventListener('mouseenter', function () { pick(i); });
      a.addEventListener('focus', function () { pick(i); });
    });
    seen(box, '200px', function () { if (wide.matches) pics.forEach(function (p, i) { load(i); }); });
  });

  all('[data-finder]').forEach(function (box) {
    var stage = box.querySelector('.stage'), on = box.querySelector('[data-sym][aria-pressed="true"]');
    if (on) stage.setAttribute('data-on', on.getAttribute('data-sym'));
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-sym]'); if (b) stage.setAttribute('data-on', b.getAttribute('data-sym')); });
    seen(stage, '-25% 0px', function () { stage.classList.add('is-lit'); });
  });

  all('[data-winter]').forEach(function (box) {
    var bar = box.querySelector('[data-winter-bar]'), b = all('input', box);
    function paint() { bar.style.transform = 'scaleX(' + b.filter(function (x) { return x.checked; }).length / b.length + ')'; }
    box.addEventListener('change', paint); paint();
  });

  var km = /[?&]km=(\d{1,6})\b/.exec(location.search), plan = document.querySelector('[data-planner] form');
  if (km && plan) { plan.elements.km.value = +km[1]; plan.querySelector('button').click(); }

  if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('is-in'); } });
    }, { rootMargin: '0px 0px -7% 0px' });
    all('main .sec__head, .svx, .how2__l, .how2__p, .winter__c, .revs__s, .revs__l>*, .dash, .plan, .glist, .mapcard, .faq2>*, .cta-band__in, .cards>li, .content-grid>*, .contact-grid>*, .why-grid>*, .svc-list>li').forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
      el.classList.add('rise'); io.observe(el);
    });
  }
})();
