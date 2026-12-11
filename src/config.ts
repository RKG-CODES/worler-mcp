import "dotenv/config";

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

const worlerApiUrl = requiredEnv("WORLER_API_URL");

try {
  new URL(worlerApiUrl);
} catch {
  throw new Error("WORLER_API_URL must be a valid URL.");
}

export const config = {
  worlerApiUrl: worlerApiUrl.replace(/\/+$/, ""),

  // Used only by local STDIO mode.
  mcpApiToken: process.env.MCP_API_TOKEN?.trim() || "",

  // Optional for now; we'll remove it if no code uses it.
  worlerApiKey: process.env.WORLER_API_KEY?.trim() || ""
};
