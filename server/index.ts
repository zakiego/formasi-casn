// The share server at casn-og.zakiego.com, self-hosted on the Mac mini.
// Links with a query (?f=, ?q=, ?jurusan=, ?t=) can't be prerendered, so the
// Worker in worker/index.ts asks this server for their title, description and
// image, and this server draws the image. Drawing takes about 100 ms of CPU,
// past the Workers Free limit, which is why it runs here.
//
//   GET /health                       ok once the data is loaded
//   GET /meta?url=/cari?q=perawat     JSON for the Worker to put in the page head
//   GET /og/cari.png?q=perawat        the 1200x630 card (same path as the prebuilt one)
import { createServer } from "node:http"

import { renderOg } from "../scripts/og.ts"
import { decodeDataset, type Dataset, type RawDataset } from "../src/lib/formasi.ts"
import { bareTitle, ORIGIN, shareImageUrl, shareQuery } from "../src/lib/meta.ts"
import { parse } from "../src/lib/router.ts"
import { shareFor } from "../src/lib/share.ts"

const PORT = Number(process.env.PORT ?? 3000)
const HOST = process.env.HOST ?? "127.0.0.1"
const DATA_URL = process.env.DATA_URL ?? `${ORIGIN}/formasi.json`
const REFRESH_MS = 30 * 60_000

let data: Dataset | null = null
let etag = ""

async function refresh() {
  try {
    const res = await fetch(DATA_URL, { headers: etag ? { "If-None-Match": etag } : {} })
    if (res.status === 304) return
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    data = decodeDataset((await res.json()) as RawDataset)
    etag = res.headers.get("etag") ?? ""
    console.log(`data: ${data.rows.length} rows from ${DATA_URL}`)
  } catch (err) {
    console.error(`data: refresh failed, keeping the last copy: ${(err as Error).message}`)
  }
}

const json = (body: unknown) => JSON.stringify(body)

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost")
  const send = (status: number, type: string, body: string | Buffer, cache = "no-store") => {
    res.writeHead(status, { "Content-Type": type, "Cache-Control": cache })
    res.end(req.method === "HEAD" ? undefined : body)
  }
  if (req.method !== "GET" && req.method !== "HEAD") return send(405, "text/plain", "method not allowed")
  if (url.pathname === "/health") return data ? send(200, "text/plain", "ok") : send(503, "text/plain", "loading")
  if (!data) return send(503, "text/plain", "loading")

  try {
    if (url.pathname === "/meta") {
      const route = parse(url.searchParams.get("url") ?? "/")
      const share = shareFor(data, route)
      const q = shareQuery(share.meta.path, route.query)
      return send(
        200,
        "application/json",
        json({
          title: share.title,
          description: share.description,
          url: ORIGIN + share.meta.path + (q ? `?${q}` : ""),
          canonical: ORIGIN + share.meta.path,
          image: shareImageUrl(share.meta.path, route.query),
          imageAlt: bareTitle(share.title),
        }),
        "public, max-age=3600"
      )
    }

    const page = url.pathname.match(/^\/og(\/.*)\.png$/)
    if (page) {
      const path = page[1] === "/index" ? "/" : page[1]
      const route = parse(`${path}?${shareQuery(path, url.searchParams)}`)
      const png = await renderOg(shareFor(data, route).card)
      return send(200, "image/png", png, "public, max-age=86400, s-maxage=604800")
    }

    return send(404, "text/plain", "not found")
  } catch (err) {
    console.error(`${url.pathname}${url.search}: ${(err as Error).stack}`)
    return send(500, "text/plain", "error")
  }
})

await refresh()
setInterval(refresh, REFRESH_MS).unref()
server.listen(PORT, HOST, () => console.log(`share server on http://${HOST}:${PORT}`))
