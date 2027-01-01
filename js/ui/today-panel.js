/**
 * WorkOS v2.0 — Artistic Today Square Panel
 * User drops an image, looping muted video, or focus audio,
 * displaying only the clean current clock + optional deadline countdown.
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCountdown(targetIso) {
    if (!targetIso) return '';
    const t = new Date(targetIso).getTime();
    if (Number.isNaN(t)) return '';
    const diffMs = t - Date.now();
    if (diffMs <= 0) return 'حان الموعد';
    const totalHours = Math.floor(diffMs / 3600000);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days > 0) return days + ' يوم · ' + hours + ' س';
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return hours + ' س · ' + mins + ' د';
  }

  function createTodayPanel(container, store) {
    const icon = global.WorkOSIcons.icon;
    let editing = false;
    let audioPlaying = false;
    let audioEl = null;
    let objectUrlCache = null; // used for local videos/audio too big for localStorage

    function getClockText() {
      return new Date().toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
    }

    function getDateText() {
      return new Date().toLocaleDateString('ar-MA', { weekday: 'short', day: 'numeric', month: 'short' });
    }

    function tick() {
      const clock = container.querySelector('[data-today-clock]');
      if (clock) clock.textContent = getClockText();
      const cd = container.querySelector('[data-today-cd]');
      if (cd) cd.textContent = formatCountdown(store.getState().todayPanel.countdownTarget);
    }

    const timer = setInterval(tick, 15000);

    function render() {
      const tp = store.getState().todayPanel || {};
      const src = objectUrlCache || tp.mediaData || '';
      const hasVisual = Boolean(src && (tp.mediaType === 'image' || tp.mediaType === 'video'));
      const hasAudio = Boolean(src && tp.mediaType === 'audio');
      const cdText = formatCountdown(tp.countdownTarget);

      let mediaHtml = '';
      if (hasVisual && tp.mediaType === 'image') {
        mediaHtml = `<img class="today-art-media" src="${esc(src)}" alt="" /><div class="today-art-scrim"></div>`;
      } else if (hasVisual && tp.mediaType === 'video') {
        mediaHtml = `<video class="today-art-media" src="${esc(src)}" autoplay loop muted playsinline></video><div class="today-art-scrim"></div>`;
      }

      const cardHtml = `
        <div class="today-art-card ${hasVisual ? 'has-visual' : ''}">
          ${mediaHtml}
          <div class="today-art-top">
            <div>
              <div class="today-clock font-num tabular-nums" data-today-clock>${esc(getClockText())}</div>
              <div class="today-date-label">${esc(getDateText())}</div>
            </div>
            <button type="button" class="icon-btn" data-action="toggle-edit" title="تخصيص اللوحة الفنية" aria-label="تخصيص اللوحة الفنية">${icon('pen', 'sm')}</button>
          </div>
          <div class="today-art-bottom">
            ${hasAudio ? `
              <div class="today-audio-bar">
                <button type="button" class="tree-mini-btn" data-action="toggle-audio" aria-label="تشغيل أو إيقاف الصوت">${audioPlaying ? '❚❚' : '▶'}</button>
                <span class="today-audio-name">${esc(tp.mediaName || 'صوت تركيز')}</span>
              </div>
            ` : ''}
            ${cdText ? `
              <div class="today-countdown">
                <span class="today-cd-title">${esc(tp.countdownTitle || 'موعد محدد')}</span>
                <span class="today-cd-value tabular-nums" data-today-cd>${esc(cdText)}</span>
              </div>
            ` : ''}
          </div>
        </div>
      `;

      const editorHtml = editing ? `
        <form class="today-editor" data-form="today-edit">
          <div class="section-label">تخصيص لوحة اليوم الفنية</div>
          <input class="input-bare" name="cdTitle" type="text" placeholder="عنوان الموعد (مثال: الامتحان النهائي)" value="${esc(tp.countdownTitle || '')}" style="background:var(--bg-surface); border-color:var(--border-hairline);" />
          <input class="input-bare" name="cdTarget" type="datetime-local" value="${esc(tp.countdownTarget || '')}" style="background:var(--bg-surface); border-color:var(--border-hairline);" />
          <label class="section-label" for="tpFile">صورة / فيديو صامت / صوت تركيز</label>
          <input id="tpFile" type="file" accept="image/*,video/*,audio/*" style="font-size:11px;" />
          <div style="display:flex; gap:6px;">
            <button class="btn btn-primary" type="submit" style="flex:1;">حفظ</button>
            <button class="btn" type="button" data-action="clear-media">مسح الوسائط</button>
          </div>
        </form>
      ` : '';

      container.innerHTML = cardHtml + editorHtml;
      bindEvents();
    }

    function bindEvents() {
      const editBtn = container.querySelector('[data-action="toggle-edit"]');
      if (editBtn) editBtn.addEventListener('click', () => { editing = !editing; render(); });

      const clearBtn = container.querySelector('[data-action="clear-media"]');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          if (audioEl) { audioEl.pause(); audioEl = null; }
          if (objectUrlCache) { try { URL.revokeObjectURL(objectUrlCache); } catch (_) {} objectUrlCache = null; }
          audioPlaying = false;
          store.mutate((s) => {
            s.todayPanel.mediaType = 'none';
            s.todayPanel.mediaData = '';
            s.todayPanel.mediaName = '';
          }, 'today:clear');
        });
      }

      const audioBtn = container.querySelector('[data-action="toggle-audio"]');
      if (audioBtn) {
        audioBtn.addEventListener('click', () => {
          const tp = store.getState().todayPanel;
          const src = objectUrlCache || tp.mediaData;
          if (!src) return;
          if (!audioEl) {
            audioEl = new Audio(src);
            audioEl.loop = true;
          }
          if (audioPlaying) {
            audioEl.pause();
            audioPlaying = false;
          } else {
            audioEl.play().catch(() => {});
            audioPlaying = true;
          }
          render();
        });
      }

      const form = container.querySelector('[data-form="today-edit"]');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = form.cdTitle.value.trim();
          const target = form.cdTarget.value;
          const fileInput = form.querySelector('#tpFile');
          const file = fileInput && fileInput.files ? fileInput.files[0] : null;

          const finish = (mediaPatch) => {
            store.mutate((s) => {
              s.todayPanel.countdownTitle = title;
              s.todayPanel.countdownTarget = target;
              if (mediaPatch) Object.assign(s.todayPanel, mediaPatch);
            }, 'today:update');
            editing = false;
          };

          if (!file) {
            finish(null);
            return;
          }

          const type = file.type.startsWith('video/') ? 'video'
            : (file.type.startsWith('audio/') ? 'audio' : 'image');

          // Small images save permanently in localStorage; large video/audio stream smoothly via ObjectURL
          if (type === 'image' && file.size <= 900 * 1024 && typeof FileReader !== 'undefined') {
            const reader = new FileReader();
            reader.onload = () => {
              objectUrlCache = null;
              finish({ mediaType: 'image', mediaData: String(reader.result || ''), mediaName: file.name });
            };
            reader.onerror = () => finish(null);
            reader.readAsDataURL(file);
          } else {
            if (objectUrlCache) { try { URL.revokeObjectURL(objectUrlCache); } catch (_) {} }
            if (audioEl) { audioEl.pause(); audioEl = null; audioPlaying = false; }
            objectUrlCache = URL.createObjectURL(file);
            finish({ mediaType: type, mediaData: '', mediaName: file.name });
          }
        });
      }
    }

    return { render, destroy: () => clearInterval(timer) };
  }

  global.WorkOSTodayPanel = { createTodayPanel };
})(typeof window !== 'undefined' ? window : globalThis);
