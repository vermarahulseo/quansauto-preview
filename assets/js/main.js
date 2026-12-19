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
  function status() {
    var n = nowSK(), today = H[n.day];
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
        if (H[d]) { res.head = 'Closed · opens ' + fmt(H[d][0]) + ' ' + (i === 1 ? 'tomorrow' : d); break; }
      }
    }
    res.sub = 'Leave a booking request any time and we’ll call you when we open.';
    res.short = res.head;
    return res;
  }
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
