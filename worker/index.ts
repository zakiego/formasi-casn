// Sits in front of the static assets. Most pages are prerendered with their own
// head and share image, so they pass straight through. A page whose query
// changes what it shows (?f=, ?q=, ?jurusan=, ?t=), or a major page the
// prerender skips, gets its title, description and image from the share server
// on the Mac mini (server/index.ts). If that server is slow or down, the page is
// served as it is, so the site never waits on it for more than a moment.
import { needsShareServer } from "../src/lib/meta"

type ShareMeta = { title: string; description: string; url: string; canonical: string; image: string; imageAlt: string }

const META_TIMEOUT_MS = 1500

async function shareMeta(server: string, url: URL): Promise<ShareMeta | null> {
  try {
    const res = await fetch(`${server}/meta?url=${encodeURIComponent(url.pathname + url.search)}`, {
      signal: AbortSignal.timeout(META_TIMEOUT_MS),
      cf: { cacheEverything: true, cacheTtl: 3600 },
    })
    return res.ok ? await res.json<ShareMeta>() : null
  } catch {
    return null
  }
}

const setContent = (value: string) => ({ element: (el: Element) => void el.setAttribute("content", value) })

function rewrite(page: Response, meta: ShareMeta) {
  return new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(meta.title) })
    .on('meta[name="description"]', setContent(meta.description))
    .on('link[rel="canonical"]', { element: (el) => void el.setAttribute("href", meta.canonical) })
    .on('meta[property="og:title"]', setContent(meta.title))
    .on('meta[property="og:description"]', setContent(meta.description))
    .on('meta[property="og:url"]', setContent(meta.url))
    .on('meta[property="og:image"]', setContent(meta.image))
    .on('meta[property="og:image:alt"]', setContent(meta.imageAlt))
    .on('meta[name="twitter:title"]', setContent(meta.title))
    .on('meta[name="twitter:description"]', setContent(meta.description))
    .on('meta[name="twitter:image"]', setContent(meta.image))
    .transform(page)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const isPage = request.method === "GET" && !/\.[a-z0-9]+$/i.test(url.pathname)
    if (!isPage || !needsShareServer(url.pathname, url.searchParams)) return env.ASSETS.fetch(request)

    const [page, meta] = await Promise.all([env.ASSETS.fetch(request), shareMeta(env.SHARE_SERVER, url)])
    if (!meta || !page.ok || !page.headers.get("content-type")?.includes("text/html")) return page
    return rewrite(page, meta)
  },
} satisfies ExportedHandler<Env>
