import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeResult,
  buildAuthHeaders,
  detectCapabilities,
  sessionFromLogin,
} from "../src/lib/api.js";
import { createInitialState } from "../src/app/store.js";
import { createFriendCards } from "../src/app/demo-data.js";
import {
  getAppNavItems,
  renderAppShell,
  renderLoginPage,
  resolveLandingPath,
} from "../src/app/site.js";

test("normalizeResult returns unified success shape", () => {
  const result = normalizeResult({ code: 200, message: "ok", data: { id: 1 } });
  assert.deepEqual(result, { ok: true, message: "ok", data: { id: 1 } });
});

test("buildAuthHeaders emits bearer token when token exists", () => {
  assert.deepEqual(buildAuthHeaders("abc"), { Authorization: "Bearer abc" });
});

test("detectCapabilities marks only implemented backend modules as live", () => {
  const caps = detectCapabilities();
  assert.equal(caps.auth, true);
  assert.equal(caps.profile, true);
  assert.equal(caps.friends, true);
  assert.equal(caps.chat, false);
  assert.equal(caps.music, false);
});

test("sessionFromLogin extracts token and identity from login result", () => {
  const session = sessionFromLogin({ token: "abc", userId: 7, nickname: "Neo" });
  assert.deepEqual(session, { token: "abc", userId: 7, nickname: "Neo" });
});

test("createInitialState starts in logged-out demo mode", () => {
  const state = createInitialState();
  assert.equal(state.session.token, "");
  assert.equal(state.capabilities.chat, false);
  assert.equal(state.ui.currentPage, "landing");
});

test("createFriendCards returns an array for rendering friend surfaces", () => {
  const cards = createFriendCards([{ id: 1, nickname: "Kite" }]);
  assert.ok(Array.isArray(cards));
  assert.deepEqual(cards[0], { id: 1, title: "Kite", subtitle: "好友" });
});

test("resolveLandingPath sends logged-out users to login and signed-in users to chat", () => {
  assert.equal(resolveLandingPath(false), "/login.html");
  assert.equal(resolveLandingPath(true), "/chat.html");
});

test("getAppNavItems exposes separate site pages instead of workspace toggles", () => {
  const items = getAppNavItems();
  assert.deepEqual(
    items.map((item) => item.href),
    ["/chat.html", "/friends.html", "/profile.html", "/music.html"]
  );
});

test("renderLoginPage removes project-explanation copy", () => {
  const html = renderLoginPage({
    mode: "login",
    loading: false,
    notice: "",
    noticeTone: "neutral",
  });

  assert.equal(html.includes("让这个后端终于像个产品"), false);
  assert.equal(html.includes("真实接入目前已有"), false);
  assert.ok(html.includes("账号登录"));
});

test("renderAppShell renders multi-page navigation links", () => {
  const html = renderAppShell({
    activePage: "chat",
    title: "消息",
    bodyHtml: "<section>body</section>",
    session: { nickname: "Neo" },
    profile: null,
    notice: "",
    noticeTone: "neutral",
  });

  assert.ok(html.includes('href="/chat.html"'));
  assert.ok(html.includes('href="/friends.html"'));
  assert.ok(html.includes('href="/profile.html"'));
  assert.ok(html.includes('href="/music.html"'));
});
