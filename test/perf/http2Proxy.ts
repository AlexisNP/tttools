import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { request } from "node:http"
import { createSecureServer } from "node:http2"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createGzip } from "node:zlib"

function certificate() {
  const folder = mkdtempSync(join(tmpdir(), "perf-"))
  const [key, cert] = [join(folder, "key.pem"), join(folder, "cert.pem")]
  try {
    execFileSync(
      "openssl",
      ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost"]
        .concat("-keyout", key)
        .concat("-out", cert),
      { stdio: "ignore" }
    )
    return { key: readFileSync(key), cert: readFileSync(cert) }
  } finally {
    rmSync(folder, { recursive: true })
  }
}

export async function startHttp2Proxy(target: string) {
  const server = createSecureServer({ ...certificate(), allowHTTP1: true }, (req, res) => {
    const headers = Object.fromEntries(
      Object.entries(req.headers).filter(([name]) => !name.startsWith(":"))
    )
    const upstream = request(
      new URL(req.url, target),
      { method: req.method, headers: { ...headers, host: new URL(target).host } },
      (answer) => {
        const { connection, "transfer-encoding": _, "keep-alive": __, ...kept } = answer.headers
        const gzip =
          !kept["content-encoding"] &&
          /text|json|javascript|svg/.test(kept["content-type"] ?? "") &&
          String(headers["accept-encoding"]).includes("gzip")
        if (gzip) {
          delete kept["content-length"]
          kept["content-encoding"] = "gzip"
        }
        res.writeHead(answer.statusCode ?? 502, kept)
        if (gzip) answer.pipe(createGzip()).pipe(res)
        else answer.pipe(res)
      }
    )
    upstream.on("error", () => res.writeHead(502).end())
    req.pipe(upstream)
  })

  await new Promise<void>((resolve) => server.listen(0, resolve))
  return {
    origin: `https://localhost:${(server.address() as AddressInfo).port}`,
    stop: () => server.close()
  }
}
