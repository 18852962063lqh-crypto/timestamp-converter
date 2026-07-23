// Result Popup - Displays right-click conversion result

let data = null;

chrome.storage.local.get(['result'], (items) => {
  const result = items.result;
  const content = document.getElementById('content');

  if (!result) {
    content.innerHTML = '<div class="error">没有转换数据，请重新选择时间戳文本后右键转换</div>';
    return;
  }

  if (result.error) {
    content.innerHTML = `<div class="error">无法识别: ${esc(result.input)}</div>`;
    return;
  }

  data = result;

  content.innerHTML = `
    <div class="card">
      <div class="row">
        <span class="label">本地时间</span>
        <span class="value">${esc(result.local)}</span>
      </div>
      <div class="row">
        <span class="label">UTC 时间</span>
        <span class="value">${esc(result.utc)}</span>
      </div>
      <div class="row">
        <span class="label">秒级时间戳</span>
        <span class="value">${result.ts_s}</span>
      </div>
      <div class="row">
        <span class="label">毫秒时间戳</span>
        <span class="value">${result.ts_ms}</span>
      </div>
      <div class="row">
        <span class="label">相对时间</span>
        <span class="value">${esc(result.relative)}</span>
      </div>
      <div class="row">
        <span class="label">星期</span>
        <span class="value">${esc(result.weekday)} · 第${result.week}周</span>
      </div>
    </div>
  `;
});

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function copy(val, btn) {
  navigator.clipboard.writeText(String(val)).then(() => {
    const orig = btn.textContent;
    btn.textContent = '✓ 已复制';
    btn.style.color = '#2ea043';
    setTimeout(() => { btn.textContent = orig; btn.style.color = ''; }, 1500);
  });
}

document.getElementById('copyLocal').addEventListener('click', function() {
  if (data) copy(data.local, this);
});
document.getElementById('copySec').addEventListener('click', function() {
  if (data) copy(data.ts_s, this);
});
document.getElementById('copyMs').addEventListener('click', function() {
  if (data) copy(data.ts_ms, this);
});
