import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const indexFile = resolve(webRoot, "index.html");
const port = Number(process.env.WEB_PORT);
const host = process.env.HOST;
const backendHost = process.env.BACKEND_PUBLIC_HOST;
const backendPort = Number(process.env.BACKEND_PORT);
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

if (!Number.isInteger(port) || port < 1 || port > 65535 || !host) {
  throw new Error("HOST and a valid WEB_PORT must be set");
}
if (!backendHost || !Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65535) {
  throw new Error("BACKEND_PUBLIC_HOST and a valid BACKEND_PORT must be set");
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end("ok");
    return;
  }
  if (req.url === "/config.js") {
    const config = `window.__APP_CONFIG__ = ${JSON.stringify({
      apiUrl: `http://${backendHost}:${backendPort}`
    })};`;
    res.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": Buffer.byteLength(config),
      "Content-Type": "text/javascript; charset=utf-8"
    });
    if (req.method === "HEAD") {
      res.end();
    } else {
      res.end(config);
    }
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }

  const requestedFile = resolve(webRoot, `.${pathname}`);
  if (requestedFile !== webRoot && !requestedFile.startsWith(`${webRoot}${sep}`)) {
    res.writeHead(400).end();
    return;
  }

  let file = requestedFile;
  let fileInfo;
  try {
    fileInfo = await stat(file);
    if (!fileInfo.isFile()) {
      if (extname(pathname)) {
        res.writeHead(404).end();
        return;
      }
      file = indexFile;
      fileInfo = await stat(file);
    }
  } catch (error) {
    if (extname(pathname)) {
      res.writeHead(404).end();
      return;
    }
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") {
      console.error("Could not read frontend file:", error);
      res.writeHead(500).end();
      return;
    }
    file = indexFile;
    try {
      fileInfo = await stat(file);
    } catch (indexError) {
      console.error("Could not read frontend index:", indexError);
      res.writeHead(500).end();
      return;
    }
  }

  res.writeHead(200, {
    "Content-Length": fileInfo.size,
    "Content-Type": contentTypes[extname(file)] || "application/octet-stream"
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    createReadStream(file).pipe(res);
  }
});

server.listen(port, host, () => {
  console.log(`Notes frontend listening on port ${port}`);
});
