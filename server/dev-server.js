import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");
const DEFAULT_BACKEND = "http://127.0.0.1:3800";
const DEFAULT_PORT = 4173;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export function toBackendUrl(pathname, backendBaseUrl) {
  return new URL(pathname.replace(/^\/proxy/, ""), backendBaseUrl).toString();
}

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

async function serveStatic(rootDir, req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.resolve(rootDir, `.${pathname}`);

  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const body = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": getMimeType(filePath) });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
}

// 代理到后端，二进制透传 body（JSON / 音频 / 图片均安全，不能再用 text()，否则会破坏 mp3 等二进制字节流）
// stripPrefix 传 "/proxy" 时剥掉该前缀；"/uploads/" 这种直连后端的路径不剥
async function proxyRequest(req, res, backendBaseUrl, stripPrefix = "") {
  const url = new URL(req.url, "http://127.0.0.1");
  let pathname = url.pathname;
  if (stripPrefix && pathname.startsWith(stripPrefix)) {
    pathname = pathname.slice(stripPrefix.length) || "/";
  }
  const targetUrl = new URL(`${pathname}${url.search}`, backendBaseUrl).toString();
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const response = await fetch(targetUrl, {
    method: req.method,
    headers: Object.fromEntries(
      Object.entries(req.headers).filter(([key]) => key.toLowerCase() !== "host")
    ),
    body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
  });

  const buf = Buffer.from(await response.arrayBuffer());
  // 透传后端响应头：Content-Range / Accept-Ranges / Content-Length 对 <audio> 的 Range(206) 播放是必需的，
  // 缺了它们浏览器会报 "no supported source"。
  // 剔除 hop-by-hop 头，以及 content-encoding（fetch 已自动解压，body 已是明文，不能再声明）；
  // content-length 用 buf 实际长度，避免与解压后 body 不符。
  const DROP = new Set(["transfer-encoding", "connection", "keep-alive", "content-encoding", "content-length"]);
  const headers = {};
  response.headers.forEach((value, key) => {
    if (!DROP.has(key.toLowerCase())) headers[key] = value;
  });
  headers["Content-Length"] = String(buf.length);
  res.writeHead(response.status, headers);
  res.end(buf);
}

export function createAppServer({
  rootDir = DEFAULT_ROOT,
  backendBaseUrl = DEFAULT_BACKEND,
} = {}) {
  return http.createServer(async (req, res) => {
    try {
      if ((req.url ?? "").startsWith("/proxy/")) {
        await proxyRequest(req, res, backendBaseUrl, "/proxy");
        return;
      }
      // 后端静态资源（上传的音频/图片）直接代理到后端，否则会落到静态文件 404
      if ((req.url ?? "").startsWith("/uploads/")) {
        await proxyRequest(req, res, backendBaseUrl);
        return;
      }

      await serveStatic(rootDir, req, res);
    } catch (error) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          code: 502,
          message: error instanceof Error ? error.message : "Proxy error",
        })
      );
    }
  });
}

if (process.argv[1] === __filename) {
  const server = createAppServer();
  server.listen(DEFAULT_PORT, () => {
    console.log(`zinc-talk-fronted dev server: http://127.0.0.1:${DEFAULT_PORT}`);
  });
}
