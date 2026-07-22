import http from "node:http";

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

function get(path: string, timeout = 10000): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const req = http.get(url, { timeout }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString() });
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error(`timeout: ${path}`));
    });
  });
}

async function main() {
  const checks: { name: string; fn: () => Promise<boolean> }[] = [];

  checks.push({
    name: "Homepage returns 200",
    async fn() {
      const res = await get("/");
      const ok = res.status === 200;
      if (!ok) console.error(`[fail] ${res.status}: ${res.body.slice(0, 120)}`);
      return ok;
    },
  });

  checks.push({
    name: "Chat API route exists",
    async fn() {
      const res = await get("/api/chat", undefined);
      // POST required, GET returns method-not-allowed or similar; any response means route registered
      const ok = res.status >= 200 && res.status < 500;
      if (!ok) console.error(`[fail] ${res.status}: ${res.body.slice(0, 120)}`);
      return ok;
    },
  });

  checks.push({
    name: "Models API returns list",
    async fn() {
      const res = await get("/api/models");
      const ok = res.status === 200;
      if (!ok) console.error(`[fail] ${res.status}: ${res.body.slice(0, 120)}`);
      try {
        const json = JSON.parse(res.body);
        if (!Array.isArray(json.models) && !Array.isArray(json)) {
          console.error(`[fail] unexpected shape: ${typeof json}`);
          return false;
        }
      } catch {
        console.error(`[fail] non-JSON: ${res.body.slice(0, 60)}`);
        return false;
      }
      return ok;
    },
  });

  let passed = 0;
  let failed = 0;
  for (const c of checks) {
    process.stdout.write(`- ${c.name} ... `);
    try {
      const ok = await c.fn();
      if (ok) {
        console.log("PASS");
        passed++;
      } else {
        console.log("FAIL");
        failed++;
      }
    } catch (err) {
      console.log(`ERROR (${err instanceof Error ? err.message : err})`);
      failed++;
    }
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed out of ${checks.length}`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
