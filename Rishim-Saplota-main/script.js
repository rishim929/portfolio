/* script.js — animate skill progress bars when they become visible
   - Uses IntersectionObserver to detect when each .skill-item is in view
   - Animates width of .skill-fill to its data-target percent
   - Updates aria-valuenow and the displayed percent with a small counter
*/

function animateFill(fillEl, targetPercent) {
  // set the visual width (CSS transition handles animation)
  fillEl.style.width = targetPercent + '%';

  // find percent label sibling and animate number
  const skillItem = fillEl.closest('.skill-item');
  const percentLabel = skillItem && skillItem.querySelector('.skill-percent');

  if (!percentLabel) return;

  const start = 0;
  const end = Number(targetPercent);
  const duration = 900; // ms
  let startTime = null;

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const value = Math.round(start + (end - start) * progress);
    percentLabel.textContent = value + '%';

    // update aria value on the progressbar
    const progressbar = skillItem.querySelector('.skill-bar');
    if (progressbar) progressbar.setAttribute('aria-valuenow', value);

    if (progress < 1) requestAnimationFrame(step);
  }

  // media/canvas functionality removed per request

  requestAnimationFrame(step);
}

document.addEventListener('DOMContentLoaded', function () {
  const skillItems = document.querySelectorAll('.skill-item');

  const io = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const item = entry.target;
        const fill = item.querySelector('.skill-fill');
        const target = Number(fill && fill.dataset.target) || 0;
        if (fill && target > 0) {
          animateFill(fill, target);
          // done animating this item — stop observing
          observer.unobserve(item);
        }
      }
    });
  }, {threshold: 0.25});

  // if we found skill items, observe them — otherwise skip animations and continue
  if (skillItems && skillItems.length > 0) {
    skillItems.forEach(it => io.observe(it));
  }

  // -------------------------
  // Contact form handling
  // -------------------------
  const form = document.getElementById('contact-form');
  if (form) {
    const nameEl = document.getElementById('name');
    const emailEl = document.getElementById('email');
    const messageEl = document.getElementById('message');

    function validateEmail(email) {
      // simple email regex for client-side validation
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function showError(el, msg) {
      const err = document.getElementById(el.id + '-error');
      if (err) err.textContent = msg;
      el.setAttribute('aria-invalid', 'true');
    }

    function clearError(el) {
      const err = document.getElementById(el.id + '-error');
      if (err) err.textContent = '';
      el.removeAttribute('aria-invalid');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      let isValid = true;

      // name
      const name = nameEl.value.trim();
      if (name.length < 2) {
        showError(nameEl, 'Please enter your name (2+ characters)');
        isValid = false;
      } else {
        clearError(nameEl);
      }

      // email
      const email = emailEl.value.trim();
      if (!validateEmail(email)) {
        showError(emailEl, 'Please enter a valid email address');
        isValid = false;
      } else {
        clearError(emailEl);
      }

      // message
      const message = messageEl.value.trim();
      if (message.length < 10) {
        showError(messageEl, 'Please enter a message (10+ characters)');
        isValid = false;
      } else {
        clearError(messageEl);
      }

      if (!isValid) return;

      // Build payload and store in localStorage; include timestamp
      const payload = {name, email, message, sentAt: new Date().toISOString()};
      try {
        localStorage.setItem('latestContactSubmission', JSON.stringify(payload));
      } catch (err) {
        // if localStorage is unavailable, still navigate and include data via querystring fallback
        console.warn('localStorage failed:', err);
        // use querystring fallback (URL encoding)
        const qs = new URLSearchParams(payload).toString();
        window.location.href = 'form-details.html?' + qs;
        return;
      }

      // After saving locally, try to send the message (if configured) and show live feedback.
      // NOTE: this project is static — to send email from the browser you must configure a
      // third-party service such as EmailJS ( https://www.emailjs.com/ ) or Formspree (https://formspree.io/ ).
      // This code will detect configuration placed at window.__EMAIL_CONFIG__ and try to use emailjs
      // if the EmailJS SDK is available. No credentials are included in the repo; set them yourself.

      const feedback = document.getElementById('form-feedback');
      const submitBtn = form.querySelector('button[type="submit"]');
      function showStatus(msg, type){ if (feedback) { feedback.textContent = msg; feedback.classList.remove('msg-error','msg-success'); feedback.classList.add(type); } }

      // helper: attempts to send using EmailJS (if loaded and configured) or via a form endpoint
      function trySend(payload){
        return new Promise((resolve, reject) => {
          const cfg = window.__EMAIL_CONFIG__ || {};
          // EmailJS path (client-side)
          if (window.emailjs && cfg.emailjs && cfg.emailjs.serviceId && cfg.emailjs.templateId) {
            // template params need to match your template on EmailJS dashboard
            const params = {from_name: payload.name, reply_to: payload.email, message: payload.message, to_email: cfg.emailjs.toEmail || ''};
            // initialize if user id provided
            if (cfg.emailjs.userId) try { emailjs.init(cfg.emailjs.userId); } catch(e){}
            emailjs.send(cfg.emailjs.serviceId, cfg.emailjs.templateId, params)
              .then(() => resolve({provider:'emailjs'}))
              .catch(err => reject({provider:'emailjs', err}));
            return;
          }

          // Formspree path (simple POST) — requires cfg.formspree.endpoint to be set
          if (cfg.formspree && cfg.formspree.endpoint) {
            const fd = new FormData();
            fd.append('name', payload.name);
            fd.append('email', payload.email);
            fd.append('message', payload.message);
            fetch(cfg.formspree.endpoint, {method:'POST', body: fd, headers: {'Accept':'application/json'}})
              .then(res => {
                if (res.ok) resolve({provider:'formspree'}); else return res.json().then(j=>reject({provider:'formspree', err:j}));
              })
              .catch(err => reject({provider:'formspree', err}));
            return;
          }

          // serverless support: try a configured endpoint (cfg.serverless.endpoint),
          // otherwise attempt common paths for serverless deployments (Vercel / Netlify)
          if (cfg.serverless && cfg.serverless.endpoint) {
            fetch(cfg.serverless.endpoint, {
              method: 'POST', headers:{ 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({name: payload.name, email: payload.email, message: payload.message})
            }).then(r => r.ok ? resolve({provider:'serverless'}) : r.text().then(t=>reject({provider:'serverless', err:t})))
              .catch(err => reject({provider:'serverless', err}));
            return;
          }

          // try common serverless endpoints (Vercel first, then Netlify)
          const tryEndpoints = async () => {
            const attempts = ['/api/send-contact', '/.netlify/functions/send-contact'];
            for (let ep of attempts) {
              try {
                const res = await fetch(ep, {method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, body: JSON.stringify(payload)});
                if (res.ok) return {provider: ep.includes('netlify') ? 'netlify' : 'vercel'};
                // else continue
              } catch (e) {
                // ignore and continue
              }
            }
            return null;
          };

          tryEndpoints().then(result => {
            if (result) resolve({provider: result}); else resolve({provider:'none'});
          }).catch(e => resolve({provider:'none'}));
        });
      }

      // disable the button while sending
      if (submitBtn) submitBtn.disabled = true;
      showStatus('Saving message locally...', 'msg-success');

      trySend(payload)
        .then(result => {
          if (result.provider === 'none') {
            showStatus('Saved locally. Email not configured (preview only).', 'msg-error');
          } else {
            showStatus('Message sent successfully via ' + result.provider + '. Redirecting…', 'msg-success');
          }
        })
        .catch(err => {
          console.warn('send failed', err);
          showStatus('Failed to send via provider — saved locally instead.', 'msg-error');
        })
        .finally(() => {
          if (submitBtn) submitBtn.disabled = false;
          // ensure saved and then redirect to details (user sees feedback)
          setTimeout(() => window.location.href = 'form-details.html', 900);
        });
    }, {passive: false});
  }

  // -------------------------
  // Populate contact-success page (if present)
  // -------------------------
  const displayName = document.getElementById('display-name');
  if (displayName) {
    // there is a success view — read storage (or fallback to query string)
    function populateFromObject(obj) {
      document.getElementById('display-name').textContent = obj.name || '-';
      document.getElementById('display-email').textContent = obj.email || '-';
      document.getElementById('display-message').textContent = obj.message || '-';
    }

    let data = null;
    try {
      const raw = localStorage.getItem('latestContactSubmission');
      if (raw) data = JSON.parse(raw);
    } catch (err) {
      data = null;
    }

    // fallback to query params if localStorage wasn't used
    if (!data) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('name') || params.has('email') || params.has('message')) {
        data = {
          name: params.get('name') || '',
          email: params.get('email') || '',
          message: params.get('message') || ''
        };
      }
    }

    const pageFeedback = document.getElementById('page-feedback');

    if (data) {
      populateFromObject(data);
      if (pageFeedback) {
        pageFeedback.textContent = 'Submission retrieved successfully.';
        pageFeedback.classList.add('msg-success');
      }
    } else {
      // No data — show a helpful message
      document.getElementById('display-name').textContent = 'No submission found.';
      document.getElementById('display-email').textContent = '';
      document.getElementById('display-message').textContent = '';
      if (pageFeedback) {
        pageFeedback.textContent = 'No stored submission was found.';
        pageFeedback.classList.add('msg-error');
      }
    }

    const clearBtn = document.getElementById('clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        try { localStorage.removeItem('latestContactSubmission'); } catch(e){}
        window.location.href = 'index.html#contact';
      });
    }
  }

  // -------------------------
  // Make project cards clickable (open live URL via JS)
  // -------------------------
  (function attachProjectCardHandlers(){
    const cards = document.querySelectorAll('#work .card[data-live]');
    if (!cards || cards.length === 0) return;

    function activateCard(card) {
      const url = card.getAttribute('data-live');
      if (!url) return;
      // minor UX hint: add a focus/active state
      try { window.location.href = url; } catch (e) { console.warn('Redirect failed', e); }
    }

    cards.forEach(card => {
      // add a helpful cursor class for clarity (already styled via [role=link])
      card.classList.add('clickable');

      // handle mouse click
      card.addEventListener('click', (e) => {
        // ignore clicks when an inner link or form element was the target
        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
        if (tag === 'a' || tag === 'button' || tag === 'input' || tag === 'textarea') return;
        activateCard(card);
      });

      // keyboard support: Enter or Space should activate
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activateCard(card);
        }
      });
    });
  })();

  // -------------------------
  // Image slider (simple, accessible)
  // -------------------------
  (function imageSlider() {
    const root = document.querySelector('.slider');
    if (!root) return;

    const track = root.querySelector('.slider-track');
    const slides = Array.from(root.querySelectorAll('.slide'));
    const prevBtn = root.querySelector('.slider-btn.prev');
    const nextBtn = root.querySelector('.slider-btn.next');
    const dotsWrap = root.querySelector('.slider-dots');
    let idx = 0;
    let autoplay = true;
    const delay = 4500; // ms
    let timer = null;

    // create dots
    slides.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      btn.setAttribute('data-index', String(i));
      if (i === 0) btn.classList.add('active');
      dotsWrap.appendChild(btn);
      btn.addEventListener('click', () => goTo(i));
    });

    const dots = Array.from(dotsWrap.querySelectorAll('button'));

    function update() {
      // transform the track
      track.style.transform = `translateX(-${idx * 100}%)`;
      dots.forEach((b, i) => b.classList.toggle('active', i === idx));
      // update aria-selected on slides
      slides.forEach((s, i) => s.setAttribute('aria-hidden', i === idx ? 'false' : 'true'));
    }

    function goTo(n) {
      idx = (n + slides.length) % slides.length;
      update();
      resetTimer();
    }

    function prev() { goTo(idx - 1); }
    function next() { goTo(idx + 1); }

    // keyboard navigation
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    });

    prevBtn.addEventListener('click', prev);
    nextBtn.addEventListener('click', next);

    // autoplay
    function resetTimer() {
      if (timer) clearInterval(timer);
      if (autoplay) timer = setInterval(() => next(), delay);
    }

    // pause on hover / focus
    ['mouseenter', 'focusin'].forEach(ev => root.addEventListener(ev, () => { autoplay = false; if (timer) clearInterval(timer); }));
    ['mouseleave', 'focusout'].forEach(ev => root.addEventListener(ev, () => { autoplay = true; resetTimer(); }));

    // simple swipe support
    let startX = null;
    root.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, {passive:true});
    root.addEventListener('touchend', (e) => {
      if (startX == null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (dx > 40) prev(); else if (dx < -40) next();
      startX = null;
    });

    // initial
    update();
    resetTimer();
  })();

  // -------------------------
  // Simple canvas drawing (small, efficient animation)
  // -------------------------
  (function canvasSimple() {
    const canvas = document.getElementById('art-canvas');
    if (!canvas || !canvas.getContext) return;

    const ctx = canvas.getContext('2d');
    let width = canvas.clientWidth || canvas.width;
    let height = canvas.clientHeight || canvas.height;

    function resizeCanvas() {
      const dpr = window.devicePixelRatio || 1;
      width = canvas.clientWidth || canvas.width;
      height = canvas.clientHeight || canvas.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let raf = null;
    let start = null;

    function draw(now) {
      if (!start) start = now;
      const t = (now - start) / 1000; // seconds

      // background
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(10,12,22,0.6)';
      ctx.fillRect(0, 0, width, height);

      // pulsing circle in center
      const cx = width / 2;
      const cy = height / 2;
      const baseR = Math.min(width, height) * 0.18;
      const pulse = 1 + Math.sin(t * 2.0) * 0.08;
      const r = baseR * pulse;

      const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.4);
      grad.addColorStop(0, 'rgba(110,231,183,0.9)');
      grad.addColorStop(1, 'rgba(96,165,250,0)');

      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // subtle orbiting dots
      for (let i = 0; i < 6; i++) {
        const angle = t * 0.9 + (i / 6) * Math.PI * 2;
        const orbitR = baseR * 1.6;
        const x = cx + Math.cos(angle) * orbitR;
        const y = cy + Math.sin(angle) * orbitR * 0.6;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${0.09 + i * 0.02})`;
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

    function start() { if (!raf) raf = requestAnimationFrame(draw); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; start = null; } }

    // Only animate when visible
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) start(); else stop();
      });
    }, {threshold: 0.15});

    obs.observe(canvas);
  })();

  // -------------------------
  // Theme toggle (dark / light)
  // -------------------------
  (function themeToggle(){
    const toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    const storageKey = 'siteTheme'; // values: 'dark' (default) | 'light'

    function applyTheme(theme){
      if (theme === 'light') {
        document.body.classList.add('light-mode');
        document.body.classList.remove('dark-mode');
        // update icon + visible label
        if (toggle) {
          const label = toggle.querySelector('#theme-label');
          toggle.innerHTML = '☀️ ' + (label ? '<span id="theme-label" style="margin-left:6px">Light</span>' : 'Light');
          toggle.setAttribute('aria-pressed', 'true');
          toggle.setAttribute('aria-label', 'Switch to dark theme');
        }
      } else {
        document.body.classList.add('dark-mode');
        document.body.classList.remove('light-mode');
        if (toggle) {
          const label = toggle.querySelector('#theme-label');
          toggle.innerHTML = '🌙 ' + (label ? '<span id="theme-label" style="margin-left:6px">Dark</span>' : 'Dark');
          toggle.setAttribute('aria-pressed', 'false');
          toggle.setAttribute('aria-label', 'Switch to light theme');
        }
      }
      // update visible status and debug
      try {
        const statusEl = document.getElementById('theme-status');
        if (statusEl) statusEl.textContent = (theme === 'light' ? 'Light theme' : 'Dark theme');
        console.debug('applyTheme ->', theme, 'body classes:', document.body.className);
      } catch (e) {}
    }

    // read saved pref or system pref
    const saved = (function(){ try { return localStorage.getItem(storageKey); } catch(e){ return null;} })();
    const systemPrefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    // default to dark if the user hasn't chosen an explicit preference
    const initial = saved || 'dark';
    applyTheme(initial);

    // expose debug helpers + toggle action
    window.toggleTheme = () => { toggle.click(); };
    window.getTheme = () => document.body.classList.contains('light-mode') ? 'light' : 'dark';

    // toggle action
    toggle.addEventListener('click', () => {
      const current = document.body.classList.contains('light-mode') ? 'light' : 'dark';
      const next = current === 'light' ? 'dark' : 'light';
      console.debug('theme toggle clicked —', current, '→', next);
      applyTheme(next);
      try { localStorage.setItem(storageKey, next); } catch(e){}
    });

    // keyboard quick toggle (Enter/Space are handled by button by default)
  })();
});
