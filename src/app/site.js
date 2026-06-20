// ═══════════════════════════════════════════════════════════════
// 页面渲染器 —— 纯函数返回 HTML 字符串，Vinyl Lo-Fi 视觉
// ═══════════════════════════════════════════════════════════════
import { escapeHtml, initialsOf, formatClock, formatDuration, relativeTime, formatDayLabel, formatDateTime } from "../lib/format.js";

const APP_NAV_ITEMS = [
  { id: "chat", href: "/chat.html", label: "消息", icon: "chat" },
  { id: "friends", href: "/friends.html", label: "好友", icon: "friends" },
  { id: "music", href: "/music.html", label: "音乐", icon: "music" },
  { id: "profile", href: "/profile.html", label: "我的", icon: "profile" },
];

const ICONS = {
  chat: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4L3 21l1.1-4.5A8.4 8.4 0 1 1 21 11.5Z"/></svg>',
  friends: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M18 14a5.5 5.5 0 0 1 2.5 4.6"/></svg>',
  music: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/></svg>',
  profile: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.5" r="3"/><path d="M6 18.5a6 6 0 0 1 12 0"/></svg>',
};

export function resolveLandingPath(hasSession) {
  return hasSession ? "/chat.html" : "/login.html";
}
function getAppNavItems() { return [...APP_NAV_ITEMS]; }

function renderNotice(notice, tone = "neutral") {
  if (!notice) return "";
  return `<div class="notice notice--${tone}">${escapeHtml(notice)}</div>`;
}

// 会话标题：群聊用 name；私聊用对方昵称（兼容后端可能返回的若干字段）
function roomTitle(room, state) {
  if (!room) return "未选择会话";
  if (room.name) return room.name;
  const peer = room.peerName || room.peerNickname || room.targetNickname || room.otherNickname
    || state.chat.peerNameByRoom[room.id];
  if (peer) return peer;
  return room.type === 2 ? "群聊" : "私聊会话";
}

// 统一头像内容：有 avatar 显示图片，否则显示昵称首字母。user 形如 { avatar?, nickname? }
function avatarInner(user) {
  const name = user?.nickname || user?.name || "?";
  return user?.avatar
    ? `<img src="/proxy${escapeHtml(user.avatar)}" alt="${escapeHtml(name)}" />`
    : escapeHtml(initialsOf(name));
}

