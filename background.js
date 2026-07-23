// Service Worker - Context Menu & Background Logic
// No dependencies, pure Chrome Extension APIs

// Register context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'convert-timestamp',
    title: '⏱ 转换时间戳',
    contexts: ['selection']
  });
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'convert-timestamp' && info.selectionText) {
    const result = detectAndParse(info.selectionText);
    const output = result ? formatResult(result) : {
      error: true,
      input: info.selectionText.substring(0, 100)
    };

    // Store result and open popup window
    chrome.storage.local.set({ result: output }, () => {
      chrome.windows.create({
        url: 'result.html',
        type: 'popup',
        width: 440,
        height: 420,
        focused: true
      });
    });
  }
});

// ---- Conversion Logic (same as web tool) ----

function detectAndParse(input) {
  const s = input.trim();
  if (!s) return null;

  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    let date, type;
    if (n > 1e14) { date = new Date(n / 1e6); type = 'ns'; }
    else if (n > 1e11) { date = new Date(n); type = 'ms'; }
    else { date = new Date(n * 1000); type = 's'; }
    if (date.getFullYear() < 2000 || date.getFullYear() > 2100) return null;
    return { type, date };
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) return { type: 'date', date: d };

  const numMatch = s.match(/(\d{10,13})/);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    let date2, type2;
    if (n > 1e11) { date2 = new Date(n); type2 = 'ms'; }
    else { date2 = new Date(n * 1000); type2 = 's'; }
    if (date2.getFullYear() >= 2000 && date2.getFullYear() <= 2100) return { type: type2, date: date2 };
  }

  return null;
}

function formatLocal(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatUTC(d) {
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function formatRelative(d) {
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const sign = diff >= 0 ? '前' : '后';
  const units = [
    [365*86400*1000, '年'], [30*86400*1000, '个月'], [86400*1000, '天'],
    [3600*1000, '小时'], [60*1000, '分钟'], [1000, '秒']
  ];
  for (const [ms, label] of units) {
    if (abs >= ms) return `${Math.floor(abs/ms)} ${label}${sign}`;
  }
  return '刚刚';
}

function getWeekNumber(d) {
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d - start) / 86400000 + start.getDay() + 1) / 7);
}

function formatResult(result) {
  const d = result.date;
  return {
    type: result.type,
    local: formatLocal(d),
    utc: formatUTC(d),
    ts_s: Math.floor(d.getTime() / 1000),
    ts_ms: d.getTime(),
    relative: formatRelative(d),
    weekday: ['周日','周一','周二','周三','周四','周五','周六'][d.getDay()],
    week: getWeekNumber(d)
  };
}
