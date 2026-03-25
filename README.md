# Tolk MCP Server

Model Context Protocol (MCP) server for the Tolk compiler. Enables LLMs to compile Tolk smart contracts directly.

## 🎯 Features

- **Get Tolk Version**: Query the Tolk compiler version
- **Compile Tolk Code**: Compile Tolk smart contract source code and get:
  - FIFT assembly code
  - Bytecode (BOC format, base64 encoded)
  - Code hash (hex)
  - Compilation errors with position info
- **Compiler Changelog**: Get Tolk compiler version history

## 📋 Requirements

- Node.js >= 18.0.0
- Docker & Docker Compose (for containerized deployment)

## 🚀 Quick Start

### Using Docker (Recommended)

```bash
# Build and run
docker-compose up -d

# Test the server
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | \
  docker run --rm -i ton-mcp-server:latest
```

### Using npm

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run the server
npm start
```

## 🔧 MCP Tools

### `get_tolk_version`

Get the version of the Tolk compiler.

**Input:** None

**Output:**
```json
{
  "version": "0.5.0"
}
```

### `compile_tolk`

Compile Tolk smart contract source code.

**Input:**
```json
{
  "source": "contract MyContract {\n  // Your Tolk code here\n}",
  "entrypoint": "main.tolk",
  "optimizationLevel": 2,
  "withStackComments": false,
  "withSrcLineComments": false
}
```

**Output (Success):**
```json
{
  "success": true,
  "fiftCode": "... FIFT assembly ...",
  "codeBoc64": "... base64 encoded bytecode ...",
  "codeHashHex": "... code hash ...",
  "hasDebugSymbols": false,
  "sourceInfo": {...}
}
```

**Output (Error):**
```json
{
  "success": false,
  "error": "Compilation error message",
  "position": { "line": 10, "column": 5 }
}
```

### `get_compiler_changelog`

Get the Tolk compiler changelog.

**Input:** None

**Output:**
```json
{
  "changelog": [
    {
      "version": "0.5.0",
      "date": "2024-12-01",
      "changes": ["Improved type inference", "Better error messages"]
    }
  ]
}
```

## 📖 Usage Examples

### Example 1: Check Compiler Version

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_tolk_version","arguments":{}}}
```

### Example 2: Compile a Simple Contract

```json
{
  "jsonrpc":"2.0",
  "id":2,
  "method":"tools/call",
  "params":{
    "name":"compile_tolk",
    "arguments":{
      "source": "contract MyToken {\n  get fun name(): String {\n    return \"MyToken\";\n  }\n}"
    }
  }
}
```

### Example 3: Compile with Debug Symbols

```json
{
  "jsonrpc":"2.0",
  "id":3,
  "method":"tools/call",
  "params":{
    "name":"compile_tolk",
    "arguments":{
      "source": "import \"@stdlib/builtins\";\n\ncontract Example {\n  get fun getValue(): Int {\n    return 42;\n  }\n}",
      "withStackComments": true,
      "withSrcLineComments": true
    }
  }
}
```

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   LLM/IDE   │────▶│  MCP Server      │────▶│  @ton/tolk-js   │
│   (Client)  │◀────│  (JSON-RPC 2.0)  │◀────│  (WASM Wrapper) │
└─────────────┘     └──────────────────┘     └─────────────────┘
```

The server implements the Model Context Protocol (MCP) specification:
- Uses JSON-RPC 2.0 for message transport
- Communicates via stdio (stdin/stdout)
- Supports tools/list and tools/call methods

## 🔒 Security

- No network exposure (stdio only)
- Non-root user in Docker container
- No filesystem access (uses in-memory file callback)
- Input validation on all parameters

## 📁 Project Structure

```
ton-mcp-server/
├── src/
│   └── index.ts          # Main MCP server implementation
├── dist/                  # Compiled JavaScript (after build)
├── package.json           # Dependencies and scripts
├── tsconfig.json          # TypeScript configuration
├── Dockerfile             # Multi-stage Docker build
├── docker-compose.yml     # Docker Compose configuration
├── .env.example           # Environment variables template
├── test/
│   └── test-compiler.js   # Test scripts
└── README.md              # This file
```

## 🧪 Testing

```bash
# Run tests
npm test

# Or test via Docker
docker run --rm -i ton-mcp-server:latest < test/sample-request.json
```

## 🔗 References

- [Tolk Language](https://github.com/ton-blockchain/tolk)
- [tolk-js](https://github.com/ton-blockchain/tolk-js)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [TON Blockchain](https://ton.org/)

## 💰 Bounty

This implementation addresses **TON #1200** - MCP server for Tolk compiler.

**Reward**: $500 SOL

## 📄 License

MIT

## 👤 Author

牛马 (niuma) - Bounty Developer
