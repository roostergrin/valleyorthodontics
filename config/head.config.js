import fs from 'fs'
import path from 'path'
import { url } from '../resources/api'
import { buildPracticeSchema, buildWebSiteSchema } from '../resources/structured-data'
import { buildGradientCss, normalizeGradient } from '../resources/gradients'
import globalData from '../data/globalData.json'

// The theme's colors and fonts are CSS custom properties that layouts/default.vue
// sets on <html> in mounted(). Until hydration finished, every var(--primary),
// var(--font) and so on was undefined, which is why the page sat behind an opaque
// full-screen loader — and that loader held LCP back until the JavaScript had run.
// Baking the same values into the static <head> lets the page paint styled
// immediately; updateGlobalStyles() still runs and overrides them at runtime.
// Mirrors updateGlobalStyles()/getThemeColorValue() in layouts/default.vue.
const buildThemeRootCss = (theme = {}) => {
  const preset = theme.default || {}
  const declarations = []

  ;(preset.colors || []).forEach(({ label, color, gradient }) => {
    const normalized = normalizeGradient(gradient, color)
    const value = normalized.enabled
      ? buildGradientCss(normalized)
      : `rgba(${color.red}, ${color.green}, ${color.blue}, ${color.alpha})`
    declarations.push(`--${label}:${value}`, `--${label}-rgb:${color.red}, ${color.green}, ${color.blue}`)
  })
  ;(preset.typography || []).forEach(({ label, font }) => {
    declarations.push(`--${label}:${font}`)
  })

  return declarations.length ? `:root{${declarations.join(';')}}` : ''
}

// Inlined rather than referenced with <script src>: it has to run synchronously
// before GTM (it sets the Consent Mode defaults), so as an external file it was
// the page's only render-blocking request. static/cookieconsent-init.js stays the
// single source of truth; it is read at build time.
const cookieConsentScript = fs.readFileSync(
  path.join(process.cwd(), 'static', 'cookieconsent-init.js'),
  'utf8'
)

// The site's two GTM containers, matching the live site. Everything else —
// GA4 (G-TV4GGB5LJQ) and Google Ads (AW-16625950169) — is configured inside
// them, so nothing else is loaded from the page.
const GTM_IDS = ['GTM-KDN4NRNP', 'GTM-T3RF7MX6']

// Sitewide JSON-LD. The site shipped no structured data at all, while
// data/globalData.json already held the full NAP, coordinates and opening hours.
const practiceSchema = buildPracticeSchema(globalData)
const webSiteSchema = buildWebSiteSchema(globalData)

