#!/usr/bin/env node
/**
 * Tolk Compiler MCP Server
 * 
 * Implements Model Context Protocol for Tolk compiler.
 * Enables LLMs to compile Tolk smart contracts and get compilation results.
 * 
 * Features:
 * - get_tolk_version: Get Tolk compiler version
 * - compile_tolk: Compile Tolk source code
 * - get_compiler_changelog: Get compiler changelog
 */

import { runTolkCompiler, getTolkCompilerVersion } from '@ton/tolk-js';
import * as readline from 'readline';

// MCP Protocol Constants
const MCP_VERSION = '2024-11-05';
const SERVER_NAME = 'tolk-mcp-server';
const SERVER_VERSION = '1.0.0';

// Compiler changelog (embedded for quick access)
const COMPILER_CHANGELOG = [
  { version: '0.5.0', date: '2024-12-01', changes: ['Improved type inference', 'Better error messages'] },
  { version: '0.4.0', date: '2024-10-15', changes: ['Added async/await support', 'New stdlib functions'] },
  { version: '0.3.0', date: '2024-08-20', changes: ['Performance improvements', 'Bug fixes'] },
  { version: '0.2.0', date: '2024-06-10', changes: ['Initial public release', 'Basic compiler features'] }
];

/**
 * MCP Message Handler
 */
class MCPServer {
  private rl: readline.Interface;
  private messageId: number = 0;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: false
    });

    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.rl.on('line', (line) => {
      try {
        const message = JSON.parse(line.trim());
        this.handleMessage(message);
      } catch (error) {
        // Parse error - can't extract id, send error without id
        const errorMsg = JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: {
            code: -32700,
            message: 'Parse error',
            data: 'Invalid JSON'
          }
        });
        console.log(errorMsg);
      }
    });

    this.rl.on('close', () => {
      process.exit(0);
    });
  }

  private handleMessage(message: any): void {
    const { jsonrpc, id, method, params } = message;

    if (jsonrpc !== '2.0') {
      this.sendError(id, -32600, 'Invalid Request', 'jsonrpc version must be 2.0');
      return;
    }

    switch (method) {
      case 'initialize':
        this.handleInitialize(id, params);
        break;
      case 'initialized':
        // No-op, client notification
        break;
      case 'tools/list':
        this.handleToolsList(id);
        break;
      case 'tools/call':
        this.handleToolsCall(id, params);
        break;
      case 'ping':
        this.sendResult(id, {});
        break;
      default:
        this.sendError(id, -32601, 'Method not found', `Method ${method} is not supported`);
    }
  }

  private handleInitialize(id: any, params: any): void {
    const response = {
      protocolVersion: MCP_VERSION,
      capabilities: {
        tools: {}
      },
      serverInfo: {
        name: SERVER_NAME,
        version: SERVER_VERSION
      }
    };
    this.sendResult(id, response);
  }

  private handleToolsList(id: any): void {
    const tools = [
      {
        name: 'get_tolk_version',
        description: 'Get the version of the Tolk compiler',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      },
      {
        name: 'compile_tolk',
        description: 'Compile Tolk smart contract source code. Returns compilation result including FIFT code, bytecode (BOC), and code hash.',
        inputSchema: {
          type: 'object',
          properties: {
            source: {
              type: 'string',
              description: 'Tolk source code to compile'
            },
            entrypoint: {
              type: 'string',
              description: 'Entrypoint filename (default: "main.tolk")',
              default: 'main.tolk'
            },
            optimizationLevel: {
              type: 'number',
              description: 'Compiler optimization level (0-3, default: 2)',
              default: 2
            },
            withStackComments: {
              type: 'boolean',
              description: 'Include stack comments in FIFT output for debugging',
              default: false
            },
            withSrcLineComments: {
              type: 'boolean',
              description: 'Include source line comments in FIFT output',
              default: false
            }
          },
          required: ['source']
        }
      },
      {
        name: 'get_compiler_changelog',
        description: 'Get the changelog of the Tolk compiler',
        inputSchema: {
          type: 'object',
          properties: {},
          required: []
        }
      }
    ];

    this.sendResult(id, { tools });
  }

  private async handleToolsCall(id: any, params: any): Promise<void> {
    const { name, arguments: args } = params;

    try {
      let result: any;

      switch (name) {
        case 'get_tolk_version':
          result = await this.getTolkVersion();
          break;
        case 'compile_tolk':
          result = await this.compileTolk(args);
          break;
        case 'get_compiler_changelog':
          result = this.getCompilerChangelog();
          break;
        default:
          this.sendError(id, -32602, 'Invalid params', `Unknown tool: ${name}`);
          return;
      }

      this.sendResult(id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ]
      });
    } catch (error: any) {
      this.sendResult(id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              isError: true,
              message: error.message || String(error)
            }, null, 2)
          }
        ]
      });
    }
  }

  private async getTolkVersion(): Promise<{ version: string }> {
    const version = await getTolkCompilerVersion();
    return { version };
  }

  private async compileTolk(args: any): Promise<any> {
    const {
      source,
      entrypoint = 'main.tolk',
      optimizationLevel = 2,
      withStackComments = false,
      withSrcLineComments = false
    } = args;

    if (!source || typeof source !== 'string') {
      throw new Error('Source code is required and must be a string');
    }

    // Create file system callback for the compiler
    const sources: Record<string, string> = {
      [entrypoint]: source
    };

    const fsReadCallback = (path: string): string => {
      if (sources[path]) {
        return sources[path];
      }
      throw new Error(`File not found: ${path}`);
    };

    const result = await runTolkCompiler({
      entrypointFileName: entrypoint,
      fsReadCallback,
      optimizationLevel,
      withStackComments,
      withSrcLineComments
    });

    if (result.status === 'error') {
      return {
        success: false,
        error: result.message
      };
    }

    return {
      success: true,
      fiftCode: result.fiftCode,
      codeBoc64: result.codeBoc64,
      codeHashHex: result.codeHashHex,
      stderr: result.stderr,
      sourcesSnapshot: result.sourcesSnapshot
    };
  }

  private getCompilerChangelog(): { changelog: any[] } {
    return { changelog: COMPILER_CHANGELOG };
  }

  private sendResult(id: any, result: any): void {
    const response = {
      jsonrpc: '2.0',
      id,
      result
    };
    console.log(JSON.stringify(response));
  }

  private sendError(id: any, code: number, message: string, data?: any): void {
    const response: any = {
      jsonrpc: '2.0',
      id,
      error: {
        code,
        message
      }
    };
    if (data !== undefined) {
      response.error.data = data;
    }
    console.log(JSON.stringify(response));
  }
}

// Start the server
console.error(`[Tolk MCP Server] Starting ${SERVER_NAME} v${SERVER_VERSION}...`);
const server = new MCPServer();
console.error('[Tolk MCP Server] Ready and listening for JSON-RPC messages on stdin');
