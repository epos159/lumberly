const SITE = 'https://lumberly.poschventures.com'

export type PageSeoKey = 'framing' | 'siding' | 'beta'

interface PageSeo {
  title: string
  description: string
  path: string
  robots?: string
}

const PAGES: Record<PageSeoKey, PageSeo> = {
  framing: {
    title: 'Free Lumber Takeoff Calculator | Framing Material List – Lumberly',
    description:
      'Free lumber takeoff calculator for quick framing estimates. Build a floor, wall, roof, and sheathing material list you can send to a lumber yard for pricing.',
    path: '/',
    robots: 'index,follow',
  },
  siding: {
    title: 'Free Siding Takeoff Calculator | Squares & Trim – Lumberly',
    description:
      'Free siding takeoff calculator for vinyl and fiber cement. Estimate squares, openings deducted, J-channel, and corner posts for faster yard pricing.',
    path: '/siding',
    robots: 'index,follow',
  },
  beta: {
    title: 'Advanced Framing Takeoff (Beta) – Lumberly',
    description:
      'Beta tool for L-shapes, garage wings, and partial second floors. Enter measured area and lineal feet for complex addition framing takeoffs.',
    path: '/beta',
    robots: 'noindex,nofollow',
  },
}

function setMetaName(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('name', name)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setMetaProperty(property: string, content: string) {
  let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('property', property)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/** Update document head for the current Lumberly tool page (SPA). */
export function applyPageSeo(key: PageSeoKey) {
  const page = PAGES[key]
  const url = `${SITE}${page.path === '/' ? '/' : page.path}`
  const ogImage = `${SITE}/lumberly.png`

  document.title = page.title
  setMetaName('description', page.description)
  setMetaName('robots', page.robots ?? 'index,follow')
  setCanonical(url)

  setMetaProperty('og:title', page.title)
  setMetaProperty('og:description', page.description)
  setMetaProperty('og:url', url)
  setMetaProperty('og:image', ogImage)

  setMetaName('twitter:title', page.title)
  setMetaName('twitter:description', page.description)
  setMetaName('twitter:image', ogImage)
}

export function seoKeyFromPath(pathname: string): PageSeoKey {
  if (pathname.startsWith('/siding')) return 'siding'
  if (pathname.startsWith('/beta')) return 'beta'
  return 'framing'
}
