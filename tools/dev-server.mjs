import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";

const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  // Browsers reject a manifest served under any other type.
  [".webmanifest", "application/manifest+json; charset=utf-8"],
]);

function readPort(args) {
  const flagIndex = args.indexOf("--port");
  const rawPort = flagIndex >= 0 ? args[flagIndex + 1] : "4173";
  const port = Number.parseInt(rawPort, 10);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new RangeError(`Invalid port: ${rawPort}`);
  }

  return port;
}

function isWithinRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function sendText(response, statusCode, text) {
  const body = Buffer.from(text, "utf8");

  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Length": body.length,
    "Content-Type": "text/plain; charset=utf-8",
  });
  response.end(body);
}

const root = path.resolve(process.cwd());
const port = readPort(process.argv.slice(2));

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendText(response, 405, "Method Not Allowed");
    return;
  }

  let pathname;

  try {
    pathname = decodeURIComponent(
      new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`)
        .pathname,
    );
  } catch {
    sendText(response, 400, "Bad Request");
    return;
  }

  const requestedPath = pathname.endsWith("/")
    ? `${pathname}index.html`
    : pathname;
  let filePath = path.resolve(root, `.${requestedPath}`);

  if (!isWithinRoot(root, filePath)) {
    sendText(response, 403, "Forbidden");
    return;
  }

  try {
    const fileStat = await stat(filePath);

    if (fileStat.isDirectory()) {
      filePath = path.join(filePath, "index.html");

      if (!isWithinRoot(root, filePath)) {
        sendText(response, 403, "Forbidden");
        return;
      }
    }

    const finalStat = fileStat.isDirectory() ? await stat(filePath) : fileStat;

    if (!finalStat.isFile()) {
      sendText(response, 404, "Not Found");
      return;
    }

    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Length": finalStat.size,
      "Content-Type":
        MIME_TYPES.get(path.extname(filePath).toLowerCase()) ??
        "application/octet-stream",
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    const stream = createReadStream(filePath);
    stream.on("error", () => {
      if (!response.headersSent) {
        sendText(response, 500, "Internal Server Error");
      } else {
        response.destroy();
      }
    });
    stream.pipe(response);
  } catch (error) {
    if (error && typeof error === "object" && error.code === "ENOENT") {
      sendText(response, 404, "Not Found");
      return;
    }

    sendText(response, 500, "Internal Server Error");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Static preview: http://localhost:${port}`);
});

function closeServer() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", closeServer);
process.on("SIGTERM", closeServer);
