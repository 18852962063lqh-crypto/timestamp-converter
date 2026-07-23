// Popup UI Logic

const inputEl = document.getElementById('input');
const hintEl = document.getElementById('hint');
const resultEl = document.getElementById('result');
const copyBtn = document.getElementById('copyBtn');

let lastResult = null;

// ---- Conversion Logic ----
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

// ---- Input Handler ----
inputEl.addEventListener('input', () => {
  const result = detectAndParse(inputEl.value);
  if (!result) {
    hintEl.textContent = inputEl.value ? '无法识别此格式' : '';
    resultEl.innerHTML = '';
    copyBtn.style.display = 'none';
    lastResult = null;
    return;
  }

  const typeNames = { s: '秒级时间戳', ms: '毫秒时间戳', ns: '纳秒时间戳', date: '日期格式' };
  hintEl.textContent = '检测到: ' + (typeNames[result.type] || result.type);
  lastResult = result;
  copyBtn.style.display = '';

  const d = result.date;
  const local = formatLocal(d);
  const utc = formatUTC(d);
  const ts_s = Math.floor(d.getTime() / 1000);
  const ts_ms = d.getTime();

  resultEl.innerHTML = `
    <div class="result-row">
      <span class="result-label">本地时间</span>
      <span class="result-value">${local}</span>
      <button class="btn" data-copy="${local}">复制</button>
    </div>
    <div class="result-row">
      <span class="result-label">UTC 时间</span>
      <span class="result-value">${utc}</span>
      <button class="btn" data-copy="${utc}">复制</button>
    </div>
    <div class="result-row">
      <span class="result-label">秒级时间戳</span>
      <span class="result-value">${ts_s}</span>
      <button class="btn" data-copy="${ts_s}">复制</button>
    </div>
    <div class="result-row">
      <span class="result-label">毫秒时间戳</span>
      <span class="result-value">${ts_ms}</span>
      <button class="btn" data-copy="${ts_ms}">复制</button>
    </div>
    <div class="result-row">
      <span class="result-label">相对时间</span>
      <span class="result-value">${formatRelative(d)}</span>
    </div>
    <div class="result-row">
      <span class="result-label">星期</span>
      <span class="result-value">${['周日','周一','周二','周三','周四','周五','周六'][d.getDay()]}</span>
    </div>
    <div class="result-row">
      <span class="result-label">当年第几周</span>
      <span class="result-value">第 ${getWeekNumber(d)} 周</span>
    </div>
  `;

  // Bind copy buttons
  resultEl.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      copyText(this.dataset.copy, this);
    });
  });
});

// ---- Buttons ----
document.getElementById('pasteBtn').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    inputEl.value = text;
    inputEl.dispatchEvent(new Event('input'));
  } catch {
    hintEl.textContent = '无法读取剪贴板，请手动粘贴 (Ctrl+V)';
  }
});

document.getElementById('nowBtn').addEventListener('click', () => {
  inputEl.value = String(Math.floor(Date.now() / 1000));
  inputEl.dispatchEvent(new Event('input'));
});

copyBtn.addEventListener('click', () => {
  if (lastResult) {
    copyText(formatLocal(lastResult.date), copyBtn);
  }
});

// ---- Copy Helper ----
function copyText(text, btn) {
  navigator.clipboard.writeText(String(text)).then(() => {
    const orig = btn.textContent;
    btn.textContent = '✓ 已复制';
    btn.style.color = '#2ea043';
    setTimeout(() => {
      btn.textContent = orig;
      btn.style.color = '';
    }, 1200);
  });
}

// ---- Auto-focus & paste on open ----
inputEl.focus();
// Try to auto-paste from clipboard
(async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text && text.trim() && /[\d]/.test(text)) {
      inputEl.value = text;
      inputEl.dispatchEvent(new Event('input'));
    }
  } catch { /* no clipboard access */ }
})();
