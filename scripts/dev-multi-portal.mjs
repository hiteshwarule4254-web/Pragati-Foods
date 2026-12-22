import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const INTERNAL_PORT = Number(process.env.INTERNAL_APP_PORT || 3099);
const CUSTOMER_PORT = Number(process.env.CUSTOMER_PORT || 3000);
const ADMIN_PORT = Number(process.env.ADMIN_PORT || 3001);
const DELIVERY_PORT = Number(process.env.DELIVERY_PORT || 3002);

function isPortFreeOnHost(port, host) {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once("error", () => resolve(false))
      .once("listening", () => tester.close(() => resolve(true)))
      .listen(port, host);
  });
}

async function isPortAvailable(port) {
  const v4 = await isPortFreeOnHost(port, "127.0.0.1");
  const v6 = await isPortFreeOnHost(port, "::1");
  return v4 && v6;
}

async function resolvePort(preferred, fallbackStart) {
  if (await isPortAvailable(preferred)) return preferred;
  for (let p = fallbackStart; p < fallbackStart + 10; p++) {
    if (await isPortAvailable(p)) return p;
  }
  return preferred;
}

function createPortalProxy(surface, listenPort) {
  const server = http.createServer((req, res) => {
    const headers = {
      ...req.headers,
      "x-virat-portal-surface": surface,
      "x-forwarded-host": req.headers.host || `localhost:${listenPort}`,
    };

    const proxyReq = http.request(
      {
        hostname: "127.0.0.1",
        port: INTERNAL_PORT,
        path: req.url,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on("error", (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end(`VIRAT AATA backend starting... (${err.message})`);
    });

    req.pipe(proxyReq, { end: true });
  });

  // Forward WebSocket upgrades cleanly (Next.js HMR)
  server.on("upgrade", (req, socket, head) => {
    const upstream = net.connect(INTERNAL_PORT, "127.0.0.1", () => {
      const reqHeaders = Object.entries({
        ...req.headers,
        "x-virat-portal-surface": surface,
      })
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
        .join("\r\n");

      upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${reqHeaders}\r\n\r\n`);
      if (head && head.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });

    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });

  server.listen(listenPort, "127.0.0.1");
  return server;
}

async function main() {
  const actualCustomerPort = await resolvePort(CUSTOMER_PORT, 3005);
  const actualAdminPort = await resolvePort(ADMIN_PORT, 3011);
  const actualDeliveryPort = await resolvePort(DELIVERY_PORT, 3012);

  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

  const nextProc = spawn(
    process.execPath,
    [nextBin, "dev", "--turbopack", "-p", String(INTERNAL_PORT), "-H", "127.0.0.1"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_PUBLIC_CUSTOMER_URL: `http://localhost:${actualCustomerPort}`,
        NEXT_PUBLIC_ADMIN_URL: `http://localhost:${actualAdminPort}`,
        NEXT_PUBLIC_DELIVERY_URL: `http://localhost:${actualDeliveryPort}`,
      },
    }
  );

  const servers = [
    createPortalProxy("customer", actualCustomerPort),
    createPortalProxy("admin", actualAdminPort),
    createPortalProxy("delivery", actualDeliveryPort),
  ];

  console.log("\n========================================================");
  console.log("  VIRAT AATA — 3-Portal Local Development Environment");
  console.log("========================================================");
  console.log(`  Customer Website       : http://localhost:${actualCustomerPort}`);
  if (actualCustomerPort !== CUSTOMER_PORT) {
    console.log(`    (Note: port ${CUSTOMER_PORT} was occupied by another OS process)`);
  }
  console.log(`  Admin Panel            : http://localhost:${actualAdminPort}`);
  console.log(`  Delivery Worker Panel  : http://localhost:${actualDeliveryPort}`);
  console.log(`  Shared Next Backend    : http://127.0.0.1:${INTERNAL_PORT} (internal)`);
  console.log("========================================================\n");

  const shutdown = () => {
    for (const s of servers) s.close();
    nextProc.kill();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  nextProc.on("exit", (code) => {
    for (const s of servers) s.close();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("Failed to start multi-portal dev environment:", err);
  process.exit(1);
});
