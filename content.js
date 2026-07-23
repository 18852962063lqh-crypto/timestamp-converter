// Content script - Floating timestamp tooltip on text selection
// Injected into all pages, runs on mouseup

let tooltip = null;

document.addEventListener('mouseup', (e) => {
  // Delay to let selection settle
  setTimeout(() => {
    const sel = window.getSelection();
    const text = (sel && sel.toString() || '').trim();

    // Don't show tooltip if clicking inside existing tooltip
    if (tooltip && tooltip.contains(e.target)) return;

    removeTooltip();

    if (!text || text.length < 3 || text.length > 200) return;

    const result = detectAndParse(text);
    if (!result) return;

    // Position near the selection
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    showTooltip(result, rect, text.length > 30 ? text.substring(0, 28) + '...' : text);
  }, 10);
});

// Dismiss on click elsewhere
document.addEventListener('mousedown', (e) => {
  if (tooltip && !tooltip.contains(e.target)) {
    removeTooltip();
  }
});

// Dismiss on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') removeTooltip();
});

// ---- Conversion (same as everywhere) ----
function detectAndParse(input) {
  const s = input.trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    let date = null, type = '';
    if (n > 1e14) { date = new Date(n / 1e6); type = 'ns'; }
    else if (n > 1e11) { date = new Date(n); type = 'ms'; }
    else { date = new Date(n * 1000); type = 's'; }
    // Only accept dates between 2000-2100
    if (date.getFullYear() < 2000 || date.getFullYear() > 2100) return null;
    return { type, date };
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) return { type: 'date', date: d };
  const m = s.match(/(\d{10,13})/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (n > 1e11) return { type: 'ms', date: new Date(n) };
    return { type: 's', date: new Date(n * 1000) };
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
  if (abs >= 365*86400e3) return `${Math.floor(abs/31536e6)} 年${sign}`;
  if (abs >= 30*86400e3) return `${Math.floor(abs/2592e6)} 个月${sign}`;
  if (abs >= 86400e3) return `${Math.floor(abs/86400e3)} 天${sign}`;
  if (abs >= 3600e3) return `${Math.floor(abs/3600e3)} 小时${sign}`;
  if (abs >= 60e3) return `${Math.floor(abs/60e3)} 分钟${sign}`;
  return '刚刚';
}

// ---- Tooltip UI ----
function showTooltip(result, rect, displayText) {
  const d = result.date;
  const local = formatLocal(d);
  const utc = formatUTC(d);
  const ts_s = Math.floor(d.getTime() / 1000);
  const ts_ms = d.getTime();

  tooltip = document.createElement('div');
  tooltip.id = 'ts-tooltip';
  tooltip.innerHTML = `
    <div class="ts-header">
      <span class="ts-title">⏱ ${esc(displayText)}</span>
      <button class="ts-close">&times;</button>
    </div>
    <div class="ts-row">
      <span class="ts-label">本地时间</span>
      <span class="ts-value">${esc(local)}</span>
      <button class="ts-copy" data-val="${esc(local)}">复制</button>
    </div>
    <div class="ts-row">
      <span class="ts-label">UTC</span>
      <span class="ts-value">${esc(utc)}</span>
      <button class="ts-copy" data-val="${esc(utc)}">复制</button>
    </div>
    <div class="ts-row">
      <span class="ts-label">秒时间戳</span>
      <span class="ts-value">${ts_s}</span>
      <button class="ts-copy" data-val="${ts_s}">复制</button>
    </div>
    <div class="ts-row">
      <span class="ts-label">毫秒时间戳</span>
      <span class="ts-value">${ts_ms}</span>
      <button class="ts-copy" data-val="${ts_ms}">复制</button>
    </div>
    <div class="ts-row">
      <span class="ts-label">相对时间</span>
      <span class="ts-value">${esc(formatRelative(d))}</span>
    </div>
  `;

  document.body.appendChild(tooltip);

  // Position below selection
  const top = rect.bottom + 8;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - tooltip.offsetWidth - 8));

  // Flip above if too close to bottom
  if (top + tooltip.offsetHeight > window.innerHeight - 20) {
    tooltip.style.top = (rect.top - tooltip.offsetHeight - 8) + 'px';
    // Flip arrow
    const arrow = tooltip.querySelector('::before');
  } else {
    tooltip.style.top = top + 'px';
  }

  tooltip.style.left = left + 'px';

  // Close button
  tooltip.querySelector('.ts-close').addEventListener('click', removeTooltip);

  // Copy buttons
  tooltip.querySelectorAll('.ts-copy').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyText(btn.dataset.val, btn);
    });
  });
}

function removeTooltip() {
  if (tooltip) {
    tooltip.remove();
    tooltip = null;
  }
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function copyText(text, btn) {
  navigator.clipboard.writeText(String(text)).then(() => {
    const orig = btn.textContent;
    btn.textContent = '✓';
    btn.style.color = '#2ea043';
    setTimeout(() => { btn.textContent = orig; btn.style.color = ''; }, 1000);
  }).catch(() => {
    // Fallback via background
    chrome.runtime.sendMessage({ action: 'copy', text: String(text) });
  });
}
