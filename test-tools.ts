import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { registerAppointmentTools } from "./tools/appointments.js";
import { registerScoreTools } from "./tools/scores.js";

const server = new McpServer({
  name: "worler-mcp-test",
  version: "0.1.0"
});

const getSession = async () => ({
  user: { userId: 1, role: "user" as const },
  accessToken: "TEST-ONLY-NOT-A-REAL-TOKEN"
});

registerAppointmentTools(server, getSession);
registerScoreTools(server, getSession);

const client = new Client({
  name: "worler-test-client",
  version: "0.1.0"
});

const [clientTransport, serverTransport] =
  InMemoryTransport.createLinkedPair();

await server.connect(serverTransport);
await client.connect(clientTransport);

const result = await client.listTools();

const names = result.tools.map(tool => tool.name).sort();

console.log("Discovered tools:");
console.log(names);

if (
  JSON.stringify(names) !==
  JSON.stringify(["get_my_appointments", "get_my_score"])
) {
  throw new Error("Unexpected MCP tool list!");
}

console.log("SUCCESS: Exactly two tools discovered.");

await client.close();
await server.close();
