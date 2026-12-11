import { createServer } from "node:http";
import { spawn } from "node:child_process";

const mockApi = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const token = req.headers.authorization?.replace("Bearer ", "");
  const role = token === "TEST-WORKER" ? "worker" :
               token === "TEST-USER" ? "user" : null;

  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };

  if (!role) return send(401, { error: "Invalid test token" });

  if (path === "/api/mcp/me") {
    return send(200, { user: { userId: 1, role } });
  }

  if (path === "/api/mcp/appointments") {
    return send(200, {
      appointments: [{
        id: 101,
        panelId: 22,
        category: "Electrician",
        status: "pending",
        createdAt: "2026-12-11T10:00:00Z",
        problemDescription: "TEST ONLY"
      }]
    });
  }

  if (path === "/api/mcp/score") {
    return send(200, {
      role,
      score: 85,
      reason: "TEST ONLY"
    });
  }

  send(404, { error: "Not found" });
});

await new Promise(resolve =>
  mockApi.listen(3100, "127.0.0.1", resolve)
);

const app = spawn(process.execPath, ["dist/http.js"], {
  env: {
    ...process.env,
    WORLER_API_URL: "http://127.0.0.1:3100",
    PORT: "3101"
  },
  stdio: "inherit"
});

const base = "http://127.0.0.1:3101";

async function request(token, body) {
  const response = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream"
    },
    body: JSON.stringify(body)
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text}`);
  }

  return text ? JSON.parse(text) : {};
}

async function testRole(role, token) {
  const init = await request(token, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "worler-http-test", version: "0.1.0" }
    }
  });

  if (!init.result?.protocolVersion) {
    throw new Error(`${role}: initialization failed`);
  }

  await request(token, {
    jsonrpc: "2.0",
    method: "notifications/initialized"
  });

  const listed = await request(token, {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {}
  });

  const names = listed.result?.tools?.map(tool => tool.name) ?? [];

  if (
    names.length !== 2 ||
    !names.includes("get_my_appointments") ||
    !names.includes("get_my_score")
  ) {
    throw new Error(`${role}: tool discovery failed`);
  }

  console.log(`${role}: HTTP initialization PASSED`);
  console.log(`${role}: HTTP tool discovery PASSED`);

  for (const name of ["get_my_appointments", "get_my_score"]) {
    const result = await request(token, {
      jsonrpc: "2.0",
      id: name,
      method: "tools/call",
      params: { name, arguments: {} }
    });

    if (result.error || result.result?.isError) {
      throw new Error(`${role}: ${name} failed`);
    }

    const data = JSON.parse(result.result.content[0].text);

    if (name === "get_my_appointments") {
      const appointment = data.appointments[0];
      const hasDescription = "problemDescription" in appointment;

      if (hasDescription !== (role === "worker")) {
        throw new Error(`${role}: privacy test failed`);
      }
    } else if (data.role !== role || data.score !== 85) {
      throw new Error(`${role}: score test failed`);
    }

    console.log(`${role}: ${name} PASSED`);
  }
}

try {
  let ready = false;

  for (let i = 0; i < 40; i++) {
    if (app.exitCode !== null) {
      throw new Error("HTTP server exited unexpectedly");
    }

    try {
      const response = await fetch(`${base}/health`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}

    await new Promise(resolve => setTimeout(resolve, 250));
  }

  if (!ready) throw new Error("HTTP server did not start");

  await testRole("user", "TEST-USER");
  await testRole("worker", "TEST-WORKER");

  console.log("\nALL HTTP MCP TESTS PASSED");
} finally {
  app.kill();
  await new Promise(resolve => mockApi.close(resolve));
  }
