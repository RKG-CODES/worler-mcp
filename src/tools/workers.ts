import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { config } from "../config.js";
import { requireRole, type McpAuthContext } from "../auth/middleware.js";

interface McpSession {
  user: McpAuthContext["user"];
  accessToken: string;
}

interface Panel {
  id: number;
  category: string;
  workerName: string;
  serviceAreas: string[];
  basePrice: number | null;
  isNegotiable: boolean;
}

interface PanelsResponse {
  panels: Panel[];
}

export function registerWorkerTools(
  server: McpServer,
  getSession: () => Promise<McpSession>
): void {
  server.tool(
    "find_worker_panels",
    "Find active, verified WORLER worker panels in a service area. Customers only. No rankings or private contact information.",
    {
      area: z.string().trim().min(2).max(100)
        .describe("The service area to search, such as Rama Mandi"),
      category: z.string().trim().min(2).max(60).optional()
        .describe("Optional service category, such as Electrician")
    },
    async ({ area, category }) => {
      try {
        const session = await getSession();

        requireRole(session.user, "user");

        const params = new URLSearchParams({ area });

        if (category) {
          params.set("category", category);
        }

        params.set("limit", "50");

        const response = await fetch(
          `${config.worlerApiUrl}/api/mcp/panels?${params.toString()}`,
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

        const data = await response.json() as PanelsResponse;

        if (!Array.isArray(data.panels)) {
          throw new Error("Invalid response from WORLER.");
        }

        const panels = data.panels.slice(0, 50).map((panel) => ({
          id: panel.id,
          category: panel.category,
          workerName: panel.workerName,
          serviceAreas: panel.serviceAreas,
          basePrice: panel.basePrice,
          isNegotiable: panel.isNegotiable
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                count: panels.length,
                panels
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
                : "Unable to retrieve worker panels."
            }
          ]
        };
      }
    }
  );
              }
