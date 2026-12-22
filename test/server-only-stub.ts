// Vitest runs lib/data code directly in Node, with no bundler to apply the
// "react-server" export condition that makes `server-only` a no-op on the
// server and a throw on the client. Alias it to this stub (see
// vitest.config.ts) so tests can exercise server code without tripping the
// client-only guard; Next.js's own build still enforces the real package.
export {};
