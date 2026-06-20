// ═══════════════════════════════════════════════════════════════
// 控制器 —— 事件委托 + 业务编排 + WebSocket + 播放器
// ═══════════════════════════════════════════════════════════════
import {
  login, register, getUserInfo, getFriendList,
  sendFriendRequest, getFriendRequests, acceptFriend, rejectFriend, deleteFriend,
  getOrCreatePrivateRoom, createGroupRoom, getMyRooms, getMessages, updateGroupRoom,
  inviteMembers, leaveGroup, dissolveGroup, getRoomMembers,
  createSonglist, getMySonglists, updateSonglist, deleteSonglist,
  getSonglistSongs, uploadSong, deleteSong, updateSong, sessionFromLogin,
  updateProfile, updatePassword, uploadAvatar, saveSharedSong,
} from "../lib/api.js";
import { createChatSocket } from "../lib/ws.js";
import { loadSession, saveSession, clearSession, writeCookieToken, clearCookieToken } from "./store.js";
import { resolveLandingPath } from "./site.js";
import { formatDuration } from "../lib/format.js";

const APP_PAGES = new Set(["chat", "friends", "profile", "music"]);
const AUTH_PAGES = new Set(["login", "register"]);

const formToObject = (form) => Object.fromEntries(new FormData(form).entries());
const go = (path) => { if (location.pathname !== path) location.assign(path); };