// ════════════════ 登录 / 注册 ════════════════
export function renderLoginPage({ mode, loading, notice, noticeTone }) {
  const isLogin = mode === "login";
  return `
    <div class="auth-shell">
      <aside class="auth-hero">
        <div class="auth-hero__vinyl"></div>
        <div class="auth-hero__content">
          <span class="auth-hero__eyebrow eyebrow" style="color:var(--gold)">Zinc Talk · Est. 2026</span>
          <h1>夜里的<em>唱片</em><br/>和白噪音消息。</h1>
          <p>一个边听歌边聊天的角落。登录进去，把黑胶转起来，把想说的话轻轻发出去。</p>
          <div class="auth-hero__meta">
            <span>实时聊天</span>
            <span>黑胶播放</span>
            <span>好友歌单</span>
          </div>
        </div>
      </aside>
      <main class="auth-pane">
        <section class="auth-card stamped">
          <div class="brand-mark">Z</div>
          <span class="eyebrow">${isLogin ? "Welcome back" : "Join the room"}</span>
          <h1>${isLogin ? "账号登录" : "创建账号"}</h1>
          <p class="muted" style="margin-top:6px">${isLogin ? "输入账号和密码，把唱针落下。" : "填好资料，挑一张属于你的唱片。"}</p>
          <form class="auth-form" id="${isLogin ? "login-form" : "register-form"}">
            ${
              isLogin
                ? `
              <label class="field"><span>账号</span>
                <input name="account" placeholder="10 位数字账号" inputmode="numeric" maxlength="10" required />
              </label>
              <label class="field"><span>密码</span>
                <input name="password" type="password" placeholder="输入密码" required />
              </label>
              <button class="primary-button ${loading ? "is-loading" : ""}" type="submit">${loading ? "正在落下唱针…" : "登 录"}</button>
            `
                : `
              <div class="field-grid">
                <label class="field"><span>昵称</span>
                  <input name="nickname" placeholder="你的名字" required />
                </label>
                <label class="field"><span>性别</span>
                  <select name="sex">
                    <option value="保密">保密</option>
                    <option value="男">男</option>
                    <option value="女">女</option>
                  </select>
                </label>
              </div>
              <label class="field"><span>账号</span>
                <input name="account" placeholder="10 位数字账号" inputmode="numeric" maxlength="10" required />
              </label>
              <label class="field"><span>密码</span>
                <input name="password" type="password" placeholder="至少 6 位" required />
              </label>
              <label class="field"><span>个人介绍</span>
                <textarea name="selfIntroduction" rows="2" placeholder="写一句关于你的话"></textarea>
              </label>
              <button class="primary-button ${loading ? "is-loading" : ""}" type="submit">${loading ? "提交中…" : "注 册"}</button>
            `
            }
          </form>
          ${renderNotice(notice, noticeTone)}
          <div class="auth-links muted">
            ${isLogin
              ? `还没有账号？<a href="/register.html">去注册 →</a>`
              : `已经有账号了？<a href="/login.html">去登录 →</a>`}
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderLandingPage() {
  return `
    <div class="auth-shell">
      <main class="auth-pane">
        <section class="auth-card auth-card--compact">
          <div class="brand-mark breathe">Z</div>
          <span class="eyebrow">Zinc Talk</span>
          <h1>正在进入…</h1>
        </section>
      </main>
    </div>
  `;
}

// ════════════════ 站点骨架 ════════════════
function renderSidebar({ activePage, session, profile, connected }) {
  const displayName = profile?.nickname || session?.nickname || "未登录";
  const account = profile?.account || "";
  return `
    <aside class="sidebar">
      <a class="sidebar-brand" href="/chat.html">
        <span class="sidebar-brand__mark"></span>
        <span>Zinc Talk</span>
      </a>
      <nav class="sidebar-nav">
        ${getAppNavItems().map((item) => `
          <a class="nav-link ${item.id === activePage ? "is-active" : ""}" href="${item.href}">
            <span class="nav-link__icon">${ICONS[item.icon] || ""}</span>
            <span>${escapeHtml(item.label)}</span>
          </a>`).join("")}
      </nav>
      <div class="sidebar-user">
        <div class="sidebar-user__top">
          <div class="avatar avatar--sm">${avatarInner(profile)}</div>
          <div class="sidebar-user__meta">
            <strong>${escapeHtml(displayName)}</strong>
            <span>${escapeHtml(account || "未登录")} · ${connected ? "在线" : "离线"}</span>
          </div>
        </div>
        <button class="ghost-button btn-sm" type="button" data-action="logout" style="margin-top:8px">退出登录</button>
      </div>
    </aside>
  `;
}

function renderAppShell({ activePage, title, subtitle, session, profile, notice, noticeTone, connected, bodyHtml }) {
  return `
    <div class="site-shell">
      ${renderSidebar({ activePage, session, profile, connected })}
      <section class="site-main">
        <header class="topbar">
          <div>
            <span class="eyebrow">Zinc Talk</span>
            <h1>${escapeHtml(title)}</h1>
            ${subtitle ? `<p class="topbar__subtitle">${escapeHtml(subtitle)}</p>` : ""}
          </div>
        </header>
        ${renderNotice(notice, noticeTone)}
        <div class="page-body rise">${bodyHtml}</div>
      </section>
    </div>
  `;
}

// ════════════════ 聊天页 ════════════════
function renderMessageList(room, state) {
  const messages = room?.messages || [];
  if (!messages.length) {
    return `<div class="empty-state" style="margin:22px"><div class="empty-state__icon">♪</div><h3>还没有消息</h3><p>落下唱针，发一句开场白吧。</p></div>`;
  }
  const friends = state.friends || [];
  let lastDay = "";
  return messages.map((msg) => {
    const day = formatDayLabel(msg.sendTime);
    const dayLabel = day !== lastDay ? `<div class="message-day">${escapeHtml(day)}</div>` : "";
    lastDay = day;
    const self = String(msg.senderId) === String(state.session.userId);
    // 发送者头像：自己用 profile；私聊用对方(peerUserId)；群聊先查好友，再查群成员（带 avatar），都查不到退回首字母
    const senderUser = self
      ? state.profile
      : (room.type === 1
          ? friends.find((f) => String(f.id) === String(room.peerUserId))
          : friends.find((f) => String(f.id) === String(msg.senderId))
              || (state.chat.membersByRoom[room.id] || []).find((m) => String(m.userId) === String(msg.senderId)));
    return `${dayLabel}
      <div class="message-row ${self ? "message-row--self" : ""}">
        <div class="avatar avatar--sm">${avatarInner(senderUser || { nickname: msg.senderName })}</div>
        <article class="message-bubble ${self ? "message-bubble--self" : ""}">
          <div class="message-meta">
            <strong>${self ? "我" : escapeHtml(msg.senderName || "对方")}</strong>
            <span>${escapeHtml(formatClock(msg.sendTime))}</span>
          </div>
          ${msg.type === 1 ? renderFriendCard(msg, self, state)
            : msg.type === 2 ? renderSongCard(msg, self, state)
            : `<p>${escapeHtml(msg.content)}</p>`}
        </article>
      </div>`;
  }).join("");
}

// 好友推荐卡片(type=1)：展示被推荐人头像/昵称/账号 + 添加按钮（按当前用户与被推荐人的好友状态渲染）
function renderFriendCard(msg, self, state) {
  const fid = msg.friendUserId;
  const isFriend = (state.friends || []).some((f) => String(f.id) === String(fid));
  const hasRequested = (state.friendRequests || [])
    .some((r) => r.direction === "outgoing" && String(r.user?.id) === String(fid));
  const btnLabel = isFriend ? "已添加" : hasRequested ? "已申请" : "添加好友";
  const btn = self ? "" : `<button class="primary-button btn-sm" type="button" data-action="add-recommended-friend" data-friend-id="${fid}" ${(isFriend || hasRequested) ? "disabled" : ""}>${btnLabel}</button>`;
  return `<div class="share-card">
    <div class="avatar avatar--sm">${avatarInner({ nickname: msg.friendNickname, avatar: msg.friendAvatar })}</div>
    <div class="share-card__info">
      <strong>${escapeHtml(msg.friendNickname || "")}</strong>
      <span class="faint mono">#${escapeHtml(msg.friendAccount || "")}</span>
    </div>
    ${btn}
  </div>`;
}

// 音乐分享卡片(type=2)：实时广播带 song* 字段；历史消息是 extra JSON，按字段回退解析
function renderSongCard(msg, self, state) {
  const name = msg.songName || "";
  const artist = msg.songArtist || "未知歌手";
  const url = msg.songUrl || "";
  // 发送者自己不需要"保存到歌单"按钮（本来就在他歌单里）
  const saveBtn = self ? "" : `<button class="ghost-button btn-sm" type="button" data-action="save-shared-song" data-message-id="${msg.id}">保存到歌单</button>`;
  return `<div class="share-card share-card--music">
    <div class="share-card__music-icon">♪</div>
    <div class="share-card__info">
      <strong>${escapeHtml(name)}</strong>
      <span class="faint">${escapeHtml(artist)} · ${escapeHtml(formatDuration(msg.songDuration || 0))}</span>
    </div>
    <div class="share-card__music-act">
      <button class="btn-icon btn-sm" type="button" data-action="play-shared-song" data-message-id="${msg.id}" title="试听" ${url ? "" : "disabled"}>▶</button>
      ${saveBtn}
    </div>
  </div>`;
}

function renderGroupMembers(state, roomId) {
  const members = state.chat.membersByRoom[roomId] || [];
  if (!members.length) return "";
  const me = state.session.userId;
  const names = members.map((m) =>
    escapeHtml(m.nickname || ("#" + m.userId)) + (String(m.userId) === String(me) ? "（我）" : "")
  ).join("、");
  return `<div class="room-members muted">群成员 ${members.length} 人 · ${names}</div>`;
}

function renderModal(state) {
  const modal = state.ui.modal;
  if (!modal) return "";
  if (modal.type === "password") {
    const loading = state.ui.loading;
    return `
    <div class="modal-overlay" data-action="close-modal">
      <section class="modal-card" data-action="stop">
        <div class="section-head">
          <h2>修改密码</h2>
          <button class="btn-icon" type="button" data-action="close-modal" title="关闭">✕</button>
        </div>
        <form id="password-form" class="auth-form" style="display:grid;gap:14px">
          <label class="field"><span>旧密码</span>
            <input name="oldPassword" type="password" required placeholder="当前密码" autocomplete="current-password" />
          </label>
          <label class="field"><span>新密码</span>
            <input name="newPassword" type="password" required minlength="6" placeholder="至少 6 位" autocomplete="new-password" />
          </label>
          <label class="field"><span>确认新密码</span>
            <input name="confirmPassword" type="password" required minlength="6" placeholder="再次输入新密码" autocomplete="new-password" />
          </label>
          <button class="primary-button ${loading ? "is-loading" : ""}" type="submit">${loading ? "提交中…" : "确认修改"}</button>
        </form>
      </section>
    </div>`;
  }
  // 推荐好友：已知要推荐的好友(modal.friendId)，选目标聊天室（私聊对方/群聊）
  if (modal.type === "recommend-friend") {
    const friendId = modal.friendId;
    const friend = (state.friends || []).find((f) => String(f.id) === String(friendId));
    const rooms = (state.chat.rooms || [])
      // 排除"私聊对方就是被推荐好友"的私聊（推荐给本人无意义）
      .filter((r) => !(r.type === 1 && String(r.peerUserId) === String(friendId)));
    return `
    <div class="modal-overlay" data-action="close-modal">
      <section class="modal-card" data-action="stop">
        <div class="section-head">
          <h2>推荐好友</h2>
          <button class="btn-icon" type="button" data-action="close-modal" title="关闭">✕</button>
        </div>
        <p class="muted" style="margin-bottom:8px">把 <strong>${escapeHtml(friend?.nickname || "好友")}</strong> 推荐给哪个聊天室</p>
        <form id="recommend-friend-form" class="modal-list">
          ${rooms.length
            ? rooms.map((r) => {
                const t = roomTitle(r, state);
                const tag = r.type === 2 ? "群" : "私聊";
                return `
              <label class="check-row">
                <input type="radio" name="roomId" value="${r.id}" />
                <span><strong>${escapeHtml(t)}</strong> <span class="faint mono">[${escapeHtml(tag)}]</span></span>
              </label>`;
              }).join("")
            : `<p class="muted">还没有可推荐的聊天室</p>`}
          ${rooms.length ? `<button class="primary-button" type="submit" style="margin-top:8px">推荐</button>` : ""}
        </form>
      </section>
    </div>`;
  }
  // 分享歌曲：选目标聊天室（模式同推荐好友）
  if (modal.type === "share-song") {
    const song = modal.song || {};
    const rooms = (state.chat.rooms || []).slice();
    return `
    <div class="modal-overlay" data-action="close-modal">
      <section class="modal-card" data-action="stop">
        <div class="section-head">
          <h2>分享歌曲</h2>
          <button class="btn-icon" type="button" data-action="close-modal" title="关闭">✕</button>
        </div>
        <p class="muted" style="margin-bottom:8px">把 <strong>${escapeHtml(song.name || "歌曲")}</strong> 分享到哪个聊天室</p>
        <form id="share-song-form" class="modal-list">
          ${rooms.length
            ? rooms.map((r) => {
                const t = roomTitle(r, state);
                const tag = r.type === 2 ? "群" : "私聊";
                return `
              <label class="check-row">
                <input type="radio" name="roomId" value="${r.id}" />
                <span><strong>${escapeHtml(t)}</strong> <span class="faint mono">[${escapeHtml(tag)}]</span></span>
              </label>`;
              }).join("")
            : `<p class="muted">还没有聊天室</p>`}
          ${rooms.length ? `<button class="primary-button" type="submit" style="margin-top:8px">分享</button>` : ""}
        </form>
      </section>
    </div>`;
  }
  // 保存分享来的歌曲：选自己的歌单
  if (modal.type === "save-shared-song") {
    const song = modal.song || {};
    const playlists = state.music.playlists || [];
    return `
    <div class="modal-overlay" data-action="close-modal">
      <section class="modal-card" data-action="stop">
        <div class="section-head">
          <h2>保存到歌单</h2>
          <button class="btn-icon" type="button" data-action="close-modal" title="关闭">✕</button>
        </div>
        <p class="muted" style="margin-bottom:8px">保存 <strong>${escapeHtml(song.name || "歌曲")}</strong> 到</p>
        <form id="save-shared-song-form" class="modal-list">
          ${playlists.length
            ? playlists.map((p) => `
              <label class="check-row">
                <input type="radio" name="songlistId" value="${p.id}" />
                <span><strong>${escapeHtml(p.name)}</strong></span>
              </label>`).join("")
            : `<p class="muted">你还没有歌单，先去音乐页新建一个吧</p>`}
          ${playlists.length ? `<button class="primary-button" type="submit" style="margin-top:8px">保存</button>` : ""}
        </form>
      </section>
    </div>`;
  }
  const friends = state.friends || [];
  const type = modal.type;
  const inRoom = type === "invite" && modal.roomId
    ? (state.chat.membersByRoom[modal.roomId] || []).map((m) => String(m.userId))
    : [];
  const candidates = friends.filter((f) => !inRoom.includes(String(f.id)));
  const title = type === "create-group" ? "发起群聊" : "邀请成员进群";
  const formId = type === "create-group" ? "create-group-form" : "invite-form";
  return `
    <div class="modal-overlay" data-action="close-modal">
      <section class="modal-card" data-action="stop">
        <div class="section-head">
          <h2>${title}</h2>
          <button class="btn-icon" type="button" data-action="close-modal" title="关闭">✕</button>
        </div>
        ${type === "create-group" ? `
          <label class="field"><span>群聊名称</span>
            <input name="name" form="${formId}" placeholder="给群聊起个名字" required />
          </label>
          <div class="divider">选择成员</div>
        ` : ""}
        <form id="${formId}" class="modal-list">
          ${candidates.length
            ? candidates.map((f) => `
              <label class="check-row">
                <input type="checkbox" name="members" value="${f.id}" />
                <span class="avatar avatar--sm">${avatarInner(f)}</span>
                <span><strong>${escapeHtml(f.nickname)}</strong> <span class="faint mono">#${escapeHtml(f.id)}</span></span>
              </label>`).join("")
            : `<p class="muted">${type === "create-group" ? "还没有好友可以邀请" : "好友都已经在群里了"}</p>`}
          ${candidates.length ? `<button class="primary-button" type="submit" style="margin-top:8px">${type === "create-group" ? "创建群聊" : "邀请加入"}</button>` : ""}
        </form>
      </section>
    </div>
  `;
}

function renderChatPage(state) {
  const rooms = state.chat.rooms || [];
  const activeRoom = rooms.find((r) => String(r.id) === String(state.chat.activeRoomId)) || rooms[0] || null;
  const title = roomTitle(activeRoom, state);
  const activeMessages = activeRoom?.messages || [];

  const listHtml = rooms.length
    ? rooms.map((room) => {
        const last = (room.messages || []).at(-1);
        const t = roomTitle(room, state);
        const tag = room.type === 2 ? `<span class="room-type-tag">群</span>` : "";
        // 私聊显示对方头像（从好友列表按 peerUserId 反查），群聊用群名首字母
        const peerFriend = room.type === 1
          ? (state.friends || []).find((f) => String(f.id) === String(room.peerUserId))
          : null;
        const avatarContent = peerFriend ? avatarInner(peerFriend) : escapeHtml(initialsOf(t));
        return `
          <button class="conversation-item ${String(room.id) === String(state.chat.activeRoomId) ? "is-active" : ""}" type="button" data-room-id="${room.id}">
            <div class="avatar avatar--sm">${avatarContent}</div>
            <div class="conversation-item__body">
              <strong>${escapeHtml(t)} ${tag}</strong>
              <p>${escapeHtml(last?.type === 1 ? "[好友名片]" : (last?.content || "暂无消息"))}</p>
            </div>
          </button>`;
      }).join("")
    : `<div class="empty-state" style="margin:8px"><h3>还没有会话</h3><p>去好友列表发起聊天吧。</p></div>`;

  return renderAppShell({
    activePage: "chat",
    title: "消息",
    subtitle: state.chat.connected ? "● 已连接，消息实时收发" : "○ 正在连接聊天服务…",
    session: state.session,
    profile: state.profile,
    notice: state.ui.notice,
    noticeTone: state.ui.noticeTone,
    connected: state.chat.connected,
    bodyHtml: `
      <div class="chat-page">
        <aside class="chat-sidebar">
          <div class="section-head"><h2>会话</h2><span class="section-meta">${rooms.length}</span></div>
          <button class="primary-button btn-sm" type="button" data-action="open-modal" data-modal="create-group" style="margin-bottom:8px">＋ 发起群聊</button>
          ${listHtml}
        </aside>
        <section class="chat-stage">
          <header class="stage-header">
            <div>
              <h2>${escapeHtml(title)}</h2>
              <p class="muted">${activeRoom ? (activeRoom.type === 2 ? "群聊房间" : "私聊房间") : ""} ${activeRoom?.createTime ? "· 建于 " + escapeHtml(formatDateTime(activeRoom.createTime)) : ""}</p>
            </div>
            ${
              activeRoom && activeRoom.type === 2
                ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button class="ghost-button btn-sm" type="button" data-action="open-modal" data-modal="invite" data-room-id="${activeRoom.id}">邀请成员</button>
                    ${
                      String(activeRoom.ownerId) === String(state.session.userId)
                        ? `<button class="ghost-button btn-sm" type="button" data-action="rename-room" data-room-id="${activeRoom.id}">改名</button>
                           <button class="btn-danger btn-sm" type="button" data-action="dissolve-group" data-room-id="${activeRoom.id}">解散</button>`
                        : `<button class="btn-danger btn-sm" type="button" data-action="leave-group" data-room-id="${activeRoom.id}">退出群聊</button>`
                    }
                  </div>`
                : ""
            }
          </header>
          ${activeRoom && activeRoom.type === 2 ? renderGroupMembers(state, activeRoom.id) : ""}
          <div class="message-river" id="message-river">
            ${renderMessageList(activeRoom, state)}
          </div>
          ${
            activeRoom
              ? `<form class="composer" id="chat-draft-form">
                  <textarea name="content" rows="1" placeholder="${escapeHtml("写点什么，回车发送…")}" required></textarea>
                  <button class="primary-button" type="submit">发送</button>
                </form>`
              : `<div class="empty-state"><h3>选一个会话开始聊天</h3></div>`
          }
        </section>
      </div>
    `,
  });
}