export const siteHead = (meta, theme = {}, { googleFonts = true, preloadFonts = [] } = {}) => {
  // Themeable, but defaults to the same-origin copy so a cold CDN cache or a
  // theme with no favicon still resolves.
  const faviconUrl = theme?.default?.favicon_url || '/favicon-32x32.png'
  const ogImage = meta.seo.social_meta?.og_meta?.image

  return {
    htmlAttrs: { lang: 'en' },
    title: meta.seo.page_title ? meta.seo.page_title : meta.title,
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'referrer', content: 'strict-origin-when-cross-origin' },
      // NOTE: this was `noindex, nofollow` for the whole staging period, which
      // blocked every page in the build. Pages that genuinely must not be
      // indexed opt in per-page via seo.noindex (see setMeta in resources/utils.js).
      { hid: 'robots', name: 'robots', content: 'index, follow' },
      { hid: 'description', name: 'description', content: meta.seo.page_description },
      { hid: 'keywords', name: 'keywords', content: meta.seo.page_keywords ? meta.seo.page_keywords : '' },
      // OG Meta
      { hid: 'og:type', property: 'og:type', content: 'website' },
      { hid: 'og:site_name', property: 'og:site_name', content: 'Valley Orthodontics' },
      { hid: 'og:locale', property: 'og:locale', content: 'en_US' },
      meta.seo.social_meta.og_meta.title && { hid: 'og:title', property: 'og:title', content: meta.seo.social_meta.og_meta.title },
      meta.seo.social_meta.og_meta.description && { hid: 'og:description', property: 'og:description', content: meta.seo.social_meta.og_meta.description },
      ogImage && { hid: 'og:image', property: 'og:image', content: ogImage },
      { hid: 'og:url', property: 'og:url', content: url },
      // Twitter cards — none existed before, so shares fell back to a bare link.
      { hid: 'twitter:card', name: 'twitter:card', content: 'summary_large_image' },
      meta.seo.social_meta.og_meta.title && { hid: 'twitter:title', name: 'twitter:title', content: meta.seo.social_meta.og_meta.title },
      meta.seo.social_meta.og_meta.description && { hid: 'twitter:description', name: 'twitter:description', content: meta.seo.social_meta.og_meta.description },
      ogImage && { hid: 'twitter:image', name: 'twitter:image', content: ogImage }
    ].filter(Boolean),
    link: [
      // Every icon entry carries an explicit size. An earlier revision paired an
      // unsized themed favicon with `rel="alternate icon"` at /favicon.ico, and
      // Chrome picked the unsized .ico — which still held the RoosterGrin
      // template's tooth mark, not the practice's VO logo. static/favicon.ico is
      // now a real multi-size icon (16/32/48) cut from the 512px site icon, so
      // every request path resolves to the same mark.
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: faviconUrl },
      { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192x192.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      ...preloadFonts.map(href => ({ rel: 'preload', as: 'font', type: 'font/woff2', href, crossorigin: 'anonymous' })),
      // Only while a theme font still comes from Google (see scripts/fetch-fonts.js).
      googleFonts && { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      googleFonts && { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' },
      { hid: 'canonical', rel: 'canonical', href: url }
    ].filter(Boolean),
    script: [
      // Cookie consent banner (CookieConsent v3, opt-out) — must run before GTM/gtag
      { hid: 'cookieconsent', innerHTML: cookieConsentScript },
      {
        hid: 'ld-practice',
        type: 'application/ld+json',
        innerHTML: JSON.stringify(practiceSchema)
      },
      {
        hid: 'ld-website',
        type: 'application/ld+json',
        innerHTML: JSON.stringify(webSiteSchema)
      },
      // GA4 is NOT loaded from the page. GTM-T3RF7MX6 holds a Google tag that
      // already loads G-TV4GGB5LJQ (alongside GT-MK4NKVGK), so a gtag.js snippet
      // here was a second config call for the same measurement ID — a duplicate
      // page_view on every pageview, plus a redundant script. Google Ads
      // (AW-16625950169) likewise fires from inside a container, not the page.
      //
      // The template shipped with G-EP9BQ2J5P8, a different RoosterGrin
      // practice's property. Leaving it would have started measurement in the
      // wrong account; it is gone rather than corrected because the containers
      // own GA4 now.
      {
        // Started at the window load event rather than while the <head> parses.
        // The two containers pull in ~650KB of Google scripts (gtm.js twice, then
        // gtag.js for GA4 and for Google Ads), which on a phone downloaded and ran
        // at the same time as the hero image — the page's LCP element. After load
        // they no longer compete with it. dataLayer and the Consent Mode defaults
        // (cookieconsent above) are still set up front, and anything pushed before
        // GTM arrives is processed in order once it does. The trade-off: a visit
        // that ends before the page finishes loading is not recorded.
        hid: 'gtm',
        type: 'text/javascript',
        innerHTML: `
          window.dataLayer = window.dataLayer || [];
          (function () {
            var started = false;
            function startGtm () {
              if (started) { return; }
              started = true;
              ${GTM_IDS.map(id => `
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','${id}');`).join('')}
            }
            if (document.readyState === 'complete') { startGtm(); } else { window.addEventListener('load', startGtm); }
          })();
        `
      }
    ],
    style: [
      { hid: 'theme-vars', innerHTML: buildThemeRootCss(theme) }
    ],
    __dangerouslyDisableSanitizersByTagID: {
      cookieconsent: ['innerHTML'],
      'theme-vars': ['innerHTML'],
      gtm: ['innerHTML'],
      'ld-practice': ['innerHTML'],
      'ld-website': ['innerHTML']
    }
  }
}
