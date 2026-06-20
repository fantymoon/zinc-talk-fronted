// ═══════════════════════════════════════════════════════════════
// API 层 —— 全量对接后端，统一 Result 归一化，Bearer token，/proxy 前缀
// ═══════════════════════════════════════════════════════════════

export function normalizeResult(payload) {
  return {
    ok: payload?.code === 200,
    message: payload?.message ?? "",
    data: payload?.data ?? null,
  };
}

export function buildAuthHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// 兼容多种 LocalDateTime 序列化（ISO / "yyyy-MM-dd HH:mm:ss" / Jackson 数组）
function jsonHeaders(token, extra = {}) {
  return {
    "Content-Type": "application/json",
    ...buildAuthHeaders(token),
    ...extra,
  };
}

async function request(path, options = {}) {
  try {
    const response = await fetch(`/proxy${path}`, options);
    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { code: 500, message: "服务器返回了非 JSON 内容", data: null };
    }
    // HTTP 层错误且无业务 code（如 401/403/404）
    if (!response.ok && (payload == null || payload.code === undefined)) {
      return { ok: false, message: payload?.message || `请求失败（${response.status}）`, data: null };
    }
    return normalizeResult(payload);
  } catch (err) {
    return { ok: false, message: err?.message || "网络异常，请检查后端是否启动", data: null };
  }
}

function post(token, path, body) {
  return request(path, { method: "POST", headers: jsonHeaders(token), body: JSON.stringify(body) });
}
function put(token, path, body) {
  return request(path, { method: "PUT", headers: jsonHeaders(token), body: JSON.stringify(body) });
}
function del(token, path) {
  return request(path, { method: "DELETE", headers: buildAuthHeaders(token) });
}
function get(token, path) {
  return request(path, { headers: buildAuthHeaders(token) });
}

export function sessionFromLogin(data) {
  return {
    token: data?.token ?? "",
    userId: data?.userId ?? null,
    nickname: data?.nickname ?? "",
  };
}

// ─── 用户模块 ───
export const login = (account, password) => post(null, "/api/user/login", { account, password });
export const register = (user) => post(null, "/api/user/register", user);
export const getUserInfo = (token) => get(token, "/api/user/info");
export const updateProfile = (token, user) => put(token, "/api/user/profile", user);
export const updatePassword = (token, oldPassword, newPassword) =>
  put(token, "/api/user/password", { oldPassword, newPassword });

// 上传头像 —— multipart/form-data（不要手动设 Content-Type，让浏览器加 boundary）
export async function uploadAvatar(token, file) {
  const fd = new FormData();
  fd.append("file", file);
  return request("/api/user/avatar", {
    method: "POST",
    headers: buildAuthHeaders(token),
    body: fd,
  });
}

// ─── 好友模块 ───
export const getFriendList = (token) => get(token, "/api/friend/list");
export const sendFriendRequest = (token, friendId) => post(token, "/api/friend/request", { friendId });
export const getFriendRequests = (token) => get(token, "/api/friend/requests");
export const acceptFriend = (token, friendId) => post(token, "/api/friend/accept", { friendId });
export const rejectFriend = (token, friendId) => post(token, "/api/friend/reject", { friendId });
export const deleteFriend = (token, friendId) => del(token, `/api/friend/${friendId}`);

// ─── 聊天室模块 ───
export const getOrCreatePrivateRoom = (token, friendId) => post(token, "/api/chat/room/private", { friendId });
export const createGroupRoom = (token, name, memberIds) => post(token, "/api/chat/room/group", { name, memberIds });
export const inviteMembers = (token, roomId, memberIds) => post(token, `/api/chat/room/${roomId}/invite`, { memberIds });
export const leaveGroup = (token, roomId) => post(token, `/api/chat/room/${roomId}/leave`, {});
export const dissolveGroup = (token, roomId) => del(token, `/api/chat/room/${roomId}`);
export const getRoomMembers = (token, roomId) => get(token, `/api/chat/room/${roomId}/members`);
export const getMyRooms = (token) => get(token, "/api/chat/room/list");
export const updateGroupRoom = (token, roomId, name) => put(token, `/api/chat/room/${roomId}`, { name });

// ─── 消息模块 ───
export const getMessages = (token, roomId) => get(token, `/api/message/${roomId}`);

// ─── 歌单模块 ───
export const createSonglist = (token, name) => post(token, "/api/songlist", { name });
export const getMySonglists = (token) => get(token, "/api/songlist/mine");
export const updateSonglist = (token, songlistId, name) => put(token, `/api/songlist/${songlistId}`, { name });
export const deleteSonglist = (token, songlistId) => del(token, `/api/songlist/${songlistId}`);

// ─── 歌曲模块 ───
export const getSongDetail = (token, songId) => get(token, `/api/song/${songId}`);
export const deleteSong = (token, songId) => del(token, `/api/song/${songId}`);
export const updateSong = (token, songId, song) => put(token, `/api/song/${songId}`, song);
export const getSonglistSongs = (token, songlistId) => get(token, `/api/song/list/${songlistId}`);

// 保存分享来的歌曲到自己的歌单（复用 url，不上传文件）
export const saveSharedSong = (token, song) =>
  post(token, "/api/song/share", {
    songlistId: song.songlistId,
    name: song.name,
    artist: song.artist,
    duration: song.duration,
    url: song.url,
  });

// 上传歌曲 —— multipart/form-data（不要手动设 Content-Type，让浏览器加 boundary）
export async function uploadSong(token, { file, songlistId, name, artist, duration }) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("songlistId", String(songlistId));
  if (name) fd.append("name", name);
  if (artist) fd.append("artist", artist);
  if (duration != null) fd.append("duration", String(duration));
  return request("/api/song/upload", {
    method: "POST",
    headers: buildAuthHeaders(token),
    body: fd,
  });
}
