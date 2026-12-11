
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { config } from "../config.js";
import type { AuthenticatedMcpUser } from "../types/api.js";

interface McpSession {
  user: AuthenticatedMcpUser;
  accessToken: string;
}

interface ScoreResponse {
  role: "user" | "worker";
  score: number;
  reason: string;
}

export function registerScoreTools(
  server: McpServer,
  getSession: () => Promise<McpSession>
): void {
  server.tool(
    "get_my_score",
    "View your own WORLER account score and its reason. Read-only.",
    {},
    async () => {
      try {
        const session = await getSession();

        const response = await fetch(
          `${config.worlerApiUrl}/api/mcp/score`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              Accept: "application/json"
            },
            signal: AbortSignal.timeout(10000)
          }
        );

        if (!response.ok) {
          throw new Error(`WORLER API returned HTTP ${response.status}`);
        }

        const data = await response.json() as ScoreResponse;

        if (
          !["user", "worker"].includes(data.role) ||
          !Number.isInteger(data.score) ||
          data.score < 0 ||
          data.score > 100 ||
          typeof data.reason !== "string"
        ) {
          throw new Error("Invalid score response from WORLER.");
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                role: data.role,
                score: data.score,
                reason: data.reason
              }, null, 2)
            }
          ]
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: error instanceof Error
                ? error.message
                : "Unable to retrieve your score."
            }
          ]
        };
      }
    }
  );
}
