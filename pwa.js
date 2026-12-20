(function () {
  var DISMISS_KEY = 'ordercenter_pwa_dismissed_at';
  var COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
  var SHOW_DELAY_MS = 4000;

  var deferredPrompt = null;
  var card = null;
  var trigger = null;
  var autoTimer = null;

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function isIos() {
    var ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function recentlyDismissed() {
    try {
      var saved = parseInt(localStorage.getItem(DISMISS_KEY), 10);
      return !!saved && Date.now() - saved < COOLDOWN_MS;
    } catch (e) {
      return false;
    }
  }

  function rememberDismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (e) {}
  }

  function whenUnlocked(done) {
    var pin = document.getElementById('pinScreen');
    if (!pin || pin.classList.contains('hidden')) {
      done();
      return;
    }
    var observer = new MutationObserver(function () {
      if (pin.classList.contains('hidden')) {
        observer.disconnect();
        setTimeout(done, 800);
      }
    });
    observer.observe(pin, { attributes: true, attributeFilter: ['class'] });
  }

  function scheduleAutoOpen() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      whenUnlocked(openCard);
    }, SHOW_DELAY_MS);
  }

  function buildCard() {
    if (card) return;
    card = document.createElement('section');
    card.className = 'pwa-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-labelledby', 'pwaTitle');
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML =
      '<div class="pwa-main">' +
        '<div class="pwa-tile">' +
          '<img class="pwa-tile-img" src="icon-192.png" alt="">' +
          '<span class="pwa-tile-name">OrderCenter</span>' +
        '</div>' +
        '<div class="pwa-copy">' +
          '<h3 class="pwa-title" id="pwaTitle">Pasang OrderCenter di HP</h3>' +
          '<p class="pwa-text">Pantau pesanan masuk langsung dari ikon di layar utama, tanpa buka browser.</p>' +
        '</div>' +
      '</div>' +
      '<ol class="pwa-steps">' +
        '<li><span class="pwa-step-n">1</span><span>Ketuk tombol <b>Bagikan</b><i class="ri-upload-2-line"></i></span></li>' +
        '<li><span class="pwa-step-n">2</span><span>Pilih <b>Tambah ke Layar Utama</b></span></li>' +
      '</ol>' +
      '<div class="pwa-actions">' +
        '<button type="button" class="pwa-btn pwa-btn-ghost" data-pwa="later">Nanti</button>' +
        '<button type="button" class="pwa-btn pwa-btn-main" data-pwa="install">Pasang sekarang</button>' +
      '</div>';

    card.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pwa]');
      if (!btn) return;
      if (btn.getAttribute('data-pwa') === 'install') {
        startInstall();
      } else {
        rememberDismiss();
        closeCard();
      }
    });

    document.body.appendChild(card);
  }

  function openCard() {
    if (isStandalone()) return;
    buildCard();
    var ios = !deferredPrompt && isIos();
    card.classList.toggle('is-ios', ios);
    card.querySelector('[data-pwa="later"]').textContent = ios ? 'Mengerti' : 'Nanti';
    card.setAttribute('aria-hidden', 'false');
    void card.offsetWidth;
    card.classList.add('show');
  }

  function closeCard() {
    if (!card) return;
    card.classList.remove('show');
    card.setAttribute('aria-hidden', 'true');
  }

  function buildTrigger() {
    if (trigger) return;
    var bar = document.querySelector('.topbar-actions');
    if (!bar) return;
    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'icon-btn pwa-trigger';
    trigger.id = 'pwaTriggerBtn';
    trigger.title = 'Pasang aplikasi';
    trigger.setAttribute('aria-label', 'Pasang aplikasi');
    trigger.innerHTML = '<i class="ri-download-2-line"></i>';
    trigger.addEventListener('click', openCard);
    bar.insertBefore(trigger, bar.firstChild);
  }

  function setTrigger(visible) {
    if (visible) buildTrigger();
    if (trigger) trigger.hidden = !visible;
  }

  function startInstall() {
    if (!deferredPrompt) return;
    var promptEvent = deferredPrompt;
    deferredPrompt = null;
    closeCard();
    setTrigger(false);
    promptEvent.prompt();
    promptEvent.userChoice.then(function (choice) {
      if (choice.outcome !== 'accepted') rememberDismiss();
    }).catch(function () {});
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    setTrigger(true);
    if (!recentlyDismissed() && !isStandalone()) scheduleAutoOpen();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    clearTimeout(autoTimer);
    closeCard();
    setTrigger(false);
  });

  function initIos() {
    if (!isIos() || isStandalone()) return;
    setTrigger(true);
    if (!recentlyDismissed()) scheduleAutoOpen();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIos);
  } else {
    initIos();
  }
})();
