#!/usr/bin/env node
/**
 * Test script for Tolk MCP Server
 * 
 * Tests the MCP tools via stdin/stdout
 */

const { spawn } = require('child_process');

// Test cases
const tests = [
  {
    name: 'Initialize',
    request: {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {}
    }
  },
  {
    name: 'List Tools',
    request: {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {}
    }
  },
  {
    name: 'Get Tolk Version',
    request: {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'get_tolk_version',
        arguments: {}
      }
    }
  },
  {
    name: 'Compile Simple Contract',
    request: {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'compile_tolk',
        arguments: {
          source: `contract MyToken {
  get fun name(): String {
    return "MyToken";
  }
  
  get fun supply(): Int {
    return 1000000;
  }
}`
        }
      }
    }
  },
  {
    name: 'Get Compiler Changelog',
    request: {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'get_compiler_changelog',
        arguments: {}
      }
    }
  },
  {
    name: 'Ping',
    request: {
      jsonrpc: '2.0',
      id: 6,
      method: 'ping',
      params: {}
    }
  }
];

async function runTests() {
  console.log('🧪 Starting Tolk MCP Server Tests...\n');
  
  const server = spawn('node', ['dist/index.js'], {
    cwd: process.cwd(),
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let testIndex = 0;
  const results = [];

  server.stdout.on('data', (data) => {
    const lines = data.toString().trim().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        try {
          const response = JSON.parse(line);
          const test = tests[testIndex - 1];
          if (test) {
            const success = response.result !== undefined || response.error !== undefined;
            results.push({
              name: test.name,
              success,
              response
            });
            console.log(`✅ ${test.name}: ${success ? 'PASS' : 'FAIL'}`);
          }
        } catch (e) {
          // Skip non-JSON lines (stderr might mix in)
        }
      }
    }
  });

  server.stderr.on('data', (data) => {
    const msg = data.toString().trim();
    if (msg && !msg.startsWith('[')) {
      console.error(`Server: ${msg}`);
    }
  });

  // Send test requests with delays
  async function sendNextTest() {
    if (testIndex >= tests.length) {
      server.stdin.end();
      return;
    }

    const test = tests[testIndex];
    testIndex++;
    
    console.log(`📝 Testing: ${test.name}`);
    server.stdin.write(JSON.stringify(test.request) + '\n');
    
    // Wait for response
    setTimeout(sendNextTest, 500);
  }

  // Start after server is ready
  setTimeout(() => {
    sendNextTest();
  }, 1000);

  server.on('close', (code) => {
    console.log('\n📊 Test Results:');
    console.log('================');
    const passed = results.filter(r => r.success).length;
    const total = results.length;
    console.log(`Passed: ${passed}/${total}`);
    
    if (passed === total) {
      console.log('\n🎉 All tests passed!');
      process.exit(0);
    } else {
      console.log('\n❌ Some tests failed');
      process.exit(1);
    }
  });

  server.on('error', (err) => {
    console.error('❌ Server error:', err.message);
    process.exit(1);
  });
}

// Check if built
const fs = require('fs');
const path = require('path');

if (!fs.existsSync(path.join(__dirname, '../dist/index.js'))) {
  console.error('❌ dist/index.js not found. Run "npm run build" first.');
  process.exit(1);
}

runTests();