// ════════════════ 好友页 ════════════════
function renderFriendsPage(state) {
  const friends = state.friends || [];
  const requests = state.friendRequests || [];
  const incoming = requests.filter((r) => r.direction === "incoming");
  const outgoing = requests.filter((r) => r.direction === "outgoing");

  return renderAppShell({
    activePage: "friends",
    title: "好友",
    subtitle: `${friends.length} 位好友 · ${incoming.length} 个待处理申请`,
    session: state.session,
    profile: state.profile,
    notice: state.ui.notice,
    noticeTone: state.ui.noticeTone,
    connected: state.chat.connected,
    bodyHtml: `
      <div class="friends-page">
        <section class="content-card stamped">
          <div class="section-head"><h2>添加好友</h2></div>
          <form id="friend-request-form" class="inline-field">
            <input name="friendId" inputmode="numeric" placeholder="输入对方用户 ID" required />
            <button class="primary-button" type="submit">发送申请</button>
          </form>
        </section>

        ${incoming.length || outgoing.length ? `
          <section class="content-card">
            <div class="section-head"><h2>好友申请</h2><span class="section-meta">${incoming.length + outgoing.length}</span></div>
            <div class="list-grid">
              ${incoming.map((r) => `
                <div class="request-card">
                  <div class="avatar avatar--sm">${avatarInner(r.user)}</div>
                  <div style="flex:1;min-width:0">
                    <strong style="font-family:var(--font-display)">${escapeHtml(r.user?.nickname || "用户")}</strong>
                    <span class="friend-card__account"> #${escapeHtml(r.user?.id)} · ${escapeHtml(relativeTime(r.requestTime))}</span>
                  </div>
                  <span class="request-card__dir request-card__dir--in">想加你</span>
                  <div class="friend-card__actions">
                    <button class="primary-button btn-sm" type="button" data-action="accept-friend" data-friend-id="${escapeHtml(r.user?.id)}">同意</button>
                    <button class="btn-danger btn-sm" type="button" data-action="reject-friend" data-friend-id="${escapeHtml(r.user?.id)}">拒绝</button>
                  </div>
                </div>`).join("")}
              ${outgoing.map((r) => `
                <div class="request-card">
                  <div class="avatar avatar--sm">${avatarInner(r.user)}</div>
                  <div style="flex:1;min-width:0">
                    <strong style="font-family:var(--font-display)">${escapeHtml(r.user?.nickname || "用户")}</strong>
                    <span class="friend-card__account"> #${escapeHtml(r.user?.id)} · ${escapeHtml(relativeTime(r.requestTime))}</span>
                  </div>
                  <span class="request-card__dir request-card__dir--out">等待通过</span>
                </div>`).join("")}
            </div>
          </section>` : ""}

        <section class="content-card">
          <div class="section-head">
            <h2>好友列表</h2>
            <div style="display:flex;gap:8px;align-items:center">
              <span class="section-meta">${friends.length} 位</span>
              <button class="ghost-button btn-sm" type="button" data-action="refresh-friends">刷新</button>
            </div>
          </div>
          <div class="list-grid">
            ${friends.length
              ? friends.map((f) => `
                <article class="friend-card">
                  <div class="avatar">${avatarInner(f)}</div>
                  <div class="friend-card__main">
                    <h3>${escapeHtml(f.nickname || "未命名")}</h3>
                    <p>${escapeHtml(f.selfIntroduction || "这个人很神秘")}</p>
                    <span class="friend-card__account">#${escapeHtml(f.id)} · ${escapeHtml(f.account || "")}</span>
                  </div>
                  <div class="friend-card__actions">
                    <button class="primary-button btn-sm" type="button" data-action="message-friend" data-friend-id="${escapeHtml(f.id)}">发消息</button>
                    <button class="ghost-button btn-sm" type="button" data-action="open-modal" data-modal="recommend-friend" data-friend-id="${escapeHtml(f.id)}">推荐</button>
                    <button class="btn-danger btn-sm" type="button" data-action="delete-friend" data-friend-id="${escapeHtml(f.id)}">删除</button>
                  </div>
                </article>`).join("")
              : `<div class="empty-state"><div class="empty-state__icon">♪</div><h3>还没有好友</h3><p>用对方的用户 ID 发起第一个申请吧。</p></div>`}
          </div>
        </section>
      </div>
    `,
  });
}

