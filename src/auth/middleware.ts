import type { AuthenticatedMcpUser, UserRole } from "../types/api.js";

export interface McpAuthContext {
  user: AuthenticatedMcpUser;
}

export type TokenValidator = (
  token: string
) => Promise<AuthenticatedMcpUser | null>;

/**
 * Validates an MCP access token and returns its linked WORLER account.
 *
 * The actual token lookup will be implemented by the WORLER backend.
 */
export async function authenticateMcpRequest(
  authorization: string | undefined,
  validateToken: TokenValidator
): Promise<McpAuthContext> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Missing bearer token.");
  }

  const token = authorization.slice(7).trim();

  if (!token || token.length > 512) {
    throw new Error("Invalid access token.");
  }

  const user = await validateToken(token);

  if (!user || !Number.isSafeInteger(user.userId) || user.userId <= 0) {
    throw new Error("Invalid or expired access token.");
  }

  if (user.role !== "user" && user.role !== "worker") {
    throw new Error("This account role cannot use WORLER MCP.");
  }

  return { user };
}

export function requireRole(
  user: AuthenticatedMcpUser,
  role: UserRole
): void {
  if (user.role !== role) {
    throw new Error(`This tool requires a ${role} account.`);
  }
}
