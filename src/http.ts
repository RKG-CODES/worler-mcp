import express from "express";
import { StreamableHTTPServerTransport } from
  "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { McpServer } from
  "@modelcontextprotocol/sdk/server/mcp.js";

import { registerAppointmentTools } from "./tools/appointments.js";
import { registerScoreTools } from "./tools/scores.js";

const app = express();

app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "worler-mcp" });
});

const port = Number(process.env.PORT || 3000);

app.listen(port, "0.0.0.0", () => {
  console.log(`WORLER MCP HTTP listening on port ${port}`);
});