// ════════════════ 资料页 ════════════════
function renderProfilePage(state) {
  const profile = state.profile || {};
  const name = profile.nickname || state.session.nickname || "未登录";
  const editing = state.ui.editingProfile;

  return renderAppShell({
    activePage: "profile",
    title: "我的资料",
    subtitle: editing ? "正在编辑资料" : "这张唱片，属于你",
    session: state.session,
    profile: state.profile,
    notice: state.ui.notice,
    noticeTone: state.ui.noticeTone,
    connected: state.chat.connected,
    bodyHtml: `
      <div class="profile-page">
        ${
          editing
            ? `<section class="content-card profile-card">
              <div class="section-head"><h2>编辑资料</h2></div>
              <form id="profile-edit-form" class="auth-form">
                <label class="field"><span>昵称</span>
                  <input name="nickname" required value="${escapeHtml(profile.nickname || "")}" />
                </label>
                <div class="field-grid">
                  <label class="field"><span>性别</span>
                    <select name="sex">
                      <option value="保密" ${profile.sex === "保密" ? "selected" : ""}>保密</option>
                      <option value="男" ${profile.sex === "男" ? "selected" : ""}>男</option>
                      <option value="女" ${profile.sex === "女" ? "selected" : ""}>女</option>
                    </select>
                  </label>
                  <label class="field"><span>账号（不可修改）</span>
                    <input value="${escapeHtml(profile.account || "")}" disabled />
                  </label>
                </div>
                <label class="field"><span>个人介绍</span>
                  <textarea name="selfIntroduction" rows="3">${escapeHtml(profile.selfIntroduction || "")}</textarea>
                </label>
                <div style="display:flex;gap:10px">
                  <button class="primary-button ${state.ui.loading ? "is-loading" : ""}" type="submit">${state.ui.loading ? "保存中…" : "保存修改"}</button>
                  <button class="ghost-button" type="button" data-action="cancel-edit-profile">取消</button>
                </div>
              </form>
            </section>`
            : `<section class="content-card profile-card">
              <div class="profile-card__hero">
                <label class="avatar avatar--lg avatar--editable" title="点击更换头像">
                  <input type="file" name="avatar" accept="image/*" />
                  ${avatarInner(profile)}
                  <span class="avatar__hint">更换头像</span>
                </label>
                <div style="flex:1">
                  <span class="eyebrow">Member</span>
                  <h2>${escapeHtml(name)}</h2>
                  <p class="muted">${escapeHtml(profile.account ? "账号 " + profile.account : "登录后显示账号")}</p>
                </div>
                <div style="display:flex;gap:8px">
                  <button class="ghost-button btn-sm" type="button" data-action="refresh-profile">刷新</button>
                  <button class="ghost-button btn-sm" type="button" data-action="edit-profile">编辑资料</button>
                  <button class="primary-button btn-sm" type="button" data-action="open-modal" data-modal="password">修改密码</button>
                </div>
              </div>
            </section>
            <section class="content-card details-grid">
              <article class="detail-item"><span>昵称</span><strong>${escapeHtml(profile.nickname || "—")}</strong></article>
              <article class="detail-item"><span>性别</span><strong>${escapeHtml(profile.sex || "—")}</strong></article>
              <article class="detail-item"><span>账号</span><strong class="mono">${escapeHtml(profile.account || "—")}</strong></article>
              <article class="detail-item"><span>用户 ID</span><strong class="mono">#${escapeHtml(state.session.userId ?? "—")}</strong></article>
              <article class="detail-item detail-item--wide"><span>个人介绍</span><strong class="serif-italic">${escapeHtml(profile.selfIntroduction || "这个人很神秘，什么都没留下。")}</strong></article>
            </section>`
        }
      </div>
    `,
  });
}

