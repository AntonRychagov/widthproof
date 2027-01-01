#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readConfig } from './config.js';
import { createWidthProofServer } from './server.js';

const help = `WidthProof 0.2.0 · MCP server (stdio)
Usage: widthproof-mcp --demo
       widthproof-mcp --config <file.json>
Use one trusted configuration per process. Restart after config edits.
The server sends only MCP messages to stdout during a session.`;

async function main() {
  const { values, tokens } = parseArgs({
    options: { help: { type: 'boolean', short: 'h' }, config: { type: 'string' }, demo: { type: 'boolean' } },
    tokens: true,
  });
  if (values.help) return console.log(help);
  if (tokens.length !== 1 || (!values.demo && !values.config?.trim())) {
    console.error(help);
    process.exitCode = 2;
    return;
  }
  const path = values.demo ? fileURLToPath(new URL('../examples/order.json', import.meta.url)) : values.config!;
  const { config, url } = await readConfig(path);
  const server = createWidthProofServer(config, url, values.demo);
  const transport = new StdioServerTransport();
  server.server.onerror = () => console.error('WidthProof MCP: protocol or transport error.');

  // The SDK aborts active tool requests when the transport closes. An EOF on
  // stdin is not itself a transport close, so bridge it explicitly.
  let closing = false;
  function stop() {
    if (closing) return;
    closing = true;
    void server.close().catch(() => { process.exitCode = 1; });
  }
  process.stdin.once('end', stop);
  process.stdin.once('error', stop);
  process.stdout.once('error', stop);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  await server.connect(transport);
}

main().catch(() => {
  console.error('WidthProof MCP: unable to start. Check --config and JSON settings or use --demo. Run --help for usage.');
  process.exitCode = 2;
});