export function createController({ root, state, setState, rerender }) {
  // ─── 恢复会话 ───
  const stored = loadSession();
  if (stored?.token) setState((d) => { d.session = stored; });

  // ─── 提示工具 ───
  const notice = (msg, tone = "neutral") => { setState((d) => { d.ui.notice = msg; d.ui.noticeTone = tone; }); rerender(); };
  const quiet = () => { setState((d) => { d.ui.notice = ""; }); rerender(); };

  // ═════════ 播放器（独立 audio，不受 rerender 影响）═══════
  const audio = new Audio();
  audio.preload = "metadata";

  function updateProgressDom() {
    const p = state.music.player;
    const fill = root.querySelector(".progress-fill");
    const times = root.querySelectorAll(".progress-times span");
    const pct = p.duration ? Math.min(100, (p.currentTime / p.duration) * 100) : 0;
    if (fill) fill.style.width = `${pct}%`;
    if (times[0]) times[0].textContent = formatDuration(p.currentTime);
    if (times[1]) times[1].textContent = formatDuration(p.duration || p.currentSong?.duration || 0);
  }
  function updatePlayStateDom() {
    const playing = !audio.paused && !audio.ended;
    setState((d) => { d.music.player.isPlaying = playing; });
    const disc = root.querySelector(".vinyl-disc");
    const arm = root.querySelector(".tonearm");
    const btn = root.querySelector(".player-btn--play");
    const eb = root.querySelector(".now-playing__eyebrow");
    if (disc) disc.classList.toggle("is-playing", playing);
    if (arm) arm.classList.toggle("is-on", playing);
    if (btn) btn.textContent = playing ? "⏸" : "▶";
    if (eb) eb.textContent = playing ? "Now Playing" : "Standby";
  }
  audio.addEventListener("timeupdate", () => { setState((d) => { d.music.player.currentTime = audio.currentTime || 0; }); updateProgressDom(); });
  audio.addEventListener("loadedmetadata", () => { setState((d) => { d.music.player.duration = audio.duration || 0; }); updateProgressDom(); });
  audio.addEventListener("play", updatePlayStateDom);
  audio.addEventListener("pause", updatePlayStateDom);
  audio.addEventListener("ended", () => { nextTrack(); });

  function currentSongs() {
    const id = state.music.activePlaylistId;
    return (id && state.music.songsByPlaylist[id]) || [];
  }
  // 从当前会话消息里找一条音乐分享消息（试听/保存用）
  function findSharedSong(messageId) {
    const room = state.chat.rooms.find((r) => String(r.id) === String(state.chat.activeRoomId));
    return (room?.messages || []).find((m) => String(m.id) === String(messageId) && m.type === 2);
  }
  function playSong(song) {
    if (!song?.url) { notice("这首歌没有可播放的文件", "warning"); return; }
    setState((d) => { d.music.player.currentSong = song; d.music.player.currentTime = 0; d.music.player.isPlaying = true; });
    rerender();
    audio.src = `/proxy${song.url}`;
    audio.play().catch((err) => notice("播放失败：" + (err?.message || "无法解码音频"), "danger"));
  }
  function togglePlay() {
    if (!state.music.player.currentSong) { const s = currentSongs()[0]; if (s) return playSong(s); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function nextTrack() {
    const songs = currentSongs();
    if (!songs.length) return;
    const idx = songs.findIndex((s) => String(s.id) === String(state.music.player.currentSong?.id));
    const next = songs[(idx + 1) % songs.length];
    if (next) playSong(next);
  }
  function prevTrack() {
    const songs = currentSongs();
    if (!songs.length) return;
    const idx = songs.findIndex((s) => String(s.id) === String(state.music.player.currentSong?.id));
    const prev = songs[(idx - 1 + songs.length) % songs.length];
    if (prev) playSong(prev);
  }
  function seekTo(ratio) {
    const dur = audio.duration || state.music.player.duration || 0;
    if (dur) { audio.currentTime = Math.max(0, Math.min(dur, ratio * dur)); updateProgressDom(); }
  }

  // ═════════ 数据加载 ═════════
  async function loadProfileAndFriends() {
    if (!state.session.token) return;
    const [info, friends] = await Promise.all([getUserInfo(state.session.token), getFriendList(state.session.token)]);
    setState((d) => {
      d.profile = info.ok ? info.data : null;
      d.friends = friends.ok ? friends.data : [];
      d.ui.liveBackend = info.ok || friends.ok;
    });
    if (!info.ok) notice(info.message || "无法获取用户信息", "danger");
    rerender();
  }
  async function loadRequests() {
    if (!state.session.token) return;
    const res = await getFriendRequests(state.session.token);
    setState((d) => { d.friendRequests = res.ok ? (res.data || []) : []; });
    rerender();
  }
  async function loadRooms() {
    if (!state.session.token) return;
    const res = await getMyRooms(state.session.token);
    const rooms = res.ok ? (res.data || []) : [];
    setState((d) => {
      d.chat.rooms = rooms.map((r) => ({ ...r, messages: r.messages || [] }));
      const pending = Number(new URLSearchParams(location.search).get("room"));
      const peer = new URLSearchParams(location.search).get("peer");
      if (pending) {
        d.chat.activeRoomId = pending;
        if (peer) d.chat.peerNameByRoom[pending] = peer;
      } else if (rooms.length && !d.chat.activeRoomId) {
        d.chat.activeRoomId = rooms[0].id;
      }
    });
    rerender();
    const activeId = state.chat.activeRoomId;
    if (activeId) await loadMessages(activeId);
  }
  async function loadMessages(roomId) {
    const res = await getMessages(state.session.token, roomId);
    if (!res.ok) { notice(res.message || "无法加载历史消息", "danger"); return; }
    setState((d) => {
      const room = d.chat.rooms.find((r) => String(r.id) === String(roomId));
      if (room) room.messages = res.data || [];
    });
    rerender();
    // 群聊顺便拉成员列表
    const room = state.chat.rooms.find((r) => String(r.id) === String(roomId));
    if (room && room.type === 2) await loadMembers(roomId);
  }

  async function loadMembers(roomId) {
    const res = await getRoomMembers(state.session.token, roomId);
    setState((d) => { d.chat.membersByRoom[roomId] = res.ok ? (res.data || []) : []; });
    rerender();
  }
  async function loadSonglists() {
    if (!state.session.token) return;
    const res = await getMySonglists(state.session.token);
    const lists = res.ok ? (res.data || []) : [];
    setState((d) => {
      d.music.playlists = lists;
      if (!d.music.activePlaylistId && lists.length) d.music.activePlaylistId = lists[0].id;
    });
    rerender();
    if (state.music.activePlaylistId) await loadSongs(state.music.activePlaylistId);
  }
  async function loadSongs(songlistId) {
    const res = await getSonglistSongs(state.session.token, songlistId);
    setState((d) => { d.music.songsByPlaylist[songlistId] = res.ok ? (res.data || []) : []; });
    rerender();
  }

  // ═════════ WebSocket ═════════
  let socket = null;
  function connectChat() {
    if (socket || !state.session.token) return;
    writeCookieToken(state.session.token);   // 进聊天页刷新 cookie，WS 握手需要
    socket = createChatSocket({
      onOpen: () => { setState((d) => { d.chat.connected = true; }); rerender(); },
      onClose: () => { setState((d) => { d.chat.connected = false; }); rerender(); },
      onMessage: (msg) => {
        setState((d) => {
          const room = d.chat.rooms.find((r) => String(r.id) === String(msg.roomId));
          if (room) {
            const exists = room.messages.some((m) => String(m.id) === String(msg.messageId));
            if (!exists) room.messages.push({ id: msg.messageId, roomId: msg.roomId, senderId: msg.senderId, senderName: msg.senderName, content: msg.content, sendTime: msg.sendTime });
          }
        });
        // 只在当前会话窗口才重绘
        if (String(state.chat.activeRoomId) === String(msg.roomId)) rerender();
      },
      onShareFriend: (msg) => {
        setState((d) => {
          const room = d.chat.rooms.find((r) => String(r.id) === String(msg.roomId));
          if (room) {
            const exists = room.messages.some((m) => String(m.id) === String(msg.messageId));
            if (!exists) room.messages.push({
              id: msg.messageId, roomId: msg.roomId, senderId: msg.senderId, senderName: msg.senderName,
              type: 1, extra: String(msg.friendUserId),
              friendUserId: msg.friendUserId, friendNickname: msg.friendNickname,
              friendAvatar: msg.friendAvatar, friendAccount: msg.friendAccount,
              content: "[好友推荐]", sendTime: msg.sendTime,
            });
          }
        });
        if (String(state.chat.activeRoomId) === String(msg.roomId)) rerender();
      },
      onShareMusic: (msg) => {
        setState((d) => {
          const room = d.chat.rooms.find((r) => String(r.id) === String(msg.roomId));
          if (room) {
            const exists = room.messages.some((m) => String(m.id) === String(msg.messageId));
            if (!exists) room.messages.push({
              id: msg.messageId, roomId: msg.roomId, senderId: msg.senderId, senderName: msg.senderName,
              type: 2,
              songId: msg.songId, songName: msg.songName, songArtist: msg.songArtist,
              songUrl: msg.songUrl, songDuration: msg.songDuration,
              content: "[音乐分享]", sendTime: msg.sendTime,
            });
          }
        });
        if (String(state.chat.activeRoomId) === String(msg.roomId)) rerender();
      },
      onSystem: (r) => notice(r.message || "发送失败", "danger"),
    });
  }

  // ═════════ 表单提交 ═════════
  async function onSubmitLogin(form) {
    const v = formToObject(form);
    setState((d) => { d.ui.loading = true; d.ui.notice = ""; });
    rerender();
    const res = await login(v.account, v.password);
    if (!res.ok) { setState((d) => { d.ui.loading = false; }); notice(res.message || "登录失败", "danger"); return; }
    const session = sessionFromLogin(res.data);
    saveSession(session);
    writeCookieToken(session.token);   // WS 握手需要 cookie
    setState((d) => { d.session = session; d.ui.loading = false; });
    go("/chat.html");
  }

  async function onSubmitRegister(form) {
    const v = formToObject(form);
    setState((d) => { d.ui.loading = true; d.ui.notice = ""; });
    rerender();
    const res = await register(v);
    setState((d) => { d.ui.loading = false; });
    if (res.ok) {
      notice("注册成功，去登录吧。", "success");
      setTimeout(() => go("/login.html"), 700);
    } else {
      notice(res.message || "注册失败", "danger");
    }
  }

  async function onSubmitFriendRequest(form) {
    if (!state.session.token) return go("/login.html");
    const v = formToObject(form);
    const res = await sendFriendRequest(state.session.token, Number(v.friendId));
    notice(res.ok ? "好友申请已发送" : (res.message || "发送失败"), res.ok ? "success" : "danger");
    if (res.ok) { form.reset(); await loadRequests(); }
  }

  async function onSubmitChatDraft(form) {
    const v = formToObject(form);
    const content = String(v.content ?? "").trim();
    if (!content) return;
    const roomId = state.chat.activeRoomId;
    if (!roomId) { notice("请先选择一个会话", "warning"); return; }
    if (!socket?.isConnected()) { notice("聊天尚未连接，稍后再试", "warning"); return; }
    const ok = socket.send(roomId, content);
    if (!ok) notice("发送失败：连接未就绪", "danger");
    form.reset();
    // 不本地 push —— 后端会把消息广播回发送者自己，由 onMessage 渲染
  }

  async function onSubmitSongUpload(form) {
    const v = formToObject(form);
    const fileInput = form.querySelector('input[type="file"]');
    const file = fileInput?.files?.[0];
    if (!file) { notice("请先选择音频文件", "warning"); return; }
    setState((d) => { d.ui.loading = true; });
    const res = await uploadSong(state.session.token, {
      file,
      songlistId: state.music.activePlaylistId,
      name: v.name, artist: v.artist,
    });
    setState((d) => { d.ui.loading = false; });
    if (res.ok) {
      notice(`已上传《${res.data?.name || file.name}》`, "success");
      form.reset();
      const drop = root.querySelector("#file-drop-label");
      if (drop) drop.textContent = "点击选择音频文件";
      await loadSongs(state.music.activePlaylistId);
    } else {
      notice(res.message || "上传失败", "danger");
    }
  }

  async function onSubmitCreateSonglist(form) {
    const v = formToObject(form);
    const res = await createSonglist(state.session.token, v.name);
    if (res.ok) { quiet(); await loadSonglists(); }
    else notice(res.message || "创建失败", "danger");
  }

  async function onSubmitProfileEdit(form) {
    const v = formToObject(form);
    setState((d) => { d.ui.loading = true; });
    const res = await updateProfile(state.session.token, {
      nickname: v.nickname,
      sex: v.sex,
      selfIntroduction: v.selfIntroduction,
    });
    setState((d) => { d.ui.loading = false; });
    if (res.ok) {
      setState((d) => { d.ui.editingProfile = false; });
      notice("资料已更新", "success");
      await loadProfileAndFriends();
    } else {
      notice(res.message || "更新失败", "danger");
    }
  }

  async function onSubmitPassword(form) {
    const v = formToObject(form);
    if (!v.oldPassword) { notice("请输入旧密码", "warning"); return; }
    if (!v.newPassword || String(v.newPassword).length < 6) { notice("新密码至少 6 位", "warning"); return; }
    if (v.newPassword !== v.confirmPassword) { notice("两次输入的新密码不一致", "warning"); return; }
    setState((d) => { d.ui.loading = true; });
    const res = await updatePassword(state.session.token, v.oldPassword, v.newPassword);
    setState((d) => { d.ui.loading = false; });
    if (res.ok) {
      setState((d) => { d.ui.modal = null; });
      notice("密码已修改，下次登录请用新密码", "success");
    } else {
      notice(res.message || "修改失败", "danger");
    }
  }

  async function uploadAvatarFile(file) {
    setState((d) => { d.ui.loading = true; });
    const res = await uploadAvatar(state.session.token, file);
    setState((d) => { d.ui.loading = false; });
    if (res.ok && res.data?.avatar) {
      setState((d) => { if (d.profile) d.profile.avatar = res.data.avatar; });
      notice("头像已更新", "success");
    } else {
      notice(res.message || "头像上传失败", "danger");
    }
  }

  async function onSubmitCreateGroup(form) {
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const members = fd.getAll("members").map((v) => Number(v));
    if (!name) { notice("请填写群聊名称", "warning"); return; }
    if (!members.length) { notice("至少选择一位好友", "warning"); return; }
    const res = await createGroupRoom(state.session.token, name, members);
    if (res.ok) {
      setState((d) => { d.ui.modal = null; });
      notice("群聊已创建", "success");
      await loadRooms();
    } else notice(res.message || "创建失败", "danger");
  }

  async function onSubmitInvite(form) {
    const roomId = state.ui.modal?.roomId;
    const members = new FormData(form).getAll("members").map((v) => Number(v));
    if (!roomId) return;
    if (!members.length) { notice("至少选择一位好友", "warning"); return; }
    const res = await inviteMembers(state.session.token, roomId, members);
    if (res.ok) {
      setState((d) => { d.ui.modal = null; });
      notice("邀请成功", "success");
      await loadMembers(roomId);
    } else notice(res.message || "邀请失败", "danger");
  }

  // 推荐好友：已知要推荐的好友(modal.friendId)，通过 WS 推送好友名片到选中的目标聊天室
  async function onSubmitRecommendFriend(form) {
    const v = formToObject(form);
    const roomId = v.roomId;
    if (!roomId) { notice("请选择一个聊天室", "warning"); return; }
    const friendId = state.ui.modal?.friendId;
    if (!friendId) { notice("推荐异常", "warning"); return; }
    if (!socket?.isConnected()) { notice("聊天尚未连接，稍后再试", "warning"); return; }
    const ok = socket.sendShareFriend(roomId, friendId);
    if (!ok) { notice("发送失败：连接未就绪", "danger"); return; }
    setState((d) => { d.ui.modal = null; });
    notice("已推荐好友", "success");
  }

  // 分享歌曲：modal.song 已带完整快照，发 songId 到选中聊天室
  async function onSubmitShareSong(form) {
    const v = formToObject(form);
    const roomId = v.roomId;
    if (!roomId) { notice("请选择一个聊天室", "warning"); return; }
    const song = state.ui.modal?.song;
    if (!song?.id) { notice("分享异常", "warning"); return; }
    if (!socket?.isConnected()) { notice("聊天尚未连接，稍后再试", "warning"); return; }
    const ok = socket.sendShareMusic(roomId, song.id);
    if (!ok) { notice("发送失败：连接未就绪", "danger"); return; }
    setState((d) => { d.ui.modal = null; });
    notice("已分享歌曲", "success");
  }

  // 保存分享来的歌曲：调 /api/song/share 复用 url，存进选中歌单
  async function onSubmitSaveSharedSong(form) {
    const v = formToObject(form);
    const songlistId = v.songlistId;
    if (!songlistId) { notice("请选择一个歌单", "warning"); return; }
    const song = state.ui.modal?.song;
    if (!song?.url) { notice("歌曲信息缺失", "warning"); return; }
    setState((d) => { d.ui.loading = true; });
    const res = await saveSharedSong(state.session.token, {
      songlistId: Number(songlistId),
      name: song.name, artist: song.artist, url: song.url, duration: song.duration,
    });
    setState((d) => { d.ui.loading = false; });
    if (res.ok) {
      setState((d) => { d.ui.modal = null; });
      notice(`已保存《${res.data?.name || song.name || "歌曲"}》`, "success");
    } else {
      notice(res.message || "保存失败", "danger");
    }
  }

  // ═════════ 点击委托 ═════════
  root.addEventListener("click", async (event) => {
    const el = event.target.closest("[data-action]");
    if (!el) {
      // 会话/歌单纯切换按钮（无 data-action）
      const roomBtn = event.target.closest("[data-room-id]");
      if (roomBtn) {
        const roomId = roomBtn.dataset.roomId;
        setState((d) => { d.chat.activeRoomId = roomId; });
        history.replaceState(null, "", `/chat.html?room=${roomId}`);   // 刷新后保留当前会话
        rerender();
        await loadMessages(roomId);
        return;
      }
      const plBtn = event.target.closest("[data-songlist-id]");
      if (plBtn) {
        setState((d) => { d.music.activePlaylistId = plBtn.dataset.songlistId; });
        rerender();
        await loadSongs(plBtn.dataset.songlistId);
      }
      return;
    }

    const action = el.dataset.action;
    const id = el.dataset.friendId || el.dataset.songlistId || el.dataset.songId;

    switch (action) {
      case "logout":
        socket?.close(); socket = null;
        audio.pause();
        clearSession(); clearCookieToken();
        go("/login.html");
        return;
      case "refresh-profile": case "refresh-friends":
        await loadProfileAndFriends(); if (action === "refresh-friends") await loadRequests();
        return;
      case "message-friend": {
        const friend = state.friends.find((f) => String(f.id) === String(id));
        const res = await getOrCreatePrivateRoom(state.session.token, Number(id));
        if (!res.ok) { notice(res.message || "无法创建会话", "danger"); return; }
        const room = res.data;
        setState((d) => {
          if (!d.chat.rooms.some((r) => String(r.id) === String(room.id))) {
            d.chat.rooms.unshift({ ...room, messages: [] });
          }
          d.chat.activeRoomId = room.id;
          if (friend?.nickname) d.chat.peerNameByRoom[room.id] = friend.nickname;
        });
        go(`/chat.html?room=${room.id}${friend?.nickname ? `&peer=${encodeURIComponent(friend.nickname)}` : ""}`);
        return;
      }
      case "accept-friend": {
        const res = await acceptFriend(state.session.token, Number(id));
        notice(res.ok ? "已添加好友" : (res.message || "操作失败"), res.ok ? "success" : "danger");
        if (res.ok) { await loadProfileAndFriends(); await loadRequests(); }
        return;
      }
      case "reject-friend": {
        const res = await rejectFriend(state.session.token, Number(id));
        if (res.ok) { quiet(); await loadRequests(); } else notice(res.message || "操作失败", "danger");
        return;
      }
      case "delete-friend": {
        if (!confirm("确定删除该好友？")) return;
        const res = await deleteFriend(state.session.token, Number(id));
        notice(res.ok ? "已删除好友" : (res.message || "删除失败"), res.ok ? "success" : "danger");
        if (res.ok) await loadProfileAndFriends();
        return;
      }
      case "new-songlist": {
        const name = prompt("歌单名称", "我的歌单");
        if (name && name.trim()) { await createSonglist(state.session.token, name.trim()); await loadSonglists(); }
        return;
      }
      case "rename-songlist": {
        const cur = state.music.playlists.find((p) => String(p.id) === String(id));
        const name = prompt("新的歌单名称", cur?.name || "");
        if (name && name.trim()) {
          const res = await updateSonglist(state.session.token, Number(id), name.trim());
          if (res.ok) await loadSonglists(); else notice(res.message || "重命名失败", "danger");
        }
        return;
      }
      case "delete-songlist": {
        if (!confirm("删除该歌单？歌单内的歌曲记录也会移除。")) return;
        const res = await deleteSonglist(state.session.token, Number(id));
        if (res.ok) {
          setState((d) => { d.music.activePlaylistId = null; delete d.music.songsByPlaylist[id]; });
          await loadSonglists();
        } else notice(res.message || "删除失败", "danger");
        return;
      }
      case "play-song": {
        const song = (state.music.songsByPlaylist[state.music.activePlaylistId] || []).find((s) => String(s.id) === String(id));
        if (song) playSong(song);
        return;
      }
      // 分享歌曲：从音乐页曲目打开"选聊天室"弹窗
      case "share-song": {
        event.stopPropagation();
        const song = (state.music.songsByPlaylist[state.music.activePlaylistId] || []).find((s) => String(s.id) === String(id));
        if (!song) return;
        setState((d) => { d.ui.modal = { type: "share-song", song: { id: song.id, name: song.name, artist: song.artist, url: song.url, duration: song.duration } }; d.ui.notice = ""; });
        rerender();
        return;
      }
      // 试听聊天里的分享卡片
      case "play-shared-song": {
        event.stopPropagation();
        const msg = findSharedSong(el.dataset.messageId);
        if (msg?.songUrl) playSong({ url: msg.songUrl, name: msg.songName, artist: msg.songArtist, duration: msg.songDuration });
        else notice("这首歌没有可播放的文件", "warning");
        return;
      }
      // 保存分享来的歌曲：打开"选歌单"弹窗
      case "save-shared-song": {
        event.stopPropagation();
        const msg = findSharedSong(el.dataset.messageId);
        if (!msg?.songUrl) { notice("这首歌没有可保存的文件", "warning"); return; }
        // 拉一次最新歌单：聊天页本地没缓存歌单，跨页新建后状态会过期
        const fresh = await getMySonglists(state.session.token);
        if (fresh.ok) setState((d) => { d.music.playlists = fresh.data || []; });
        if (!(state.music.playlists || []).length) { notice("你还没有歌单，先去音乐页新建一个", "warning"); return; }
        setState((d) => { d.ui.modal = { type: "save-shared-song", song: { name: msg.songName, artist: msg.songArtist, url: msg.songUrl, duration: msg.songDuration } }; d.ui.notice = ""; });
        rerender();
        return;
      }
      case "delete-song": {
        event.stopPropagation();
        if (!confirm("从歌单删除这首歌曲？")) return;
        const res = await deleteSong(state.session.token, Number(id));
        if (res.ok) {
          if (String(state.music.player.currentSong?.id) === String(id)) audio.pause();
          await loadSongs(state.music.activePlaylistId);
        } else notice(res.message || "删除失败", "danger");
        return;
      }
      case "toggle-play": togglePlay(); return;
      case "next": nextTrack(); return;
      case "prev": prevTrack(); return;
      case "edit-profile": setState((d) => { d.ui.editingProfile = true; d.ui.notice = ""; }); rerender(); return;
      case "cancel-edit-profile": setState((d) => { d.ui.editingProfile = false; }); rerender(); return;
      case "edit-song": {
        const song = (state.music.songsByPlaylist[state.music.activePlaylistId] || []).find((s) => String(s.id) === String(id));
        if (!song) return;
        const name = prompt("歌曲名称", song.name || "");
        if (name == null) return;
        if (!name.trim()) { notice("歌曲名不能为空", "warning"); return; }
        const artist = prompt("歌手（可留空）", song.artist || "");
        if (artist == null) return;
        const res = await updateSong(state.session.token, Number(id), { name: name.trim(), artist: artist.trim(), duration: song.duration });
        if (res.ok) { quiet(); await loadSongs(state.music.activePlaylistId); }
        else notice(res.message || "修改失败", "danger");
        return;
      }
      case "rename-room": {
        const roomId = el.dataset.roomId;
        const room = state.chat.rooms.find((r) => String(r.id) === String(roomId));
        const name = prompt("新的群聊名称", room?.name || "");
        if (name == null) return;
        if (!name.trim()) { notice("群名不能为空", "warning"); return; }
        const res = await updateGroupRoom(state.session.token, Number(roomId), name.trim());
        if (res.ok) { quiet(); await loadRooms(); }
        else notice(res.message || "改名失败", "danger");
        return;
      }
      case "open-modal": {
        setState((d) => {
          d.ui.modal = {
            type: el.dataset.modal,
            roomId: el.dataset.roomId ? Number(el.dataset.roomId) : null,
            friendId: el.dataset.friendId ? Number(el.dataset.friendId) : null,
          };
          d.ui.notice = "";
        });
        rerender();
        return;
      }
      case "add-recommended-friend": {
        const res = await sendFriendRequest(state.session.token, Number(id));
        notice(res.ok ? "好友申请已发送" : (res.message || "发送失败"), res.ok ? "success" : "danger");
        if (res.ok) await loadRequests();
        return;
      }
      case "close-modal": setState((d) => { d.ui.modal = null; }); rerender(); return;
      case "stop": return;   // 拦截弹窗内部点击冒泡到遮罩
      case "leave-group": {
        if (!confirm("确定退出该群聊？")) return;
        const roomId = el.dataset.roomId;
        const res = await leaveGroup(state.session.token, Number(roomId));
        if (res.ok) {
          setState((d) => { d.chat.activeRoomId = null; });
          history.replaceState(null, "", "/chat.html");
          notice("已退出群聊", "success");
          await loadRooms();
        } else notice(res.message || "退出失败", "danger");
        return;
      }
      case "dissolve-group": {
        if (!confirm("解散后不可恢复，确定解散该群聊？")) return;
        const roomId = el.dataset.roomId;
        const res = await dissolveGroup(state.session.token, Number(roomId));
        if (res.ok) {
          setState((d) => { d.chat.activeRoomId = null; });
          history.replaceState(null, "", "/chat.html");
          notice("群聊已解散", "success");
          await loadRooms();
        } else notice(res.message || "解散失败", "danger");
        return;
      }
      case "tab-tracks": setState((d) => { d.ui.musicTab = "tracks"; }); rerender(); return;
      case "tab-upload": setState((d) => { d.ui.musicTab = "upload"; }); rerender(); return;
      case "seek": {
        const rect = el.getBoundingClientRect();
        seekTo((event.clientX - rect.left) / rect.width);
        return;
      }
    }
  });

  // ─── 回车发送 ───
  root.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && event.target.closest("#chat-draft-form textarea")) {
      event.preventDefault();
      const form = root.querySelector("#chat-draft-form");
      if (form) onSubmitChatDraft(form);
    }
  });

  // ─── 文件选择：头像上传 / 音乐上传回显 ───
  root.addEventListener("change", async (event) => {
    const input = event.target.closest('input[type="file"]');
    if (!input) return;
    // 头像：选完直接上传
    if (input.name === "avatar") {
      const file = input.files?.[0];
      input.value = "";   // 清空，允许重复选择同一文件
      if (file) await uploadAvatarFile(file);
      return;
    }
    // 音乐上传：仅回显文件名
    const drop = root.querySelector("#file-drop");
    const label = root.querySelector("#file-drop-label");
    const file = input.files?.[0];
    if (drop) drop.classList.toggle("has-file", Boolean(file));
    if (label && file) label.textContent = file.name;
  });

  // ─── 表单分发 ───
  root.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    const map = {
      "login-form": onSubmitLogin,
      "register-form": onSubmitRegister,
      "friend-request-form": onSubmitFriendRequest,
      "chat-draft-form": onSubmitChatDraft,
      "song-upload-form": onSubmitSongUpload,
      "profile-edit-form": onSubmitProfileEdit,
      "create-group-form": onSubmitCreateGroup,
      "invite-form": onSubmitInvite,
      "recommend-friend-form": onSubmitRecommendFriend,
      "password-form": onSubmitPassword,
      "share-song-form": onSubmitShareSong,
      "save-shared-song-form": onSubmitSaveSharedSong,
    };
    const handler = map[form.id];
    if (handler) await handler(form);
  });

  return {
    async boot() {
      const page = state.ui.currentPage;
      if (page === "landing") { go(resolveLandingPath(Boolean(state.session.token))); return; }
      if (AUTH_PAGES.has(page) && state.session.token) { go("/chat.html"); return; }
      if (APP_PAGES.has(page) && !state.session.token) { go("/login.html"); return; }
      if (!APP_PAGES.has(page)) return;

      await loadProfileAndFriends();

      if (page === "chat") {
        connectChat();
        await loadRooms();
      } else if (page === "friends") {
        connectChat();        // 推荐好友走 WS，friends 页也需要连接
        await loadRooms();     // 加载聊天室列表供推荐选择
        await loadRequests();
      } else if (page === "music") {
        connectChat();        // 分享歌曲走 WS，music 页也需要连接
        await loadRooms();     // 加载聊天室列表供分享选择
        await loadSonglists();
      }
    },
  };
}
