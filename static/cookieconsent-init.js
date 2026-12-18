/*!
 * Cookie consent banner (opt-out) — powered by CookieConsent v3 (https://github.com/orestbida/cookieconsent)
 * Installed by Rooster Grin. Load this file synchronously in <head>, BEFORE Google Tag Manager / gtag,
 * so Google Consent Mode defaults reflect a returning visitor's saved choice.
 */
(function () {
  var SITE = {
    name: 'Valley Orthodontics',
    primary: '#27615a',        // button / accent background
    primaryText: '#ffffff',
    primaryHover: '#1d4944',
    privacyUrl: '/privacy-policy',     // '' = no link
    side: 'left'               // 'left' (default) or 'right' — use right when a chat widget sits bottom-left
  };
  var CC_VERSION = '3.2.1';
  var CDN = 'https://cdn.jsdelivr.net/npm/vanilla-cookieconsent@' + CC_VERSION + '/dist/';
  var COOKIE = 'cc_cookie';

  // ---- 1. Google Consent Mode defaults (opt-out: granted unless visitor previously opted out) ----
  window.dataLayer = window.dataLayer || [];
  function gtag () { window.dataLayer.push(arguments); }
  function saved () {
    var m = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)'));
    if (!m) return null;
    try { return JSON.parse(decodeURIComponent(m[1])).categories || []; } catch (e) { return null; }
  }
  function consentState (cats) {
    var a = !cats || cats.indexOf('analytics') > -1;
    var m = !cats || cats.indexOf('marketing') > -1;
    return {
      analytics_storage: a ? 'granted' : 'denied',
      ad_storage: m ? 'granted' : 'denied',
      ad_user_data: m ? 'granted' : 'denied',
      ad_personalization: m ? 'granted' : 'denied'
    };
  }
  // Global Privacy Control (CCPA opt-out preference signal): treat as opted out unless the visitor made an explicit choice.
  var GPC = navigator.globalPrivacyControl === true;
  var prior = saved();
  gtag('consent', 'default', consentState(prior || (GPC ? ['necessary'] : null)));

  // ---- 2. Consent-gated embeds: iframemanager by the CookieConsent author (https://github.com/orestbida/iframemanager) ----
  // Markup: <div data-service="youtube" data-id="VIDEO_ID"></div> (services below; data-iframe-* sets iframe attributes).
  // Each service follows one CookieConsent category: it loads while that category is accepted; while it's refused the
  // visitor gets a notice with a one-time load button. The library loads only on pages that have such a div.
  var IM_CDN = 'https://cdn.jsdelivr.net/gh/orestbida/iframemanager@1.3.0/dist/';
  var EMBEDS = {
    'apple-podcasts': {
      category: 'analytics',
      embedUrl: 'https://embed.podcasts.apple.com/{data-id}',
      iframe: { allow: 'autoplay *; encrypted-media *; fullscreen *; clipboard-write', frameborder: '0',
        sandbox: 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation' },
      languages: { en: { notice: 'This episode plays through Apple Podcasts, which collects usage data.', loadBtn: 'Load player' } }
    },
    youtube: {
      category: 'marketing',
      embedUrl: 'https://www.youtube-nocookie.com/embed/{data-id}',
      thumbnailUrl: 'https://i3.ytimg.com/vi/{data-id}/hqdefault.jpg',
      iframe: { allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen;' },
      languages: { en: { notice: 'This video is hosted by YouTube, which uses cookies for advertising.', loadBtn: 'Load video' } }
    },
    vimeo: {
      category: 'analytics',
      embedUrl: 'https://player.vimeo.com/video/{data-id}',
      iframe: { allow: 'fullscreen; picture-in-picture;' },
      languages: { en: { notice: 'This video is hosted by Vimeo, which collects usage data.', loadBtn: 'Load video' } }
    }
  };
  var EMBED_DIV = 'div[data-service]';
  var im = null, imLoading = false, ccReady = false;
  function imConfig () {
    var services = {};
    for (var k in EMBEDS) {
      var e = EMBEDS[k], c = {};
      for (var p in e) if (p !== 'category') c[p] = e[p];
      services[k] = c;
    }
    return { currLang: 'en', services: services };
  }
  // Accept / reject each service from the visitor's CookieConsent choice. Only act on a change: rejectService also
  // removes players the visitor loaded with the one-time button.
  function embeds () {
    var CC = window.CookieConsent;
    if (!im || !CC || !ccReady) return;
    var state = im.getState().services;
    for (var k in EMBEDS) {
      if (!document.querySelector('div[data-service="' + k + '"]')) continue; // no im_<service> cookie for unused services
      if (CC.acceptedCategory(EMBEDS[k].category)) { if (!state.get(k)) im.acceptService(k); }
      else if (state.get(k)) im.rejectService(k);
    }
  }
  function loadEmbeds () {
    if (im || imLoading || !document.querySelector(EMBED_DIV)) return;
    imLoading = true;
    css(IM_CDN + 'iframemanager.css');
    var s = document.createElement('script');
    s.src = IM_CDN + 'iframemanager.js'; s.async = true;
    s.onload = function () { im = window.iframemanager(); im.run(imConfig()); embeds(); };
    document.head.appendChild(s);
  }
  // Embed divs added after load (SPA route changes): load the library, or rescan the page.
  function watchEmbeds () {
    if (!window.MutationObserver || !document.body) return;
    var queued = false;
    new MutationObserver(function (muts) {
      if (queued) return;
      for (var i = 0; i < muts.length; i++) {
        var n = muts[i].addedNodes;
        for (var j = 0; j < n.length; j++) {
          var el = n[j];
          if (el.nodeType !== 1) continue;
          var div = el.matches(EMBED_DIV) ? el : el.querySelector(EMBED_DIV);
          if (div && !div.hasAttribute('data-index')) {
            queued = true;
            setTimeout(function () {
              queued = false;
              if (!im) { loadEmbeds(); return; }
              im.reset(true); im.run(imConfig()); embeds();
            }, 0);
            return;
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  // ---- 3. Load CookieConsent from CDN, then run ----
  function css (href) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  }
  function theme () {
    var s = document.createElement('style');
    s.textContent =
      '#cc-main{--cc-btn-primary-bg:' + SITE.primary + ';--cc-btn-primary-border-color:' + SITE.primary +
      ';--cc-btn-primary-color:' + SITE.primaryText + ';--cc-btn-primary-hover-bg:' + SITE.primaryHover +
      ';--cc-btn-primary-hover-border-color:' + SITE.primaryHover + ';--cc-btn-primary-hover-color:' + SITE.primaryText +
      ';--cc-toggle-on-bg:' + SITE.primary + ';--cc-link-color:' + SITE.primary + ';--cc-font-family:inherit;z-index:2147483647!important}' +
      '#cc-main .cm__title{font-size:1.05em}' +
      '#rg-cc-settings{position:fixed;' + SITE.side + ':14px;bottom:14px;z-index:2147482999;width:40px;height:40px;border-radius:50%;border:0;cursor:pointer;' +
      'background:' + SITE.primary + ';color:' + SITE.primaryText + ';box-shadow:0 2px 10px rgba(0,0,0,.25);display:none;align-items:center;justify-content:center;padding:0}' +
      '#rg-cc-settings,#rg-cc-settings:hover,#rg-cc-settings:focus,#rg-cc-settings:active{transition:none!important;transform:none!important;margin:0!important;top:auto!important;line-height:0!important;min-width:0!important;min-height:0!important;box-sizing:border-box!important}' +
      '#rg-cc-settings svg{width:22px;height:22px;pointer-events:none}#rg-cc-settings:focus-visible{outline:3px solid ' + SITE.primaryHover + ';outline-offset:2px}' +
      'div[data-service]{--im-btn-bg:' + SITE.primary + ';--im-btn-hover-bg:' + SITE.primaryHover + ';--im-btn-color:' + SITE.primaryText + '}' +
      'body.rg-cc-ready #rg-cc-settings{display:flex}@media print{#rg-cc-settings{display:none!important}}';
    document.head.appendChild(s);
  }
  function settingsButton () {
    var b = document.createElement('button');
    b.id = 'rg-cc-settings'; b.type = 'button';
    b.setAttribute('aria-label', 'Cookie settings'); b.title = 'Cookie settings';
    b.setAttribute('data-cc', 'show-preferencesModal');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5zm-3.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm1 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6 1a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/></svg>';
    b.addEventListener('click', function () { window.CookieConsent && window.CookieConsent.showPreferences(); });
    document.body.appendChild(b);
  }
  function sync () {
    var CC = window.CookieConsent;
    gtag('consent', 'update', consentState([
      CC.acceptedCategory('analytics') ? 'analytics' : '', CC.acceptedCategory('marketing') ? 'marketing' : ''
    ]));
    embeds();
  }
  // Show the cookie-settings button; if a chat / accessibility widget covers it, nudge it upward.
  function place () {
    var b = document.getElementById('rg-cc-settings');
    if (!b || getComputedStyle(b).display === 'none') return;
    var bottom = 14; b.style.bottom = bottom + 'px'; b.style.zIndex = '';
    for (var i = 0; i < 8; i++) {
      var r = b.getBoundingClientRect();
      var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!el || el === b || b.contains(el)) return;
      bottom += 56; b.style.bottom = bottom + 'px';
    }
    // No clear spot found (theme stacking quirk): go back to the corner on the top layer, just below the banner.
    b.style.bottom = '14px'; b.style.zIndex = '2147483646';
  }
  var placeTimer, readyDone = false;
  function ready () {
    document.body.classList.add('rg-cc-ready');
    if (readyDone) { setTimeout(place, 50); return; }
    readyDone = true;
    [50, 2500, 6000].forEach(function (t) { setTimeout(place, t); });
    window.addEventListener('resize', function () { clearTimeout(placeTimer); placeTimer = setTimeout(place, 300); });
  }
  function run () {
    var policy = SITE.privacyUrl ? ' See our <a href="' + SITE.privacyUrl + '">Privacy Policy</a>.' : '';
    var gpcNote = GPC ? ' <strong>Your browser\'s Global Privacy Control signal has been honored: analytics and marketing cookies are off.</strong>' : '';
    window.CookieConsent.run({
      mode: 'opt-out',
      respectGpc: true,
      autoShow: !(GPC && !prior),
      revision: 1,
      cookie: { name: COOKIE, expiresAfterDays: 365 },
      guiOptions: {
        consentModal: { layout: 'box inline', position: 'bottom ' + SITE.side, equalWeightButtons: false, flipButtons: false },
        preferencesModal: { layout: 'box', equalWeightButtons: true }
      },
      onConsent: sync,
      onChange: sync,
      onModalHide: ready,
      categories: {
        necessary: { enabled: true, readOnly: true },
        analytics: {
          enabled: true,
          autoClear: { cookies: [{ name: /^_ga/ }, { name: '_gid' }, { name: /^_hj/ }, { name: /^_clck|^_clsk/ }] }
        },
        marketing: {
          enabled: true,
          autoClear: { cookies: [{ name: /^_fbp/ }, { name: /^_gcl/ }, { name: /^_uet/ }, { name: 'IDE' }] }
        }
      },
      language: {
        default: 'en',
        translations: {
          en: {
            consentModal: {
              title: 'We value your privacy',
              description: SITE.name + ' uses cookies to analyze site traffic and improve your experience. ' +
                'You can opt out of analytics and marketing cookies at any time.' + policy,
              acceptAllBtn: 'Accept',
              acceptNecessaryBtn: 'Opt out',
              showPreferencesBtn: 'Manage preferences'
            },
            preferencesModal: {
              title: 'Cookie preferences',
              acceptAllBtn: 'Accept all',
              acceptNecessaryBtn: 'Opt out of all',
              savePreferencesBtn: 'Save preferences',
              closeIconLabel: 'Close',
              sections: [
                {
                  title: 'Your choices',
                  description: 'We use cookies to keep this site working and to understand how it is used. ' +
                    'Analytics and marketing cookies are on by default; turn them off below to opt out, ' +
                    'including of the sale or sharing of personal information under California law.' + gpcNote + policy
                },
                {
                  title: 'Strictly necessary',
                  description: 'Required for the website to function. These cannot be turned off.',
                  linkedCategory: 'necessary'
                },
                {
                  title: 'Analytics',
                  description: 'Help us understand how visitors use the site (e.g. Google Analytics).',
                  linkedCategory: 'analytics'
                },
                {
                  title: 'Marketing',
                  description: 'Used to measure advertising and show relevant ads (e.g. Google Ads, Meta).',
                  linkedCategory: 'marketing'
                }
              ]
            }
          }
        }
      }
    }).then(function () {
      var CC = window.CookieConsent;
      // GPC visitor with no saved choice: record an opt-out (necessary only) without showing the banner.
      if (GPC && !CC.validConsent()) CC.acceptCategory([]);
      if (CC.validConsent()) ready();
      ccReady = true; embeds();
    });
  }
  var booted = false;
  function boot () {
    if (booted) return; booted = true;
    css(CDN + 'cookieconsent.css'); theme(); settingsButton();
    loadEmbeds(); watchEmbeds();
    var s = document.createElement('script');
    s.src = CDN + 'cookieconsent.umd.js'; s.async = true; s.onload = run;
    document.head.appendChild(s);
  }
  // Build stamp read by the cookie scanner (banner_outdated): template version + this site's config.
  // Set immediately, so it is present even before the banner itself loads.
  if (window.__rgCookieConsent) return; window.__rgCookieConsent = { version: 'a10d0c282e', config: 'bc1f6fa19b' };
  // The banner UI (its CSS from jsDelivr, the library, embed gating) loads after the page has painted.
  // Consent defaults above are already set synchronously, which is what GTM depends on. Booting at
  // DOMContentLoaded put a third-party stylesheet in the first-paint path on every page, which cost
  // ~0.5-1s of FCP/LCP on a throttled mobile connection. A visitor's first interaction boots it at once.
  function scheduleBoot () {
    var events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    function go () {
      for (var i = 0; i < events.length; i++) window.removeEventListener(events[i], go);
      boot();
    }
    for (var i = 0; i < events.length; i++) window.addEventListener(events[i], go, { once: true, passive: true });
    if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 1000);
  }
  if (document.readyState === 'complete') scheduleBoot(); else window.addEventListener('load', scheduleBoot);
})();
