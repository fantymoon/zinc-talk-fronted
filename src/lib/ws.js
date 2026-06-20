// ═══════════════════════════════════════════════════════════════
// WebSocket —— 实时聊天，直连后端 :3800/chat，cookie token 鉴权
// ═══════════════════════════════════════════════════════════════

// 后端消息协议：
//   发送文本:  { type:"message", roomId, content }
//   发送好友推荐: { type:"share-friend", roomId, friendUserId }
//   发送音乐分享: { type:"share-music", roomId, songId }
//   收到文本广播: { type:"message", messageId, roomId, senderId, senderName, content, sendTime }
//   收到好友推荐广播: { type:"share-friend", messageId, roomId, senderId, senderName, friendUserId, friendNickname, friendAvatar, friendAccount, sendTime }
//   收到音乐分享广播: { type:"share-music", messageId, roomId, senderId, senderName, songId, songName, songArtist, songUrl, songDuration, sendTime }
//   收到失败: { code:500, message, data:null }（仅发给发送者自己）

export function createChatSocket({ onMessage, onShareFriend, onShareMusic, onSystem, onOpen, onClose }) {
  let ws = null;
  let closedByUser = false;
  let reconnectTimer = null;
  const maxBackoff = 15000;
  let attempt = 0;

  function connect() {
    // 用 location.hostname 保证和页面同 host，cookie 才能被带上
    const host = location.hostname || "127.0.0.1";
    const url = `ws://${host}:3800/chat`;
    try {
      ws = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      attempt = 0;
      onOpen?.();
    };

    ws.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (data && data.type === "message") {
        onMessage?.(data);
      } else if (data && data.type === "share-friend") {
        onShareFriend?.(data);
      } else if (data && data.type === "share-music") {
        onShareMusic?.(data);
      } else if (data && typeof data.code === "number" && data.code !== 200) {
        onSystem?.({ ok: false, message: data.message || "发送失败" });
      }
    };

    ws.onclose = () => {
      onClose?.();
      if (!closedByUser) scheduleReconnect();
    };

    ws.onerror = () => {
      // 出错后让 onclose 走重连
      try { ws?.close(); } catch { /* noop */ }
    };
  }

  function scheduleReconnect() {
    if (closedByUser) return;
    attempt += 1;
    const delay = Math.min(maxBackoff, 1500 * attempt);
    reconnectTimer = setTimeout(connect, delay);
  }

  function send(roomId, content) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "message", roomId: Number(roomId), content }));
      return true;
    }
    return false;
  }

  function sendShareFriend(roomId, friendUserId) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "share-friend", roomId: Number(roomId), friendUserId: Number(friendUserId) }));
      return true;
    }
    return false;
  }

  function sendShareMusic(roomId, songId) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "share-music", roomId: Number(roomId), songId: Number(songId) }));
      return true;
    }
    return false;
  }

  function close() {
    closedByUser = true;
    clearTimeout(reconnectTimer);
    try { ws?.close(); } catch { /* noop */ }
  }

  function isConnected() {
    return ws?.readyState === WebSocket.OPEN;
  }

  connect();

  return { send, sendShareFriend, sendShareMusic, close, isConnected };
}
