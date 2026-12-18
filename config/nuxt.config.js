import fs from 'fs'
import path from 'path'
import { expandCdnTokens } from '../resources/cdn'
import { siteHead } from './head.config.js'
import buildConfig from './build.config.js'
import { siteMap, setRobots } from './seo.config'
import { getLocalBlogRoutes, getLocalDynamicRoutes } from './routes.config'
import 'core-js/features/array/at'

// Load theme.json using absolute path from project root
const themeFile = path.join(process.cwd(), 'data', 'theme.json')
// Expanded here too: this raw read bypasses getThemeJSON(), and theme.favicon_url
// feeds siteHead() — an unexpanded {{cdn}} token would ship literally into <head>.
const theme = expandCdnTokens(JSON.parse(fs.readFileSync(themeFile, 'utf8')))
const getHomeMeta = () => {
  const pagesFile = path.join(process.cwd(), 'data', 'pages.json')
  const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8'))
  const seo = expandCdnTokens(pages.Home.find(section => section.seo).seo)

  return {
    title: 'home',
    seo
  }
}

// Extract Google Fonts from theme.json typography
const systemFonts = ['helvetica', 'arial', 'sans-serif', 'serif', 'monospace', 'georgia']
const typography = (theme.default && theme.default.typography) || []
// Families self-hosted by scripts/fetch-fonts.js (static/fonts + styles/static/
// fonts.css). Those are served from this origin; only a family missing from the
// manifest — e.g. right after a theme font change — still goes to Google Fonts.
const fontManifestFile = path.join(process.cwd(), 'static', 'fonts', 'manifest.json')
const selfHostedFonts = fs.existsSync(fontManifestFile)
  ? JSON.parse(fs.readFileSync(fontManifestFile, 'utf8')).families.map(font => font.toLowerCase())
  : []
