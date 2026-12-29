#!/usr/bin/env node
// MCP stdio example: starts the local server, lists its four tools, then exits.
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const bin = resolve("node_modules/.bin/tsx");
const child = spawn(bin, ["packages/mcp/src/index.ts"], { stdio: ["pipe", "pipe", "inherit"] });
let buffer = "";
let step = 0;
const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
child.stdout.on("data", (chunk) => {
  buffer += chunk.toString();
  for (const line of buffer.split("\n")) {
    if (!line.trim()) continue;
    try {
      const message = JSON.parse(line);
      if (message.id === 1) {
        send({ jsonrpc: "2.0", method: "notifications/initialized" });
        send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
      } else if (message.id === 2) {
        console.log("tools:", (message.result?.tools ?? []).map((tool) => tool.name).join(", "));
        child.kill();
        process.exit(0);
      }
    } catch { /* partial line */ }
    buffer = "";
  }
});
send({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "example", version: "1.0.0" } },
});
setTimeout(() => { console.error("mcp example timed out"); child.kill(); process.exit(1); }, 20000);
