import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { config } from "./config.js";
import { registerWorkerTools } from "./tools/workers.js";
import { registerAppointmentTools } from "./tools/appointments.js";
import type { AuthenticatedMcpUser } from "./types/api.js";

const server = new McpServer({
  name: "worler-mcp",
  version: "0.1.0"
});

async function getSession() {
  const response = await fetch(
    `${config.worlerApiUrl}/api/mcp/me`,
    {
      headers: {
        Authorization: `Bearer ${config.mcpApiToken}`,
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(10000)
    }
  );

  if (!response.ok) {
    throw new Error("WORLER authentication failed. Check your MCP token.");
  }

  const data = await response.json() as {
    user: AuthenticatedMcpUser;
  };

  if (
    !data.user ||
    !Number.isSafeInteger(data.user.userId) ||
    data.user.userId <= 0 ||
    !["user", "worker"].includes(data.user.role)
  ) {
    throw new Error("WORLER returned an invalid account.");
  }

  return {
    user: data.user,
    accessToken: config.mcpApiToken
  };
}

registerWorkerTools(server, getSession);
registerAppointmentTools(server, getSession);

export async function startServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
