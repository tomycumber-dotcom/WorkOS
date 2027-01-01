/**
 * WorkOS v2.0 — Daily Tasks & Independent Manual Focus Timer
 * Timer is intentionally decoupled from the grid (manual tracking only).
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const mm = String(m).padStart(2, '0');
    const rr = String(r).padStart(2, '0');
    return h > 0 ? (String(h).padStart(2, '0') + ':' + mm + ':' + rr) : (mm + ':' + rr);
  }

  function createTasksView(container, store) {
    const icon = global.WorkOSIcons.icon;
    let filter = 'all'; // 'all' | 'open' | 'done'

    // Independent Timer State
    let mode = 'countdown'; // 'countdown' | 'stopwatch'
    let durationSec = 25 * 60;
    let remainingSec = 25 * 60;
    let elapsedSec = 0;
    let running = false;
    let tickId = null;

    function stopInterval() {
      if (tickId) { clearInterval(tickId); tickId = null; }
      running = false;
    }

    function startTimer() {
      if (running) {
        stopInterval();
        updateTimerDom();
        return;
      }
      running = true;
      tickId = setInterval(() => {
        if (mode === 'countdown') {
          if (remainingSec > 0) remainingSec--;
          else stopInterval();
        } else {
          elapsedSec++;
        }
        updateTimerDom();
      }, 1000);
      updateTimerDom();
    }

    function resetTimer() {
      stopInterval();
      remainingSec = durationSec;
      elapsedSec = 0;
      updateTimerDom();
    }

    function updateTimerDom() {
      const disp = container.querySelector('[data-timer-display]');
      if (disp) {
        disp.textContent = fmtClock(mode === 'countdown' ? remainingSec : elapsedSec);
        disp.classList.toggle('is-running', running);
      }
      const btn = container.querySelector('[data-timer-toggle]');
      if (btn) btn.textContent = running ? 'إيقاف مؤقت' : 'بدء';
    }

    function render() {
      const state = store.getState();
      const activities = state.activities.filter((a) => !a.archived);
      const actMap = new Map(state.activities.map((a) => [a.id, a]));

      const filteredTasks = state.tasks.filter((t) => {
        if (filter === 'open') return !t.done;
        if (filter === 'done') return t.done;
        return true;
      });

      const taskRows = filteredTasks.map((t) => {
        const linked = t.activityId ? actMap.get(t.activityId) : null;
        return `
          <div class="task-row ${t.done ? 'is-done' : ''}">
            <button type="button" class="task-check ${t.done ? 'done' : ''}" data-toggle-task="${esc(t.id)}" aria-label="إنجاز المهمة">
              ${t.done ? icon('check', 'sm') : ''}
            </button>
            <div class="task-body">
              <div class="task-title">${esc(t.title)}</div>
              ${linked || t.dueDate ? `
                <div class="task-meta">
                  ${linked ? `<span class="task-tag"><span class="mode-dot" style="background:${esc(linked.color || '#2F6FEB')}; width:7px; height:7px;"></span>${esc(linked.name)}</span>` : ''}
                  ${t.dueDate ? `<span class="tabular-nums">${esc(t.dueDate)}</span>` : ''}
                </div>
              ` : ''}
            </div>
            <button type="button" class="tree-mini-btn" data-del-task="${esc(t.id)}" title="حذف المهمة" aria-label="حذف">${icon('close', 'sm')}</button>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="tasks-layout">
          <section class="tasks-card">
            <div class="card-header-row">
              <h2 class="card-title" style="font-size:1.2rem;">المهام اليومية</h2>
              <div class="task-filters">
                <button type="button" class="mode-chip ${filter === 'all' ? 'active' : ''}" data-filter="all">الكل</button>
                <button type="button" class="mode-chip ${filter === 'open' ? 'active' : ''}" data-filter="open">النشطة</button>
                <button type="button" class="mode-chip ${filter === 'done' ? 'active' : ''}" data-filter="done">المكتملة</button>
              </div>
            </div>

            <form class="task-add-form" data-form="add-task">
              <input class="task-add-input" name="title" type="text" placeholder="أضف مهمة سريعة..." required />
              <select class="brush-select" name="activityId" aria-label="ربط بنشاط">
                <option value="">عام (غير مرتبط)</option>
                ${activities.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}
              </select>
              <input class="brush-select" name="dueDate" type="date" aria-label="تاريخ الاستحقاق" />
              <button class="btn btn-primary" type="submit">إضافة</button>
            </form>

            <div class="task-list">
              ${taskRows || '<div class="muted" style="padding:20px 6px; text-align:center;">لا توجد مهام هنا حالياً.</div>'}
            </div>
          </section>

          <aside class="timer-card" aria-label="مؤقّت التركيز المستقل">
            <div class="section-label">مؤقّت تركيز مستقل (يدوي)</div>
            <div class="timer-display font-num tabular-nums ${running ? 'is-running' : ''}" data-timer-display>
              ${fmtClock(mode === 'countdown' ? remainingSec : elapsedSec)}
            </div>
            <div class="timer-presets">
              ${[15, 25, 45, 60].map((m) => `
                <button type="button" class="mode-chip ${mode === 'countdown' && durationSec === m * 60 ? 'active' : ''}" data-preset-min="${m}">${m}د</button>
              `).join('')}
              <button type="button" class="mode-chip ${mode === 'stopwatch' ? 'active' : ''}" data-preset-mode="stopwatch">تصاعدي</button>
            </div>
            <div class="timer-actions">
              <button type="button" class="btn btn-primary" data-timer-toggle>${running ? 'إيقاف مؤقت' : 'بدء'}</button>
              <button type="button" class="btn" data-timer-reset>تصفير</button>
            </div>
            <div class="muted">المؤقّت منفصل عن الجدول؛ لوّن مربعاتك بنفسك بعد الجلسة.</div>
          </aside>
        </div>
      `;

      bindEvents();
    }

    function bindEvents() {
      const form = container.querySelector('[data-form="add-task"]');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = form.title.value.trim();
          if (!title) return;
          store.addTask({
            title,
            activityId: form.activityId.value || null,
            dueDate: form.dueDate.value || null
          });
        });
      }

      container.querySelectorAll('[data-filter]').forEach((b) => {
        b.addEventListener('click', () => { filter = b.dataset.filter; render(); });
      });

      container.querySelectorAll('[data-toggle-task]').forEach((b) => {
        b.addEventListener('click', () => store.toggleTask(b.dataset.toggleTask));
      });

      container.querySelectorAll('[data-del-task]').forEach((b) => {
        b.addEventListener('click', () => store.deleteTask(b.dataset.delTask));
      });

      container.querySelectorAll('[data-preset-min]').forEach((b) => {
        b.addEventListener('click', () => {
          stopInterval();
          mode = 'countdown';
          durationSec = Number(b.dataset.presetMin) * 60;
          remainingSec = durationSec;
          render();
        });
      });

      const swBtn = container.querySelector('[data-preset-mode="stopwatch"]');
      if (swBtn) {
        swBtn.addEventListener('click', () => {
          stopInterval();
          mode = 'stopwatch';
          elapsedSec = 0;
          render();
        });
      }

      const toggleBtn = container.querySelector('[data-timer-toggle]');
      if (toggleBtn) toggleBtn.addEventListener('click', startTimer);

      const resetBtn = container.querySelector('[data-timer-reset]');
      if (resetBtn) resetBtn.addEventListener('click', resetTimer);
    }

    return { render };
  }

  global.WorkOSTasksView = { createTasksView };
})(typeof window !== 'undefined' ? window : globalThis);