// ════════════════ 音乐页 ════════════════
function renderMusicPage(state) {
  const playlists = state.music.playlists || [];
  const activeId = state.music.activePlaylistId;
  const activePlaylist = playlists.find((p) => String(p.id) === String(activeId)) || playlists[0] || null;
  const songs = (activePlaylist && state.music.songsByPlaylist[activePlaylist.id]) || [];
  const player = state.music.player;
  const song = player.currentSong;
  const tab = state.ui.musicTab || "tracks";
  const pct = player.duration ? Math.min(100, (player.currentTime / player.duration) * 100) : 0;

  const listHtml = playlists.length
    ? playlists.map((p) => {
        const cnt = state.music.songsByPlaylist[p.id]?.length ?? "—";
        return `
          <div class="playlist-card ${String(p.id) === String(activePlaylist?.id) ? "is-active" : ""}">
            <button type="button" class="playlist-card__title" data-songlist-id="${p.id}" style="border:0;background:none;text-align:left;cursor:pointer;color:inherit;padding:0">
              <span>${escapeHtml(p.name || "未命名歌单")}</span>
              <span class="playlist-card__count">${cnt} 首</span>
            </button>
            <div class="playlist-card__time">${escapeHtml(relativeTime(p.createTime))}</div>
            <div class="playlist-card__menu">
              <button class="ghost-button btn-sm" type="button" data-action="rename-songlist" data-songlist-id="${p.id}">重命名</button>
              <button class="btn-danger btn-sm" type="button" data-action="delete-songlist" data-songlist-id="${p.id}">删除</button>
            </div>
          </div>`;
      }).join("")
    : `<div class="empty-state"><div class="empty-state__icon">♪</div><h3>还没有歌单</h3><p>新建一张，开始收藏你的黑胶。</p></div>`;

  return renderAppShell({
    activePage: "music",
    title: "音乐",
    subtitle: activePlaylist ? `当前歌单 · ${activePlaylist.name}` : "选一张唱片，转起来",
    session: state.session,
    profile: state.profile,
    notice: state.ui.notice,
    noticeTone: state.ui.noticeTone,
    connected: state.chat.connected,
    bodyHtml: `
      <div class="music-page">
        <aside class="playlist-sidebar">
          <div class="section-head"><h2>歌单</h2></div>
          <button class="primary-button btn-sm" type="button" data-action="new-songlist" style="margin-bottom:6px">＋ 新建歌单</button>
          <div class="playlist-list">${listHtml}</div>
        </aside>

        <section class="player-stage">
          ${activePlaylist ? `
            <div class="player-visual">
              <div class="vinyl-wrap">
                <div class="vinyl-disc ${player.isPlaying ? "is-playing" : ""}"></div>
                <div class="tonearm ${player.isPlaying ? "is-on" : ""}">
                  <div class="tonearm__shaft"></div>
                  <div class="tonearm__head"></div>
                  <div class="tonearm__base"></div>
                </div>
              </div>
              <div class="now-playing">
                <span class="now-playing__eyebrow">${player.isPlaying ? "Now Playing" : "Standby"}</span>
                ${song
                  ? `<h2 class="now-playing__title">${escapeHtml(song.name)}${song.artist ? `<br/><em>${escapeHtml(song.artist)}</em>` : ""}</h2>
                     <p class="now-playing__artist">选自《${escapeHtml(activePlaylist.name)}》</p>`
                  : `<h2 class="now-playing__title"><em>静默中</em></h2><p class="now-playing__empty">从曲目里选一首，落下唱针。</p>`}
              </div>
            </div>

            <div class="player-controls">
              <button class="player-btn" type="button" data-action="prev" title="上一首">⏮</button>
              <button class="player-btn player-btn--play" type="button" data-action="toggle-play">${player.isPlaying ? "⏸" : "▶"}</button>
              <button class="player-btn" type="button" data-action="next" title="下一首">⏭</button>
              <div class="player-progress">
                <div class="progress-track" id="progress-track" data-action="seek">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <div class="progress-times">
                  <span>${escapeHtml(formatDuration(player.currentTime))}</span>
                  <span>${escapeHtml(formatDuration(player.duration || song?.duration))}</span>
                </div>
              </div>
            </div>

            <div class="divider">${tab === "tracks" ? "曲目" : "上传新歌"}</div>
            <div style="display:flex;gap:8px">
              <button class="ghost-button btn-sm ${tab === "tracks" ? "is-active" : ""}" data-action="tab-tracks" type="button" style="${tab === "tracks" ? "border-color:var(--amber);color:var(--amber-deep)" : ""}">曲目列表</button>
              <button class="ghost-button btn-sm ${tab === "upload" ? "is-active" : ""}" data-action="tab-upload" type="button" style="${tab === "upload" ? "border-color:var(--amber);color:var(--amber-deep)" : ""}">上传歌曲</button>
            </div>

            ${tab === "tracks" ? `
              <div class="track-table">
                ${songs.length ? songs.map((s, i) => `
                  <div class="track-row ${String(song?.id) === String(s.id) ? "is-playing" : ""}" data-action="play-song" data-song-id="${s.id}">
                    <span class="track-row__num">${String(song?.id) === String(s.id) && player.isPlaying ? "♪" : i + 1}</span>
                    <div class="track-row__main">
                      <strong>${escapeHtml(s.name)}</strong>
                      <p>${escapeHtml(s.artist || "未知歌手")}</p>
                    </div>
                    <span class="track-row__dur">${escapeHtml(formatDuration(s.duration))}</span>
                    <div class="track-row__act" style="display:flex;gap:6px;align-items:center">
                      <button class="btn-icon btn-sm" type="button" data-action="share-song" data-song-id="${s.id}" title="分享" style="width:32px;height:32px;min-height:32px">↗</button>
                      <button class="btn-icon btn-sm" type="button" data-action="edit-song" data-song-id="${s.id}" title="编辑" style="width:32px;height:32px;min-height:32px">✎</button>
                      <button class="btn-icon btn-sm" type="button" data-action="delete-song" data-song-id="${s.id}" title="删除" style="width:32px;height:32px;min-height:32px">✕</button>
                    </div>
                  </div>`).join("")
                : `<div class="empty-state"><div class="empty-state__icon">♪</div><h3>歌单还是空的</h3><p>切到「上传歌曲」添加第一首。</p></div>`}
              </div>`
            : `
              <form id="song-upload-form" class="content-card" style="display:grid;gap:14px">
                <label class="file-drop" id="file-drop">
                  <input type="file" name="file" accept="audio/*" required />
                  <div class="file-drop__icon">♪</div>
                  <strong style="font-family:var(--font-display)" id="file-drop-label">点击选择音频文件</strong>
                  <p class="muted" style="margin:4px 0 0;font-size:0.84rem">支持 mp3 / wav / ogg，单文件 ≤ 50MB</p>
                </label>
                <div class="field-grid">
                  <label class="field"><span>歌曲名（可选）</span><input name="name" placeholder="留空用文件名" /></label>
                  <label class="field"><span>歌手（可选）</span><input name="artist" placeholder="演唱者" /></label>
                </div>
                <button class="primary-button" type="submit">上传到《${escapeHtml(activePlaylist.name)}》</button>
              </form>`}
          ` : `
            <div class="empty-state" style="padding:60px">
              <div class="empty-state__icon" style="font-size:2.4rem">♪</div>
              <h2 style="font-family:var(--font-display)">还没有歌单</h2>
              <p>在左侧新建一张歌单，开始收藏你的黑胶唱片。</p>
              <button class="primary-button" type="button" data-action="new-songlist" style="margin-top:14px">＋ 新建第一张歌单</button>
            </div>
          `}
        </section>
      </div>
    `,
  });
}

// ════════════════ 分发 ════════════════
export function renderCurrentPage(root, state) {
  const page = state.ui.currentPage;

  if (page === "login" || page === "register") {
    root.innerHTML = renderLoginPage({ mode: page, loading: state.ui.loading, notice: state.ui.notice, noticeTone: state.ui.noticeTone });
    return;
  }
  if (page === "landing") {
    root.innerHTML = renderLandingPage();
    return;
  }

  const renderers = { chat: renderChatPage, friends: renderFriendsPage, profile: renderProfilePage, music: renderMusicPage };
  const fn = renderers[page] || renderLandingPage;
  root.innerHTML = fn(state);

  // 模态弹窗（建群/邀请）
  if (state.ui.modal) root.innerHTML += renderModal(state);

  // 聊天页：滚到底
  if (page === "chat") {
    const river = root.querySelector("#message-river");
    if (river) river.scrollTop = river.scrollHeight;
  }
}
