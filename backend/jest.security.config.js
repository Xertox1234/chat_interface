module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: [
    '**/tests/security/middleware-only.test.ts'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/middleware/*.ts',
    '!src/**/*.d.ts',
  ],
  coverageDirectory: 'coverage-security',
  coverageReporters: [
    'text',
    'lcov'
  ],
  testTimeout: 10000,
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  verbose: true,
  // Don't use setup file for security tests
  // setupFilesAfterEnv: [],
};