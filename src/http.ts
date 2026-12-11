import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from
  "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { config } from "./config.js";
import { registerAppointmentTools } from "./tools/appointments.js";
import { registerScoreTools } from "./tools/scores.js";
import type { AuthenticatedMcpUser } from "./types/api.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "worler-mcp" });
});

app.all("/mcp", async (req, res) => {
  try {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Bearer token required." });
    }

    const token = authorization.slice(7).trim();
    if (!token) {
  return res.status(401).json({ error: "Bearer token required." });
    }

    const authResponse = await fetch(
      `${config.worlerApiUrl}/api/mcp/me`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!authResponse.ok) {
      return res.status(401).json({ error: "Invalid or expired token." });
    }

    const data = await authResponse.json() as {
      user: AuthenticatedMcpUser;
    };

    const user = data.user;

    if (
      !user ||
      !Number.isSafeInteger(user.userId) ||
      user.userId <= 0 ||
      !["user", "worker"].includes(user.role)
    ) {
      return res.status(401).json({ error: "Invalid account." });
    }

    const getSession = async () => ({
      user,
      accessToken: token
    });

    const server = new McpServer({
      name: "worler-mcp",
      version: "0.1.0"
    });

    registerAppointmentTools(server, getSession);
    registerScoreTools(server, getSession);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    res.on("close", () => {
      void transport.close();
      void server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);

  } catch (error) {
    console.error(
      "MCP request failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    if (!res.headersSent) {
      res.status(500).json({ error: "Internal MCP server error." });
    }
  }
});


app.get("/.well-known/oauth-protected-resource", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300");

  res.json({
    resource: "https://worler-mcp.onrender.com/mcp",
    authorization_servers: [
      "https://worler.onrender.com"
    ],
    scopes_supported: [
      "appointments:read",
      "score:read"
    ],
    bearer_methods_supported: ["header"]
  });
});


const port = Number(process.env.PORT || 3000);

app.listen(port, "0.0.0.0", () => {
  console.log(`WORLER MCP HTTP listening on port ${port}`);
});
