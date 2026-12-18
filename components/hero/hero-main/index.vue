<template lang="pug" src="./index.pug"></template>

<script>
import BlockButton from '~/components/block/block-button'

export default {
  components: {
    BlockButton
  },
  props: {
    props: {
      type: Object,
      default: () => ({})
    }
  },
  data: () => ({
    // false until playback actually starts: the video is not fetched during the
    // initial render, so a pause control would be lying about the state.
    videoPlaying: false,
    videoSrc: null,
    mediaReady: false,
    options: {
      root: null,
      rootMargin: '0px',
      threshold: [ 0.01 ]
    }
  }),
  computed: {
    // Computed rather than assigned in mounted(): the hero is the LCP element on
    // every page, and binding these after hydration kept it out of the static
    // HTML entirely.
    imgSrc () {
      return this.props.image.src || null
    },
    webpSrc () {
      return this.props.image.webp || null
    },
    // On a portrait phone the hero shows a full-height, horizontally centered
    // slice of a 3:2 landscape image, so most of a 1920x1280 download was cropped
    // away (the hero image is the LCP element on most pages). ImageKit can cut that
    // same slice server-side: a chained transform crops the existing transform's
    // output to 3:4 around its center. The crop has the image's full height and is
    // wider than the hero on any viewport the media query matches (13:24, with the
    // hero 70-100vh tall), so object-fit: cover frames it exactly as before.
    // Only for ImageKit URLs framed at the default center; anything positioned
    // elsewhere keeps the original file.
    mobileSrcset () {
      const image = this.props.image || {}
      const source = image.webp || image.src || ''
      const match = source.match(/^(https:\/\/ik\.imagekit\.io\/[^/]+\/)tr:([^/]+)\/(.+)$/)
      if (!match) {
        return null
      }
      const position = String(image.objectPosition || '').trim()
      if (image.mobileObjectPosition || this.hasHeaderOffset || (position && !/^(center|50%)( (center|50%))?$/.test(position))) {
        return null
      }
      const params = match[2].split(',')
      const width = Number((params.find(param => /^w-\d+$/.test(param)) || '').slice(2))
      const height = Number((params.find(param => /^h-\d+$/.test(param)) || '').slice(2))
      if (!width || !height || width <= height) {
        return null
      }
      const base = params.filter(param => !/^(f|q)-/.test(param)).join(',')
      const fullHeightWidth = Math.round(height * 3 / 4)
      return [480, 720, 960]
        .filter(cropWidth => cropWidth <= fullHeightWidth)
        .map(cropWidth => `${match[1]}tr:${base}:w-${cropWidth},h-${Math.round(cropWidth * 4 / 3)},f-webp,q-auto/${match[3]} ${cropWidth}w`)
        .join(', ') || null
    },
    routeSlug () {
      return this.$route.path.replace(/^\/|\/$/g, '')
    },
    hasHeaderOffset () {
      return [
        'meet-the-team',
        'meet-dr-rocha',
        'what-sets-us-apart'
      ].includes(this.routeSlug)
    },
    heroClasses () {
      return {
        'hero-main--no-image': !this.props.image.src && !this.props.video.src,
        'hero-main--small-height': this.props.small,
        'hero-main--inner-page': this.$route.path !== '/',
        'hero-main--braces-page': this.routeSlug === 'braces',
        'hero-main--iconix-page': this.routeSlug === 'iconix-champagne-gold-braces',
        'hero-main--left-content': this.props.left_content,
        'hero-main--header-offset': this.hasHeaderOffset
      }
    },
    imageStyles () {
      return {
        objectPosition: this.props.image.objectPosition || (this.hasHeaderOffset ? 'center top' : null),
        '--hero-mobile-object-position': this.props.image.mobileObjectPosition || null
      }
    }
  },
  mounted () {
    if (this.$refs.image) {
      this.loadImage()
    }
    if (this.props.media_type === 'video') {
      // Reveal on the poster, not on the video. This used to wait for
      // 'loadeddata' with a 3s fallback, and because the page sits at opacity 0
      // until VIEW_SITE is dispatched — and LCP ignores zero-opacity elements —
      // a slow connection meant a guaranteed 3s LCP on the homepage.
      this.handleMediaReady()
      this.queueVideoLoad()
    }
    if (!this.$refs.video && !this.props.image.src) {
      if (!this.$store.state.siteLoaded) {
        this.$store.dispatch('VIEW_SITE', true)
      }
    }
  },
  methods: {
    // The hero video is decorative and large. Fetching it after the page has
    // painted keeps it from competing with the CSS, fonts and hero poster.
    isSmallScreen () {
      return !!(window.matchMedia && window.matchMedia('(max-width: 1024px)').matches)
    },
    // Phones and tablets get a much smaller cut of the same clip. Once the
    // <video> mounts it becomes the LCP element and does not finish painting
    // until the file has arrived, so on a throttled connection the full 7.5MB
    // file put LCP at 10.4s; the mobile cut is under 1MB.
    videoSourceUrl () {
      const video = this.props.video || {}
      if (this.isSmallScreen() && video.src_mobile) {
        return video.src_mobile
      }
      return video.src
    },
    // The video is decorative, so it is skipped outright where movement is
    // unwanted or bandwidth is metered. The poster stays in place: nothing is
    // lost but the movement.
    shouldSkipVideo () {
      const media = window.matchMedia
      if (media && media('(prefers-reduced-motion: reduce)').matches) {
        return true
      }
      // No mobile-sized cut available, so a small screen would have to download
      // the full-size file.
      if (this.isSmallScreen() && !(this.props.video || {}).src_mobile) {
        return true
      }
      const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
      if (connection) {
        if (connection.saveData) {
          return true
        }
        if (['slow-2g', '2g', '3g'].includes(connection.effectiveType)) {
          return true
        }
      }
      return false
    },
    queueVideoLoad () {
      if (this.shouldSkipVideo()) {
        return
      }

      const start = () => {
        this.videoSrc = this.videoSourceUrl()
        this.$nextTick(() => {
          const video = this.$refs.video
          if (!video) {
            return
          }
          const played = video.play()
          if (played && typeof played.then === 'function') {
            played.then(() => { this.videoPlaying = true }).catch(() => { this.videoPlaying = false })
          } else {
            this.videoPlaying = true
          }
        })
      }

      if (window.requestIdleCallback) {
        window.requestIdleCallback(start, { timeout: 2500 })
      } else {
        window.setTimeout(start, 1200)
      }
    },
    loadImage () {
      // The <img> is already in the document; just wait for it to decode.
      // Queried by tag rather than by child index — the previous
      // children[1] lookup broke whenever a <source> was added or removed.
      const image = this.$refs.image.querySelector('img')
      if (!image) {
        this.handleMediaReady()
        return
      }
      if (image.complete) {
        this.handleMediaReady()
        return
      }
      image.addEventListener('load', this.handleMediaReady, { once: true })
      image.addEventListener('error', this.handleMediaReady, { once: true })
    },
    playVideo () {
      // Covers the case where a visitor hits play before the deferred load ran.
      if (!this.videoSrc) {
        this.videoSrc = this.videoSourceUrl()
      }
      this.$nextTick(() => {
        this.$refs.video.play()
        this.videoPlaying = true
      })
    },
    pauseVideo () {
      if (this.$refs.video) {
        this.$refs.video.pause()
      }
      this.videoPlaying = false
    },
    handleCtaClick () {
      // Navigate to contact page with form hash
      if (this.props.button.path && this.props.button.hash) {
        this.$router.push(this.props.button.path + this.props.button.hash)
      } else if (this.props.button.path) {
        this.$router.push(this.props.button.path)
      }
    },
    handleMediaReady () {
      if (this.mediaReady) {
        return
      }
      this.mediaReady = true
      if (!this.$store.state.siteLoaded) {
        this.$store.dispatch('VIEW_SITE', true)
      }
    }
  }
}
</script>

<style lang="sass" src="./index.sass"></style>
