/** @type {import('jest').Config} */
export default {
  testEnvironment: "node",
  transform: {},
  testMatch: ["**/src/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/src/tests/setupEnv.js"],
};
