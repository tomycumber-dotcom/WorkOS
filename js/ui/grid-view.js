/**
 * WorkOS — Rolling 7-Day Hand-Ruled Study Tracker Grid View
 * Sharp desk-paper grid inspired by My Study Tracker with translucent
 * crisp-edged data-plot fills inspired by Perceptions of Probability.
 */
(function (global) {
  const DAYS_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    if (typeof document === 'undefined') return;
    let wrap = document.querySelector('.wos-toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'wos-toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'wos-toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 2600);
  }

  function createGridView(container, store, sidePeek) {
    const Schema = global.WorkOSSchema;
    const Analytics = global.WorkOSAnalytics;
    const Pointer = global.WorkOSPointer;
    const icon = () => global.WorkOSIcons.icon;
    const stroke = Pointer.createStrokeTracker();

    let longPressTimer = null;
    let longPressFired = false;

    function clearLongPress() {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    document.addEventListener('pointerup', () => {
      clearLongPress();
      stroke.end();
    });
    document.addEventListener('pointercancel', () => {
      clearLongPress();
      stroke.end();
    });

    function paintSquare(el, event) {
      const state = store.getState();
      const session = store.getSession();
      const actId = el.dataset.actId;
      const date = el.dataset.date;
      const slotIndex = Number(el.dataset.slot);

      if (session.noteMode) {
        if (el.dataset.sqId) {
          sidePeek.openSquare(el.dataset.sqId);
        } else {
          showToast('لوّن المربع أولاً لإضافة ملاحظة له');
        }
        return;
      }

      const info = Pointer.classifyPointer(event);
      if (session.eraser) {
        store.eraseSquare(actId, date, slotIndex);
        return;
      }

      if (!session.activeModeId) {
        const firstMode = Schema.getModesForActivity(state, state.activities.find((a) => a.id === actId))[0];
        if (!firstMode) {
          showToast('أضف نوع جلسة أولاً أو فعّل القالب السريع بالأعلى لبدء التلوين');
          return;
        }
        session.activeModeId = firstMode.id;
      }

      const useBranch = session.activeActivityId === actId ? session.activeBranchId : null;
      const useItem = session.activeActivityId === actId ? session.activeItemId : null;

      store.setSquare({
        activityId: actId,
        date,
        slotIndex,
        modeId: session.activeModeId,
        branchId: useBranch,
        itemId: useItem,
        inputType: info.inputType
      });
    }

    function renderCornerLegend(modes) {
      if (!modes || modes.length === 0) {
        return `<div class="corner-legend"><span style="color:var(--text-secondary);">النشاط</span></div>`;
      }
      const top = modes.slice(0, 3);
      return `<div class="corner-legend">${top.map((m) =>
        `<div class="corner-legend-item" style="color:${esc(m.color)};"><span class="corner-legend-dot" style="background:${esc(m.color)};"></span><span>${esc(m.name)}</span></div>`
      ).join('')}</div>`;
    }

    function render() {
      const ico = icon();
      const state = store.getState();
      const session = store.getSession();
      const todayKey = Schema.toDateKey(new Date());
      const dateKeys = Schema.getRollingWindow(session.windowEndKey || todayKey, state.settings.windowDays || 7);
      const activities = state.activities.filter((a) => !a.archived);
      const modeMap = new Map(state.modes.map((m) => [m.id, m]));
      const spot = session.spotlight || { type: 'none', id: null };
      const spotActive = spot.type !== 'none' && Boolean(spot.id);
      const noteMode = Boolean(session.noteMode);

      const rangeLabel = dateKeys[0] + '  ←  ' + dateKeys[dateKeys.length - 1];

      if (activities.length === 0) {
        container.innerHTML = `
          <div class="grid-toolbar">
            <div class="window-nav">
              <button type="button" class="icon-btn" data-nav="prev" aria-label="الأسبوع السابق">${ico('next', 'sm')}</button>
              <button type="button" class="btn btn-sm btn-pill" data-nav="today">اليوم</button>
              <button type="button" class="icon-btn" data-nav="next" aria-label="الأسبوع التالي">${ico('prev', 'sm')}</button>
              <span class="window-range-label font-num">${esc(rangeLabel)}</span>
            </div>
          </div>
          <div class="paper-card empty-state">
            <div style="color:var(--accent-violet);">${ico('grid', 'lg')}</div>
            <h3>دفترك نظيف وجاهز</h3>
            <div class="muted">أضف أول نشاط من الشريط الجانبي (زر «نشاط جديد») لبدء التخطيط والتلوين.</div>
          </div>
        `;
        bindNav();
        return;
      }

      const headerDays = dateKeys.map((dk) => {
        const d = Schema.parseDateKey(dk);
        const dayName = DAYS_AR[d.getDay()];
        const isToday = dk === todayKey;
        const hasNote = Boolean(state.notes.day[dk]);
        return `<th class="${isToday ? 'col-today' : ''}">
          <button type="button" class="hobo-day-head ${isToday ? 'is-today' : ''}" data-day-note="${esc(dk)}" title="ملاحظة اليوم">
            <span>${esc(dayName)}</span>
            <span class="hobo-day-num font-num">${d.getDate()}${isToday ? '<span class="today-dot"></span>' : ''}${hasNote ? '·' : ''}</span>
          </button>
        </th>`;
      }).join('');

      const rowsHtml = activities.map((act) => {
        const isSpotAct = spotActive && spot.type === 'activity' && spot.id === act.id;
        const isDimRow = spotActive && spot.type === 'activity' && spot.id !== act.id;
        const winMin = Analytics.getActivityWindowMinutes(state, act.id, dateKeys);
        const hasWeekNote = Boolean(state.notes.activityWeek[act.id + '|' + dateKeys[dateKeys.length - 1]]);

        const cellsHtml = dateKeys.map((dk) => {
          const isToday = dk === todayKey;
          const todayCls = isToday ? 'col-today' : '';

          if (act.trackType === 'binary') {
            const ck = act.id + '|' + dk;
            const done = Boolean(state.counters[ck] && state.counters[ck].done);
            return `<td class="${todayCls}" style="text-align:center;">
              <button type="button" class="binary-box ${done ? 'done' : ''}" data-bin-act="${esc(act.id)}" data-bin-date="${esc(dk)}" aria-label="إنجاز">
                ${done ? ico('check', 'sm') : ''}
              </button>
            </td>`;
          }

          if (act.trackType === 'counter') {
            const ck = act.id + '|' + dk;
            const val = (state.counters[ck] && state.counters[ck].value) || 0;
            return `<td class="${todayCls}">
              <div class="counter-cell">
                <button type="button" class="tree-mini-btn" data-cnt-act="${esc(act.id)}" data-cnt-date="${esc(dk)}" data-cnt-delta="1">+</button>
                <span class="counter-val font-num">${val}</span>
                <button type="button" class="tree-mini-btn" data-cnt-act="${esc(act.id)}" data-cnt-date="${esc(dk)}" data-cnt-delta="-1">−</button>
              </div>
            </td>`;
          }

          // Edge-to-edge ruled squares matrix inside day cell
          const daySquares = state.squares.filter((q) => q.activityId === act.id && q.date === dk);
          const bySlot = new Map(daySquares.map((q) => [q.slotIndex, q]));
          const maxSlot = daySquares.reduce((m, q) => Math.max(m, q.slotIndex), -1);
          const baseCap = Math.max(4, Number(act.dailyCapacity) || 8);
          const cols = 4;
          const totalSlots = maxSlot >= baseCap
            ? Math.ceil((maxSlot + 2) / cols) * cols
            : Math.ceil(baseCap / cols) * cols;

          let sqHtml = '';
          for (let i = 0; i < totalSlots; i++) {
            const q = bySlot.get(i);
            const isExtra = i >= baseCap;
            const mode = q ? modeMap.get(q.modeId) : null;
            const filledCls = q ? 'filled' : '';
            const markerCls = (q && q.inputType === 'pen') ? 'is-marker' : '';
            const noteCls = (q && q.note) ? 'has-note' : '';
            const matchCls = (q && spotActive && Analytics.matchesSpotlight(q, spot)) ? 'spot-match' : '';
            const sqInk = (q && mode) ? esc(mode.color) : '';
            const styleAttr = sqInk ? `style="--sq-ink:${sqInk};"` : '';
            const titleAttr = q ? `title="${esc((mode ? mode.name : '') + (q.note ? ' — ' + q.note : ''))}"` : '';

            sqHtml += `<div class="sq ${filledCls} ${markerCls} ${noteCls} ${isExtra ? 'is-extra' : ''} ${matchCls}"
              role="button" tabindex="-1"
              data-sq-id="${q ? esc(q.id) : ''}"
              data-act-id="${esc(act.id)}"
              data-date="${esc(dk)}"
              data-slot="${i}"
              ${styleAttr} ${titleAttr}></div>`;
          }

          return `<td class="sq-cell ${todayCls}"><div class="sq-grid" style="--sq-cols:${cols};">${sqHtml}</div></td>`;
        }).join('');

        const metaText = (act.trackType === 'time' || act.trackType === 'project')
          ? `<span dir="ltr">${esc(act.unitMin)}</span> د / مربع`
          : (act.trackType === 'binary' ? 'إنجاز يومي' : 'عدّاد');

        return `
          <tr class="hobo-row ${isDimRow ? 'is-dimmed' : ''}">
            <td class="hobo-act-cell">
              <button type="button" class="hobo-act-btn ${isSpotAct ? 'active-spot' : ''}" data-row-spot="${esc(act.id)}">
                <span class="hobo-act-swatch" style="background:${esc(act.color || '#9B4DFF')}"></span>
                <span>${esc(act.name)}</span>
              </button>
              <div class="act-meta-line">
                <span class="font-num">${metaText}</span>
                <button type="button" class="tree-mini-btn" data-week-note="${esc(act.id)}" title="ملاحظة الأسبوع">${ico('note', 'sm')}${hasWeekNote ? '·' : ''}</button>
              </div>
            </td>
            ${cellsHtml}
            <td class="hobo-summary-cell">
              <div class="summary-total font-num">${act.trackType === 'time' || act.trackType === 'project' ? esc(Analytics.formatMinutes(winMin)) : '—'}</div>
            </td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div class="grid-toolbar">
          <div class="window-nav">
            <button type="button" class="icon-btn" data-nav="prev" title="7 أيام للخلف" aria-label="السابق">${ico('next', 'sm')}</button>
            <button type="button" class="btn btn-sm btn-pill" data-nav="today">اليوم</button>
            <button type="button" class="icon-btn" data-nav="next" title="7 أيام للأمام" aria-label="التالي">${ico('prev', 'sm')}</button>
            <span class="window-range-label font-num">${esc(rangeLabel)}</span>
          </div>
          <div class="grid-hint">${noteMode ? 'وضع الملاحظات: اضغط على أي مربع ملوّن' : 'اضغط/اسحب للتلوين · مطوّلاً أو زر «ملاحظة» للتفاصيل'}</div>
        </div>

        <div class="grid-card">
          <table class="hobo-table ${spotActive ? 'spotlight-active' : ''} ${noteMode ? 'note-mode' : ''}">
            <thead>
              <tr>
                <th class="col-activity">${renderCornerLegend(state.modes)}</th>
                ${headerDays}
                <th class="col-summary">الإجمالي</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;

      bindNav();
      bindGridEvents();
    }

    function bindNav() {
      const prev = container.querySelector('[data-nav="prev"]');
      const next = container.querySelector('[data-nav="next"]');
      const today = container.querySelector('[data-nav="today"]');
      const step = store.getState().settings.windowDays || 7;

      if (prev) prev.addEventListener('click', () => {
        const cur = store.getSession().windowEndKey || Schema.toDateKey(new Date());
        store.setSession({ windowEndKey: Schema.shiftDateKey(cur, -step) }, 'window');
      });
      if (next) next.addEventListener('click', () => {
        const cur = store.getSession().windowEndKey || Schema.toDateKey(new Date());
        store.setSession({ windowEndKey: Schema.shiftDateKey(cur, step) }, 'window');
      });
      if (today) today.addEventListener('click', () => {
        store.setSession({ windowEndKey: Schema.toDateKey(new Date()) }, 'window');
      });
    }

    function bindGridEvents() {
      container.querySelectorAll('[data-row-spot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.rowSpot;
          store.setSession({ activeActivityId: id, activeBranchId: null, activeItemId: null }, 'brush');
          store.toggleSpotlight('activity', id);
        });
      });

      container.querySelectorAll('[data-day-note]').forEach((btn) => {
        btn.addEventListener('click', () => sidePeek.openDayNote(btn.dataset.dayNote));
      });

      container.querySelectorAll('[data-week-note]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const endKey = store.getSession().windowEndKey || Schema.toDateKey(new Date());
          sidePeek.openWeekNote(btn.dataset.weekNote, endKey);
        });
      });

      container.querySelectorAll('[data-bin-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const actId = btn.dataset.binAct;
          const date = btn.dataset.binDate;
          const ck = actId + '|' + date;
          const prev = store.getState().counters[ck];
          store.setCounter(actId, date, { done: !(prev && prev.done) });
        });
      });

      container.querySelectorAll('[data-cnt-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const actId = btn.dataset.cntAct;
          const date = btn.dataset.cntDate;
          const delta = Number(btn.dataset.cntDelta) || 0;
          const ck = actId + '|' + date;
          const cur = (store.getState().counters[ck] && store.getState().counters[ck].value) || 0;
          store.setCounter(actId, date, { value: Math.max(0, cur + delta) });
        });
      });

      container.querySelectorAll('.sq').forEach((sq) => {
        sq.addEventListener('pointerdown', (e) => {
          if (e.button === 2) return;
          e.preventDefault();
          longPressFired = false;
          clearLongPress();

          if (store.getSession().noteMode) {
            paintSquare(sq, e);
            return;
          }

          if (sq.dataset.sqId) {
            longPressTimer = setTimeout(() => {
              longPressFired = true;
              stroke.end();
              sidePeek.openSquare(sq.dataset.sqId);
            }, 430);
          }

          const key = sq.dataset.actId + '|' + sq.dataset.date + '|' + sq.dataset.slot;
          stroke.begin(e);
          if (stroke.shouldPaint(key) && !longPressFired) paintSquare(sq, e);
        });

        sq.addEventListener('pointerenter', (e) => {
          if (!stroke.isActive()) return;
          clearLongPress();
          const key = sq.dataset.actId + '|' + sq.dataset.date + '|' + sq.dataset.slot;
          if (stroke.shouldPaint(key)) paintSquare(sq, e);
        });

        sq.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          clearLongPress();
          if (sq.dataset.sqId) sidePeek.openSquare(sq.dataset.sqId);
        });
      });
    }

    return { render, showToast };
  }

  global.WorkOSGridView = { createGridView, showToast };
})(typeof window !== 'undefined' ? window : globalThis);
