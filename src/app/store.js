// ═══════════════════════════════════════════════════════════════
// 全局 state —— 真实后端数据，session 持久化 + cookie token(WS 用)
// ═══════════════════════════════════════════════════════════════

const STORAGE_KEY = "zinc-talk-fronted-session";

export function createInitialState(pageName = "landing") {
  return {
    session: { token: "", userId: null, nickname: "" },
    profile: null,                 // 当前用户 User
    friends: [],                   // 好友 User[]
    friendRequests: [],            // { user, direction:"incoming"|"outgoing", requestTime }

    chat: {
      rooms: [],                   // ChatRoom[]（每个 room 前端挂 messages:[]）
      activeRoomId: null,
      peerNameByRoom: {},          // 私聊对方昵称缓存 { [roomId]: name }
      membersByRoom: {},           // 群成员缓存 { [roomId]: ChatRoomMember[] }
      connected: false,            // WS 是否在线
    },

    music: {
      playlists: [],               // Songlist[]
      activePlaylistId: null,
      songsByPlaylist: {},         // { [songlistId]: Song[] }
      player: {
        currentSong: null,         // 当前播放的 Song
        isPlaying: false,
        currentTime: 0,
        duration: 0,
      },
    },

    ui: {
      currentPage: pageName,
      loading: false,
      notice: "",
      noticeTone: "neutral",
      liveBackend: true,
      authMode: "login",           // login | register
      musicTab: "tracks",          // tracks | upload
      editingProfile: false,       // 资料页是否处于编辑模式
      modal: null,                 // null | { type: "create-group"|"invite", roomId? }
    },
  };
}

// ─── 会话持久化（localStorage）───
export function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

// ─── cookie token —— WebSocket 握手用（后端只读 cookie 里的 token）
// cookie 按 host 匹配、不区分端口，所以 localhost:4173 写的 cookie，
// 连 ws://localhost:3800/chat 时浏览器会自动带上。
export function writeCookieToken(token) {
  if (!token) return;
  document.cookie = `token=${encodeURIComponent(token)}; path=/; max-age=86400; SameSite=Lax`;
}

export function clearCookieToken() {
  document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
}
