/**
 * Google Translate "engine" wrapper.
 *
 * Google's website widget only ships its own <select>, which can't be styled
 * properly. So we load the widget into a HIDDEN container and drive it from our
 * own dropdown (components/Translate.jsx):
 *
 *   our dropdown ──setLanguage('ta')──► hidden <select class="goog-te-combo">
 *                                         value = 'ta' + 'change' event
 *                                       ──► Google translates the page
 *
 * Google remembers the choice in the `googtrans` cookie (e.g. "/en/ta") and
 * re-applies it on every page load, so we read that cookie to know the current
 * language.
 */

const SCRIPT_ID = 'google-translate-script'
const CONTAINER_ID = 'google_translate_element'
const PAGE_LANGUAGE = 'en'

let enginePromise = null

/**
 * Load Google's script exactly once per page (the Header mounts on every route,
 * and React StrictMode runs effects twice in development).
 * Resolves with Google's hidden <select> once it exists.
 */
export function loadTranslateEngine(languageCodes) {
  if (enginePromise) return enginePromise

  patchDomForTranslation()

  enginePromise = new Promise((resolve, reject) => {
    let container = document.getElementById(CONTAINER_ID)
    if (!container) {
      container = document.createElement('div')
      container.id = CONTAINER_ID
      container.setAttribute('aria-hidden', 'true')
      document.body.appendChild(container)
    }

    window.googleTranslateElementInit = () => {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: PAGE_LANGUAGE,
          includedLanguages: languageCodes.filter((c) => c !== PAGE_LANGUAGE).join(','),
          autoDisplay: false,
        },
        CONTAINER_ID,
      )
      waitFor(() => document.querySelector('select.goog-te-combo')).then(resolve, reject)
    }

    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script')
      script.id = SCRIPT_ID
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
      script.async = true
      script.onerror = () => {
        enginePromise = null // allow a retry later (e.g. user was offline)
        script.remove()
        reject(new Error('Google Translate could not be loaded'))
      }
      document.head.appendChild(script)
    }
  })
  return enginePromise
}

/** Current language code from Google's cookie ("/en/ta" → "ta"), default "en". */
export function getCurrentLanguage() {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/)
  if (!match) return PAGE_LANGUAGE
  const code = decodeURIComponent(match[1]).split('/').pop()
  return code || PAGE_LANGUAGE
}

/** Translate the page into `code`. English restores the original page. */
export async function setLanguage(code) {
  if (code === PAGE_LANGUAGE) {
    // Google has no reliable "show original" API for the hidden widget:
    // clearing its cookie and reloading is the clean way back.
    clearGoogleCookie()
    window.location.reload()
    return
  }
  const combo = await enginePromise
  if (!combo) throw new Error('Translate engine not loaded')
  combo.value = code
  combo.dispatchEvent(new Event('change'))
}

function clearGoogleCookie() {
  const expired = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  const host = window.location.hostname
  document.cookie = expired
  document.cookie = `${expired}; domain=${host}`
  document.cookie = `${expired}; domain=.${host}`
}

function waitFor(check, timeoutMs = 15000, intervalMs = 100) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const tick = () => {
      const found = check()
      if (found) return resolve(found)
      if (Date.now() - started > timeoutMs) return reject(new Error('Timed out waiting for Google Translate'))
      setTimeout(tick, intervalMs)
    }
    tick()
  })
}

/**
 * Google Translate replaces text nodes with <font> elements behind React's back.
 * When React later removes or moves one of those original nodes it crashes with
 * "Failed to execute 'removeChild' on 'Node'" (facebook/react#11538). This
 * well-known guard makes those two DOM calls ignore nodes that have already
 * been moved by Google instead of throwing.
 */
function patchDomForTranslation() {
  if (typeof Node !== 'function' || Node.prototype.__translatePatched) return
  const originalRemoveChild = Node.prototype.removeChild
  Node.prototype.removeChild = function (child) {
    if (child.parentNode !== this) return child
    return originalRemoveChild.apply(this, arguments)
  }
  const originalInsertBefore = Node.prototype.insertBefore
  Node.prototype.insertBefore = function (newNode, referenceNode) {
    if (referenceNode && referenceNode.parentNode !== this) return newNode
    return originalInsertBefore.apply(this, arguments)
  }
  Node.prototype.__translatePatched = true
}
