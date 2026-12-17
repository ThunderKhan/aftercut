import { createServer } from "node:http";
import process from "node:process";
import next from "next";

const port = 3002;
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const host = "localhost";
let handler;
process.env.AFTERCUT_BYOK_BOUND_PID = "";
process.env.NEXT_TELEMETRY_DISABLED = "1";

const server = createServer((req, res) => {
  if (!loopback.has(req.socket.localAddress) || !loopback.has(req.socket.remoteAddress) ||
      req.headers.host !== "localhost:3002" ||
      Object.keys(req.headers).some(name => name === "forwarded" || name.startsWith("x-forwarded-"))) {
    res.writeHead(403, { "Cache-Control": "no-store" }).end();
    return;
  }
  if (!handler) {
    res.writeHead(503, { "Cache-Control": "no-store" }).end();
    return;
  }
  void handler(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500, { "Cache-Control": "no-store" });
    res.end();
  });
});
server.headersTimeout = 5_000;
server.requestTimeout = 10_000;
server.on("error", () => {
  console.error("Aftercut could not bind the local BYOK runner to localhost:3002.");
  process.exitCode = 1;
});

server.listen({ host, port }, () => {
  const bound = server.address();
  if (!bound || typeof bound === "string" || !loopback.has(bound.address) || bound.port !== port) {
    server.close();
    process.exitCode = 1;
    return;
  }
  process.env.AFTERCUT_BYOK_BOUND_PID = String(process.pid);
  const app = next({ dev: true, hostname: host, port, httpServer: server });
  void app.prepare().then(() => {
    handler = app.getRequestHandler();
    console.log("Aftercut is ready at http://localhost:3002/studio/generate");
  }).catch(() => {
    console.error("Aftercut could not start the local BYOK runner.");
    server.close();
    process.exitCode = 1;
  });
});
