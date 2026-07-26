/* ==========================================================================
   THE HEGEMONY — main.js
   Modular, dependency-free interactions:
   1. Boot loader
   2. Sticky nav + mobile menu
   3. Scroll-reveal (IntersectionObserver)
   4. Ember / fog canvas background for the hero
   5. Division card cursor-glow
   6. Dashboard login card (Discord OAuth2)
   ========================================================================== */

(function () {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------- 1. Boot loader ---------------------------- */
  function initLoader() {
    var loader = document.getElementById('loader');
    if (!loader) return;
    var hide = function () {
      loader.classList.add('is-hidden');
      setTimeout(function () { loader.remove(); }, 700);
    };
    if (reducedMotion) { hide(); return; }
    window.addEventListener('load', function () {
      setTimeout(hide, 900);
    });
    // safety net in case load event is delayed
    setTimeout(hide, 3000);
  }

  /* ------------------------ 2. Nav + mobile menu -------------------------- */
  function initNav() {
    var nav = document.querySelector('.nav');
    var toggle = document.querySelector('.nav-toggle');
    var mobileMenu = document.querySelector('.mobile-menu');
    if (!nav) return;

    var onScroll = function () {
      nav.classList.toggle('is-scrolled', window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    if (toggle && mobileMenu) {
      toggle.addEventListener('click', function () {
        var open = toggle.classList.toggle('is-open');
        mobileMenu.classList.toggle('is-open', open);
        document.body.style.overflow = open ? 'hidden' : '';
      });
      mobileMenu.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          toggle.classList.remove('is-open');
          mobileMenu.classList.remove('is-open');
          document.body.style.overflow = '';
        });
      });
    }
  }

  /* ---------------------------- 3. Scroll reveal --------------------------- */
  function initReveal() {
    var items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('in-view'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });

    items.forEach(function (el) { observer.observe(el); });
  }

  /* ------------------------- 4. Hero ember / fog canvas --------------------
     Lightweight canvas of drifting embers to suggest distant war-fires and
     fog rolling over Hegemony territory. Pure canvas, no dependencies. */
  function initHeroCanvas() {
    var canvas = document.getElementById('hero-canvas');
    if (!canvas || reducedMotion) return;
    var ctx = canvas.getContext('2d');
    var width, height, particles, fogBlobs, dpr;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeParticles(n) {
      var arr = [];
      for (var i = 0; i < n; i++) {
        arr.push({
          x: Math.random() * width,
          y: height + Math.random() * height,
          r: Math.random() * 1.6 + 0.4,
          speed: Math.random() * 0.35 + 0.08,
          drift: (Math.random() - 0.5) * 0.25,
          flicker: Math.random() * Math.PI * 2,
          alpha: Math.random() * 0.5 + 0.15
        });
      }
      return arr;
    }

    function makeFog(n) {
      var arr = [];
      for (var i = 0; i < n; i++) {
        arr.push({
          x: Math.random() * width,
          y: height * (0.55 + Math.random() * 0.45),
          r: 220 + Math.random() * 260,
          speed: (Math.random() * 0.15 + 0.04) * (Math.random() < 0.5 ? -1 : 1),
          alpha: Math.random() * 0.05 + 0.03
        });
      }
      return arr;
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      // fog
      fogBlobs.forEach(function (f) {
        var grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        grad.addColorStop(0, 'rgba(120,20,32,' + f.alpha + ')');
        grad.addColorStop(1, 'rgba(120,20,32,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        f.x += f.speed;
        if (f.x < -f.r) f.x = width + f.r;
        if (f.x > width + f.r) f.x = -f.r;
      });

      // embers
      particles.forEach(function (p) {
        p.flicker += 0.03;
        var a = p.alpha * (0.6 + 0.4 * Math.sin(p.flicker));
        ctx.beginPath();
        ctx.fillStyle = 'rgba(196,30,58,' + a + ')';
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.y -= p.speed;
        p.x += p.drift;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
      });

      requestAnimationFrame(draw);
    }

    resize();
    particles = makeParticles(width < 700 ? 35 : 70);
    fogBlobs = makeFog(4);
    requestAnimationFrame(draw);

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resize();
        particles = makeParticles(width < 700 ? 35 : 70);
        fogBlobs = makeFog(4);
      }, 200);
    });
  }

  /* -------------------------- 5. Card cursor glow --------------------------- */
  function initCardGlow() {
    var cards = document.querySelectorAll('.division-card');
    cards.forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((e.clientX - rect.left) / rect.width) * 100 + '%');
        card.style.setProperty('--my', ((e.clientY - rect.top) / rect.height) * 100 + '%');
      });
    });
  }

  /* -------------------- 6. Dashboard login card (Discord OAuth2) -------------
     Looks for #auth-card on the page (currently only dashboard.html). Calls
     the bot's /api/me endpoint to find out if this browser has an active
     login session, and renders either a "Login with Discord" button or the
     member's tracked rank/division pulled live from Discord roles. */
  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function initDashboardAuth() {
    var mount = document.getElementById('auth-card');
    if (!mount) return;

    var params = new URLSearchParams(window.location.search);
    var loginStatus = params.get('login');

    var statusMessages = {
      'not-a-member': "That Discord account isn't a member of The Hegemony's server.",
      denied: 'Login was cancelled.',
      error: 'Something went wrong logging in — try again.'
    };

    function renderLoggedOut() {
      var note = statusMessages[loginStatus];
      mount.innerHTML =
        '<span class="eyebrow" style="justify-content:center;">Citizen Access</span>' +
        '<h3 style="margin-top:14px;">Not Logged In</h3>' +
        (note ? '<p class="auth-note">' + escapeHtml(note) + '</p>' : '<p class="auth-note">Log in with Discord to see your rank and division.</p>') +
        '<div class="auth-actions">' +
        '<a href="/auth/discord" class="btn btn-primary">Login with Discord</a>' +
        '</div>';
    }

    function renderLoggedIn(state) {
      var initials = (state.nickname || state.username || '??').slice(0, 2).toUpperCase();
      mount.innerHTML =
        '<div class="auth-avatar">' + escapeHtml(initials) + '</div>' +
        '<h3>' + escapeHtml(state.nickname || state.username) + '</h3>' +
        '<span class="leader-rank">' + escapeHtml(state.rankLabel || 'Foreign') + '</span>' +
        (state.division ? '<span class="leader-div">' + escapeHtml(state.division) + '</span>' : '') +
        '<div class="auth-actions">' +
        '<button type="button" class="btn btn-ghost" id="logout-btn">Log Out</button>' +
        '</div>';

      var logoutBtn = document.getElementById('logout-btn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
          fetch('/auth/logout', { method: 'POST' })
            .then(function () { window.location.href = '/dashboard.html'; })
            .catch(function () { window.location.reload(); });
        });
      }
    }

    fetch('/api/me')
      .then(function (r) { return r.json(); })
      .then(function (state) {
        if (state && state.loggedIn) {
          renderLoggedIn(state);
        } else {
          renderLoggedOut();
        }
      })
      .catch(function () {
        renderLoggedOut();
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLoader();
    initNav();
    initReveal();
    initHeroCanvas();
    initCardGlow();
    initDashboardAuth();
  });
})();
