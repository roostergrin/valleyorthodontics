// Loads the local content mirrors in data/.
//
// The large ones — pages.json (~580KB) and posts.json (~270KB), every page and
// post on the site — are only needed where a page is rendered: on the server
// during `nuxt generate`, and anywhere in dev. In the generated site each route's
// asyncData/fetch results already ship in that route's own payload.js, so the
// browser never reads these files.
//
// They used to be loaded with require(`../data/${type}.json`). A template
// require makes webpack bundle every file in data/, so the whole site's content
// was in the main client bundle (~1MB, ~170KB gzipped) that every visitor
// downloaded and parsed before the page became interactive.
//
// The `!process.client || process.dev` test is replaced with a constant at build
// time (process.client/process.dev come from Nuxt's DefinePlugin), so the
// production client build drops the require — and the JSON — entirely. In Jest,
// where neither is defined, the data still loads.
export const loadLocalData = (type) => {
  switch (type) {
    case 'pages':
      return (!process.client || process.dev) ? require('../data/pages.json') : null
    case 'posts':
      return (!process.client || process.dev) ? require('../data/posts.json') : null
    // Small, and read by client-side code (navigation, buttons, forms).
    case 'globalData':
      return require('../data/globalData.json')
    case 'forms':
      return require('../data/forms.json')
    case 'theme':
      return require('../data/theme.json')
    default:
      throw new Error(`Unknown local data file: data/${type}.json`)
  }
}
