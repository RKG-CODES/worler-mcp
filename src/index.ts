import { startServer } from "./server.js";

async function main() {
  try {
    await startServer();
  } catch (error) {
    console.error(
      "WORLER MCP failed to start:",
      error instanceof Error ? error.message : error
    );

    process.exitCode = 1;
  }
}

main();
