module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.e2e-spec.ts'],
  testTimeout: 15000,
  transform: { '^.+\\.ts$': 'ts-jest' },
};
