// ═══════════════════════════════════════════════════════════════
// 工具函数 —— HTML 转义、头像首字母、时间/时长格式化
// ═══════════════════════════════════════════════════════════════

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function initialsOf(name) {
  const source = String(name ?? "").trim();
  if (!source) return "·";
  // 中文取首个字，英文取首字母
  const first = source.charAt(0);
  if (/[一-龥]/.test(first)) return first;
  return source.slice(0, 2).toUpperCase();
}

// 兼容后端 LocalDateTime 的多种序列化：
//   ISO "2026-06-19T18:00:00" / "yyyy-MM-dd HH:mm:ss" / Jackson 数组 [y,m,d,h,mi,s] / 时间戳
export function parseTime(input) {
  if (input == null) return null;
  if (input instanceof Date) return isNaN(input) ? null : input;
  if (typeof input === "number") {
    const d = new Date(input);
    return isNaN(d) ? null : d;
  }
  if (Array.isArray(input)) {
    const [y, mo = 1, da = 1, h = 0, mi = 0, s = 0] = input;
    const d = new Date(y, mo - 1, da, h, mi, s);
    return isNaN(d) ? null : d;
  }
  const s = String(input).trim();
  if (!s) return null;
  const iso = s.includes("T") ? s : s.replace(" ", "T");
  const d = new Date(iso);
  return isNaN(d) ? null : d;
}

const pad = (n) => String(n).padStart(2, "0");

// 时钟 HH:mm
export function formatClock(input) {
  const d = parseTime(input);
  if (!d) return "";
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 完整日期时间 yyyy-MM-dd HH:mm
export function formatDateTime(input) {
  const d = parseTime(input);
  if (!d) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${formatClock(d)}`;
}

// 用于消息分组的日期标签：今天/昨天/年-月-日
export function formatDayLabel(input) {
  const d = parseTime(input);
  if (!d) return "";
  const today = new Date();
  const strip = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((strip(today) - strip(d)) / 86400000);
  if (days === 0) return "今天";
  if (days === 1) return "昨天";
  if (days === 2) return "前天";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 相对时间：刚刚 / x分钟前 / x小时前 / 昨天 / 日期
export function relativeTime(input) {
  const d = parseTime(input);
  if (!d) return "";
  const diff = Date.now() - d.getTime();
  if (diff < 0) return formatClock(d);
  const min = 60000, hour = 3600000, day = 86400000;
  if (diff < min) return "刚刚";
  if (diff < hour) return `${Math.floor(diff / min)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < day * 2) return "昨天";
  if (diff < day * 7) return `${Math.floor(diff / day)} 天前`;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 秒 → "m:ss"
export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  return `${m}:${pad(s % 60)}`;
}

export function capabilityLabel(enabled) {
  return enabled ? "Live" : "Demo";
}
