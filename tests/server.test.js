import test from "node:test";
import assert from "node:assert/strict";

import { createAppServer, toBackendUrl } from "../server/dev-server.js";

test("createAppServer exposes a request handler", () => {
  const server = createAppServer({
    rootDir: process.cwd(),
    backendBaseUrl: "http://127.0.0.1:3800",
  });

  assert.equal(typeof server.emit, "function");
  server.close();
});

test("toBackendUrl maps proxy paths onto backend api paths", () => {
  assert.equal(
    toBackendUrl("/proxy/api/user/info", "http://127.0.0.1:3800"),
    "http://127.0.0.1:3800/api/user/info"
  );
});