const googleFonts = typography
  .flatMap(entry => (entry.font.match(/'([^']+)'/g) || []))
  .map(font => font.replace(/'/g, ''))
  .filter(font => !systemFonts.includes(font.toLowerCase()))
  .filter(font => !selfHostedFonts.includes(font.toLowerCase()))
  .map(font => `${font.replace(/\s+/g, '+')}:400,600,700`)

// The heading font's latin file is preloaded: the hero heading can be the LCP
// element, and with font-display: swap it would otherwise repaint (and re-time
// LCP) when the font arrives. Only the one file — preloading every font competes
// with the hero image for bandwidth.
const fontSlug = font => font.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const titleFont = ((typography.find(entry => entry.label === 'font-title') || {}).font || '')
  .match(/'([^']+)'/)
const preloadFonts = titleFont && selfHostedFonts.includes(titleFont[1].toLowerCase())
  ? [`/fonts/${fontSlug(titleFont[1])}-latin.woff2`]
  : []

// Add display=swap to last font for better loading performance
if (googleFonts.length > 0) {
  googleFonts[googleFonts.length - 1] += '&display=swap'
}

// Nuxt 2 catches errors thrown inside a component's fetch() (the layout,
// navigation and block-button load forms, posts and global data there) and
// still renders the page. While generating, turn any server-side fetch() error
// into a route error so `--fail-on-error` stops the build instead of deploying
// a page without that data (ticket 102940).
let generating = false
const failOnFetchErrors = (renderContext) => {
  if (!generating || renderContext.nuxt.error) { return }
  const failed = Object.entries(renderContext.nuxt.fetch || {})
    .filter(([, state]) => state && state._error)
  if (failed.length) {
    const [key, state] = failed[0]
    renderContext.nuxt.error = {
      statusCode: 500,
      message: `fetch() ${key} failed: ${state._error.message || state._error}`
    }
  }
}

export default () => {
  const meta = getHomeMeta()
  return {
    server: {
      port: 8081,
      host: '0.0.0.0'
    },
    target: 'static',
    // Modern browsers get a separate ES2017+ build (<script type="module">)
    // without the core-js polyfills and transpiled syntax; older ones still get
    // the legacy bundle via nomodule.
    modern: 'client',
    render: {
      // Nuxt put a <link rel="preload"> for every script and the route payload at
      // the top of <head>. The scripts are deferred at the end of <body> anyway,
      // so the hints only moved ~400KB of JavaScript ahead of the hero image and
      // the first paint on a slow connection. Also drops the per-route
      // prefetch hints; <nuxt-link> still prefetches pages in view when idle.
      resourceHints: false
    },
    generate: {
      concurrency: 5,
      // Built entirely from the local data/ mirror. The live WordPress API is
      // deliberately not consulted: it is hosted on the domain this site
      // replaces, so it disappears at cutover.
      routes () {
        return [...new Set([...getLocalDynamicRoutes(), ...getLocalBlogRoutes()])]
      },
      // Dev-only tooling: kept for `npm run dev`, never shipped. /style-guide
      // also calls the live WordPress API, which will not exist post-cutover.
      //
      // /blog is a middleware-only redirect to /blog/page/1, and it reached the
      // build from two independent sources that each need blocking: pages/blog/
      // index.vue, filtered here, and the `blog` key in pages.json, filtered by
      // dataOnlyPageKeys in routes.config.js. This list alone is not enough —
      // routes() results are merged in by decorateWithPayloads after this filter
      // runs. Excluded rather than deleting the page component, so client-side
      // navigation to /blog still redirects. Anchored so /blog/page/N and
      // /blog/<slug> still generate.
      exclude: [/^\/style-guide/, /^\/blog\/?$/]
    },
    hooks: {
      'generate:before' () {
        generating = true
      },
      'vue-renderer:ssr:context': failOnFetchErrors,
      // Nuxt's scripts are deferred and only hydrate a page that is already fully
      // rendered in the HTML, but Chrome still fetches module scripts (and the
      // route's state/payload) at High priority — alongside, and competing with,
      // the hero image and fonts on a slow connection. fetchpriority="low" lets the
      // LCP image and the fonts go first; the scripts still start straight away.
      'generate:page' (page) {
        page.html = page.html.replace(
          /<script(?![^>]*fetchpriority)([^>]*\ssrc="\/_nuxt\/[^"]+"[^>]*)>/g,
          '<script fetchpriority="low"$1>'
        )
      }
    },
    head: siteHead(meta, theme, { googleFonts: googleFonts.length > 0, preloadFonts }),
    globalName: 'globalContent',
    loading: { color: '#fff' },
    components: {
      dirs: [
        '~/components',
        '~/components/custom',
        '~/components/block'
      ]
    },
    polyfill: {
      features: [
        {
          require: 'intersection-observer',
          detect: () => 'IntersectionObserver' in window
        }
      ]
    },
    plugins: [
      '~/resources/components',
      '~/resources/mixins',
      '~/resources/vendors.js',
      {
        src: '~/resources/vendors.client.js',
        mode: 'client'
      },
      {
        src: '~/resources/userway.js',
        mode: 'client'
      }
    ],
    modules: [
      '@nuxtjs/axios',
      '@nuxtjs/style-resources',
      ...(googleFonts.length > 0 ? ['nuxt-webfontloader'] : []),
      '@nuxtjs/robots',
      '@nuxtjs/sitemap',
      'nuxt-polyfill'
    ],
    // Analytics is GA4 loaded directly in config/head.config.js. @nuxtjs/gtm was
    // registered here with its config commented out (and a template-default
    // container id), so it shipped a module with no container — removed rather
    // than run two tag systems.
    robots: setRobots,
    sitemap: siteMap,
    css: [
      ...(selfHostedFonts.length > 0 ? ['~/styles/static/fonts.css'] : []),
      { src: '~/styles/static/normalize.sass', lang: 'sass' },
      { src: '~/styles/index.sass', lang: 'sass' }
    ],
    styleResources: {
      sass: [
        '~/styles/base/*.sass',
        '~/styles/utilities/*.sass',
        '~/styles/grid/*.sass'
      ]
    },
    stylelint: {
      files: [
        'styles/*.sass',
        'styles/**/*.sass',
        'components/**/*.sass',
        'components/**/**/*.sass'
      ]
    },
    ...(googleFonts.length > 0 && {
      webfontloader: {
        google: {
          families: googleFonts
        }
      }
    }),
    buildModules: [
      '@nuxtjs/eslint-module',
      '@nuxtjs/stylelint-module',
      'nuxt-gsap-module'
    ],
    gsap: {
      extraPlugins: {
        scrollTrigger: true
      },
      clubPlugins: {
        customEase: true,
        splitText: true
      },
      extraEases: {
        customEase: true
      }
    },
    vue: {
      config: {
        productionTip: false
      }
    },
    build: buildConfig
  }
}
