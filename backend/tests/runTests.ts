#!/usr/bin/env ts-node

/**
 * Test runner script for selective test execution
 */

import { execSync } from 'child_process';
import path from 'path';

const testSuites = {
  security: 'tests/security',
  unit: 'tests/unit',
  integration: 'tests/integration',
  auth: 'tests/unit/auth.test.ts tests/integration/auth.api.test.ts',
  csrf: 'tests/security/csrf.test.ts',
  rateLimit: 'tests/security/rateLimiting.test.ts',
  pathTraversal: 'tests/security/pathTraversal.test.ts'
};

const args = process.argv.slice(2);
const suite = args[0];
const watch = args.includes('--watch');
const coverage = args.includes('--coverage');

if (!suite || !testSuites[suite as keyof typeof testSuites]) {
  console.log('Available test suites:');
  Object.keys(testSuites).forEach(name => {
    console.log(`  npm run test:${name}`);
  });
  console.log('\nOptions:');
  console.log('  --watch    Run tests in watch mode');
  console.log('  --coverage Generate coverage report');
  process.exit(1);
}

const testPath = testSuites[suite as keyof typeof testSuites];
let command = `NODE_ENV=test jest ${testPath}`;

if (watch) {
  command += ' --watch';
}

if (coverage) {
  command += ' --coverage';
}

console.log(`Running test suite: ${suite}`);
console.log(`Command: ${command}\n`);

try {
  execSync(command, { stdio: 'inherit', cwd: path.resolve(__dirname, '..') });
} catch (error) {
  process.exit(1);
}