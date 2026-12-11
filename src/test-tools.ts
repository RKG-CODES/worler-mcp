import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { registerAppointmentTools } from "./tools/appointments.js";
import { registerScoreTools } from "./tools/scores.js";

const originalFetch = globalThis.fetch;
function extractText(result: unknown): string {
  if (
    typeof result !== "object" ||
    result === null ||
    !("content" in result) ||
    !Array.isArray(result.content)
  ) {
    throw new Error("Invalid MCP tool response");
  }

  return result.content.map((item: unknown) => {
    if (
      typeof item === "object" &&
      item !== null &&
      "type" in item &&
      item.type === "text" &&
      "text" in item &&
      typeof item.text === "string"
    ) {
      return item.text;
    }

    return "";
  }).join("");
}

async function runTest(role: "user" | "worker") {
  globalThis.fetch = async (url) => {
    const endpoint = String(url);

    if (endpoint.endsWith("/api/mcp/appointments")) {
      return Response.json({
        appointments: [{
          id: 101,
          panelId: 22,
          category: "Electrician",
          status: "pending",
          createdAt: "2026-12-11T10:00:00Z",
          problemDescription: "TEST ONLY: Electrical repair"
        }]
      });
    }

    if (endpoint.endsWith("/api/mcp/score")) {
      return Response.json({
        role,
        score: 85,
        reason: "TEST ONLY: Good account activity"
      });
    }

    throw new Error("Unexpected mock API request");
  };

  const server = new McpServer({
    name: "worler-mcp-test",
    version: "0.1.0"
  });

  const getSession = async () => ({
    user: { userId: 1, role },
    accessToken: "TEST-ONLY"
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

  try {
        const listed = await client.listTools();

    const toolNames = listed.tools.map((tool) => tool.name);

    if (
      !toolNames.includes("get_my_appointments") ||
      !toolNames.includes("get_my_score") ||
      toolNames.length !== 2
    ) {
      throw new Error("MCP tool discovery test failed");
    }

    console.log(`${role}: MCP tool discovery PASSED`);
    const appointments = await client.callTool({
      name: "get_my_appointments",
      arguments: {}
    });

    const appointmentText = extractText(appointments);

    const appointmentData = JSON.parse(appointmentText);

    if (appointmentData.count !== 1) {
      throw new Error(`${role}: appointment count failed`);
    }

    const hasDescription =
      "problemDescription" in appointmentData.appointments[0];

    if (hasDescription !== (role === "worker")) {
      throw new Error(`${role}: description privacy test failed`);
    }

    const score = await client.callTool({
      name: "get_my_score",
      arguments: {}
    });

const scoreText = extractText(score);

    const scoreData = JSON.parse(scoreText);

    if (
      scoreData.role !== role ||
      scoreData.score !== 85 ||
      typeof scoreData.reason !== "string"
    ) {
      throw new Error(`${role}: score test failed`);
    }

    console.log(`${role}: appointment test PASSED`);
    console.log(`${role}: score test PASSED`);
  } finally {
    await client.close();
    await server.close();
  }
}

try {
  await runTest("user");
  await runTest("worker");

  console.log("ALL MOCK EXECUTION TESTS PASSED");
} finally {
  globalThis.fetch = originalFetch;
}
