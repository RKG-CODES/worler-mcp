import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { config } from "../config.js";
import type { AuthenticatedMcpUser } from "../types/api.js";

interface McpSession {
  user: AuthenticatedMcpUser;
  accessToken: string;
}

interface Appointment {
  id: number;
  panelId: number;
  category: string;
  status: string;
  createdAt: string;
  problemDescription?: string | null;
}

interface AppointmentsResponse {
  appointments: Appointment[];
}

export function registerAppointmentTools(
  server: McpServer,
  getSession: () => Promise<McpSession>
): void {
  server.tool(
    "get_my_appointments",
    "View your own WORLER appointments. Customers see appointment statuses. Workers see incoming appointment requests. Read-only.",
    {},
    async () => {
      try {
        const session = await getSession();

        const response = await fetch(
          `${config.worlerApiUrl}/api/mcp/appointments`,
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

        const data = await response.json() as AppointmentsResponse;

        if (!Array.isArray(data.appointments)) {
          throw new Error("Invalid appointment response from WORLER.");
        }

        const appointments = data.appointments.slice(0, 50).map((item) => ({
          id: item.id,
          panelId: item.panelId,
          category: item.category,
          status: item.status,
          createdAt: item.createdAt,
          ...(session.user.role === "worker"
            ? { problemDescription: item.problemDescription ?? null }
            : {})
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                role: session.user.role,
                count: appointments.length,
                appointments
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
                : "Unable to retrieve appointments."
            }
          ]
        };
      }
    }
  );
}
