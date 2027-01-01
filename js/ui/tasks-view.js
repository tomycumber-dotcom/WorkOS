/**
 * WorkOS — Customizable Daily Tasks & Independent Manual Focus Timer
 * Adds priority/status pastel pills, inline editing, RTL-safe date picker pill,
 * and a bold calm timer card with live progress bar (intentionally decoupled from the grid).
 */
(function (global) {
  const PRIORITIES = [
    { id: 'high', label: 'عالية', cls: 'danger' },
    { id: 'normal', label: 'عادية', cls: 'neutral' },
    { id: 'low', label: 'منخفضة', cls: 'done' }
  ];

  const STATUSES = [
    { id: 'todo', label: 'قيد الانتظار', cls: 'neutral' },
    { id: 'doing', label: 'قيد التنفيذ', cls: 'progress' },
    { id: 'done', label: 'مكتملة', cls: 'done' }
  ];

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

  function getTodayKey() {
    const Schema = global.WorkOSSchema;
    if (Schema && Schema.toDateKey) return Schema.toDateKey(new Date());
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function createTasksView(container, store) {
    const icon = () => global.WorkOSIcons.icon;
    let filter = 'all'; // 'all' | 'open' | 'today' | 'done'
    let editingId = null;

    // Independent Timer State
    let mode = 'countdown'; // 'countdown' | 'stopwatch'
    let durationSec = 25 * 60;
    let remainingSec = 25 * 60;
    let elapsedSec = 0;
    let running = false;
    let focusLabel = '';
    let tickId = null;

    function stopInterval() {
      if (tickId) { clearInterval(tickId); tickId = null; }
      running = false;
    }

    function getProgressPct() {
      if (mode === 'stopwatch') return Math.min(100, (elapsedSec % 3600) / 36);
      if (durationSec <= 0) return 0;
      return Math.max(0, Math.min(100, ((durationSec - remainingSec) / durationSec) * 100));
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
      const ico = icon();
      const disp = container.querySelector('[data-timer-display]');
      if (disp) {
        disp.textContent = fmtClock(mode === 'countdown' ? remainingSec : elapsedSec);
        disp.classList.toggle('is-running', running);
      }
      const bar = container.querySelector('[data-timer-bar]');
      if (bar) bar.style.width = getProgressPct().toFixed(1) + '%';

      const btn = container.querySelector('[data-timer-toggle]');
      if (btn) btn.innerHTML = `${ico(running ? 'pause' : 'play', 'sm')}<span>${running ? 'إيقاف مؤقت' : 'بدء'}</span>`;
    }

    function taskStatus(t) {
      if (t.done) return 'done';
      return t.status || 'todo';
    }

    function render() {
      const ico = icon();
      const state = store.getState();
      const todayKey = getTodayKey();
      const activities = (state.activities || []).filter((a) => !a.archived);
      const actMap = new Map((state.activities || []).map((a) => [a.id, a]));
      const tasks = state.tasks || [];

      const counts = {
        all: tasks.length,
        open: tasks.filter((t) => !t.done).length,
        today: tasks.filter((t) => !t.done && t.dueDate === todayKey).length,
        done: tasks.filter((t) => t.done).length
      };

      const filteredTasks = tasks.filter((t) => {
        if (filter === 'open') return !t.done;
        if (filter === 'today') return !t.done && t.dueDate === todayKey;
        if (filter === 'done') return t.done;
        return true;
      });

      // Sort open tasks by priority (high -> normal -> low), done tasks at bottom
      const pWeight = { high: 0, normal: 1, low: 2 };
      filteredTasks.sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (pWeight[a.priority || 'normal'] ?? 1) - (pWeight[b.priority || 'normal'] ?? 1);
      });

      const taskRows = filteredTasks.map((t) => {
        const linked = t.activityId ? actMap.get(t.activityId) : null;
        const prio = PRIORITIES.find((p) => p.id === (t.priority || 'normal')) || PRIORITIES[1];
        const stId = taskStatus(t);
        const st = STATUSES.find((s) => s.id === stId) || STATUSES[0];

        if (editingId === t.id) {
          return `
            <form class="task-edit-box" data-form="edit-task" data-task-id="${esc(t.id)}">
              <input class="input" name="title" type="text" value="${esc(t.title)}" required />
              <div class="task-options-row">
                <select class="brush-select" name="priority" aria-label="الأولوية">
                  ${PRIORITIES.map((p) => `<option value="${p.id}" ${(t.priority || 'normal') === p.id ? 'selected' : ''}>أولوية: ${p.label}</option>`).join('')}
                </select>
                <select class="brush-select" name="status" aria-label="الحالة">
                  ${STATUSES.map((s) => `<option value="${s.id}" ${stId === s.id ? 'selected' : ''}>الحالة: ${s.label}</option>`).join('')}
                </select>
                <select class="brush-select" name="activityId" aria-label="ربط بنشاط">
                  <option value="">عام (غير مرتبط)</option>
                  ${activities.map((a) => `<option value="${esc(a.id)}" ${t.activityId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
                </select>
                <label class="date-pill-wrap" title="تاريخ الاستحقاق">
                  ${ico('calendar', 'sm')}
                  <span class="font-num" data-date-label>${esc(t.dueDate || 'بدون تاريخ')}</span>
                  <input type="date" name="dueDate" value="${esc(t.dueDate || '')}" class="date-pill-native" />
                </label>
              </div>
              <div style="display:flex; gap:6px; justify-content:flex-end;">
                <button class="btn btn-primary btn-sm" type="submit">حفظ التعديل</button>
                <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-edit-task">إلغاء</button>
              </div>
            </form>
          `;
        }

        return `
          <div class="task-row ${t.done ? 'is-done' : ''}">
            <button type="button" class="task-check ${t.done ? 'done' : ''}" data-toggle-task="${esc(t.id)}" aria-label="إنجاز المهمة">
              ${t.done ? ico('check', 'sm') : ''}
            </button>
            <div class="task-body">
              <div class="task-title">${esc(t.title)}</div>
              <div class="task-meta">
                <button type="button" class="status-pill ${st.cls} task-pill-btn" data-cycle-status="${esc(t.id)}" title="اضغط لتبديل الحالة">${esc(st.label)}</button>
                ${(t.priority && t.priority !== 'normal') ? `<span class="status-pill ${prio.cls}">${esc(prio.label)}</span>` : ''}
                ${linked ? `<span class="task-tag"><span class="color-dot" style="background:${esc(linked.color || '#4A6B56')}; width:7px; height:7px;"></span>${esc(linked.name)}</span>` : ''}
                ${t.dueDate ? `<span class="task-tag font-num">${ico('calendar', 'sm')}<span>${esc(t.dueDate)}</span></span>` : ''}
              </div>
            </div>
            <div class="task-row-actions">
              <button type="button" class="tree-mini-btn" data-edit-task="${esc(t.id)}" title="تعديل المهمة" aria-label="تعديل">${ico('edit', 'sm')}</button>
              <button type="button" class="tree-mini-btn danger" data-del-task="${esc(t.id)}" title="حذف المهمة" aria-label="حذف">${ico('trash', 'sm')}</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="tasks-layout">
          <section class="tasks-card">
            <div class="card-header-row">
              <div>
                <h2 class="card-title" style="font-size:1.2rem;">المهام اليومية</h2>
                <div class="card-subtitle">نظّم أولوياتك واربطها بأنشطتك بسهولة</div>
              </div>
              <div class="task-filters">
                <button type="button" class="mode-chip ${filter === 'all' ? 'active' : ''}" data-filter="all">الكل <span class="font-num muted">${counts.all}</span></button>
                <button type="button" class="mode-chip ${filter === 'open' ? 'active' : ''}" data-filter="open">النشطة <span class="font-num muted">${counts.open}</span></button>
                <button type="button" class="mode-chip ${filter === 'today' ? 'active' : ''}" data-filter="today">اليوم <span class="font-num muted">${counts.today}</span></button>
                <button type="button" class="mode-chip ${filter === 'done' ? 'active' : ''}" data-filter="done">المكتملة <span class="font-num muted">${counts.done}</span></button>
              </div>
            </div>

            <form class="task-add-form" data-form="add-task">
              <input class="task-add-input" name="title" type="text" placeholder="أضف مهمة جديدة..." required />
              <div class="task-options-row">
                <select class="brush-select" name="priority" aria-label="الأولوية">
                  <option value="normal">أولوية: عادية</option>
                  <option value="high">أولوية: عالية</option>
                  <option value="low">أولوية: منخفضة</option>
                </select>
                <select class="brush-select" name="activityId" aria-label="ربط بنشاط">
                  <option value="">عام (غير مرتبط)</option>
                  ${activities.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}
                </select>
                <label class="date-pill-wrap" title="تاريخ الاستحقاق">
                  ${ico('calendar', 'sm')}
                  <span class="font-num" data-date-label>تاريخ الاستحقاق</span>
                  <input type="date" name="dueDate" class="date-pill-native" aria-label="تاريخ الاستحقاق" />
                </label>
                <button class="btn btn-primary btn-sm" type="submit">${ico('plus', 'sm')}<span>إضافة</span></button>
              </div>
            </form>

            <div class="task-list">
              ${taskRows || '<div class="empty-state" style="padding:26px 12px;"><div class="muted">لا توجد مهام مطابقة هنا حالياً.</div></div>'}
            </div>
          </section>

          <aside class="timer-card" aria-label="مؤقّت التركيز المستقل">
            <div class="timer-head-pill">${ico('clock', 'sm')}<span>مؤقّت تركيز يدوي</span></div>
            <input class="timer-focus-input" type="text" data-timer-label value="${esc(focusLabel)}" placeholder="عن ماذا تركّز الآن؟ (اختياري)" />
            <div class="timer-display font-num ${running ? 'is-running' : ''}" data-timer-display>
              ${fmtClock(mode === 'countdown' ? remainingSec : elapsedSec)}
            </div>
            <div class="timer-progress-track" aria-hidden="true">
              <div class="timer-progress-fill" data-timer-bar style="width:${getProgressPct().toFixed(1)}%;"></div>
            </div>
            <div class="timer-presets">
              ${[15, 25, 45, 60].map((m) => `
                <button type="button" class="mode-chip ${mode === 'countdown' && durationSec === m * 60 ? 'active' : ''}" data-preset-min="${m}">${m}د</button>
              `).join('')}
              <button type="button" class="mode-chip ${mode === 'stopwatch' ? 'active' : ''}" data-preset-mode="stopwatch">تصاعدي</button>
            </div>
            <div class="timer-actions">
              <button type="button" class="btn btn-primary" data-timer-toggle>${ico(running ? 'pause' : 'play', 'sm')}<span>${running ? 'إيقاف مؤقت' : 'بدء'}</span></button>
              <button type="button" class="btn" data-timer-reset title="تصفير">${ico('reset', 'sm')}<span>تصفير</span></button>
            </div>
            <div class="muted" style="line-height:1.5;">المؤقّت مستقل عن الجدول؛ لوّن مربعاتك بنفسك بعد انتهاء الجلسة.</div>
          </aside>
        </div>
      `;

      bindEvents();
    }

    function bindDatePillLabels(root) {
      root.querySelectorAll('.date-pill-wrap').forEach((wrap) => {
        const input = wrap.querySelector('input[type="date"]');
        const label = wrap.querySelector('[data-date-label]');
        if (!input || !label) return;
        input.addEventListener('change', () => {
          label.textContent = input.value || 'تاريخ الاستحقاق';
          wrap.classList.toggle('has-value', Boolean(input.value));
        });
        wrap.addEventListener('click', () => {
          if (typeof input.showPicker === 'function') {
            try { input.showPicker(); } catch (_) {}
          }
        });
      });
    }

    function bindEvents() {
      bindDatePillLabels(container);

      const form = container.querySelector('[data-form="add-task"]');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = form.title.value.trim();
          if (!title) return;
          const prio = form.priority.value || 'normal';
          const actId = form.activityId.value || null;
          const due = form.dueDate.value || null;
          const created = store.addTask({ title, activityId: actId, dueDate: due });
          if (created && prio !== 'normal') {
            store.mutate((s) => {
              const target = s.tasks.find((x) => x.id === created.id);
              if (target) { target.priority = prio; target.status = 'todo'; }
            }, 'task:update');
          }
        });
      }

      container.querySelectorAll('[data-filter]').forEach((b) => {
        b.addEventListener('click', () => { filter = b.dataset.filter; render(); });
      });

      container.querySelectorAll('[data-toggle-task]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.toggleTask;
          store.mutate((s) => {
            const t = s.tasks.find((x) => x.id === id);
            if (!t) return;
            t.done = !t.done;
            t.status = t.done ? 'done' : 'todo';
          }, 'task:toggle');
        });
      });

      container.querySelectorAll('[data-cycle-status]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.cycleStatus;
          const order = ['todo', 'doing', 'done'];
          store.mutate((s) => {
            const t = s.tasks.find((x) => x.id === id);
            if (!t) return;
            const cur = taskStatus(t);
            const next = order[(order.indexOf(cur) + 1) % order.length];
            t.status = next;
            t.done = next === 'done';
          }, 'task:status');
        });
      });

      container.querySelectorAll('[data-edit-task]').forEach((b) => {
        b.addEventListener('click', () => { editingId = b.dataset.editTask; render(); });
      });

      const cancelEdit = container.querySelector('[data-action="cancel-edit-task"]');
      if (cancelEdit) cancelEdit.addEventListener('click', () => { editingId = null; render(); });

      const editForm = container.querySelector('[data-form="edit-task"]');
      if (editForm) {
        editForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const id = editForm.dataset.taskId;
          const title = editForm.title.value.trim();
          if (!title) return;
          const st = editForm.status.value;
          store.mutate((s) => {
            const t = s.tasks.find((x) => x.id === id);
            if (!t) return;
            t.title = title;
            t.priority = editForm.priority.value;
            t.status = st;
            t.done = st === 'done';
            t.activityId = editForm.activityId.value || null;
            t.dueDate = editForm.dueDate.value || null;
          }, 'task:edit');
          editingId = null;
        });
      }

      container.querySelectorAll('[data-del-task]').forEach((b) => {
        b.addEventListener('click', () => store.deleteTask(b.dataset.delTask));
      });

      const labelInput = container.querySelector('[data-timer-label]');
      if (labelInput) {
        labelInput.addEventListener('input', () => { focusLabel = labelInput.value; });
      }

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
