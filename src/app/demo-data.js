// 真实后端已接通，demo 数据仅作空占位（保留导出避免历史 import 报错）

export const demoConversations = [];
export const demoPlaylists = [];

// 兼容旧调用：把好友 User 数组映射成展示卡片
export function createFriendCards(friends = []) {
  return friends.map((friend) => ({
    id: friend.id,
    title: friend.nickname,
    subtitle: friend.selfIntroduction || "好友",
    account: friend.account,
  }));
}
