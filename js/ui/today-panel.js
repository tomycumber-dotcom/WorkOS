/**
 * WorkOS — Artistic Today Panel (Detached Top Floating Card)
 * Persistent local image, looping muted video, or focus audio (via IndexedDB),
 * displaying a clean tabular clock + date + optional deadline countdown.
 * Also provides preview data for the collapsed circular avatar rail.
 */
(function (global) {
  const MEDIA_KEY = 'today-media';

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

  function createTodayPanel(container, store, options) {
    const onMediaUpdate = options && typeof options.onMediaUpdate === 'function' ? options.onMediaUpdate : null;
    const icon = () => global.WorkOSIcons.icon;
    let editing = false;
    let audioPlaying = false;
    let audioEl = null;
    let objectUrlCache = null;
    let mediaDbLoaded = false;

    function revokeCache() {
      if (objectUrlCache) {
        try { URL.revokeObjectURL(objectUrlCache); } catch (_) {}
        objectUrlCache = null;
      }
    }

    function stopAudio() {
      if (audioEl) {
        audioEl.pause();
        audioEl = null;
      }
      audioPlaying = false;
    }

    function notifyPreview() {
      if (!onMediaUpdate) return;
      const tp = store.getState().todayPanel || {};
      const src = objectUrlCache || tp.mediaData || '';
      onMediaUpdate({
        type: tp.mediaType || 'none',
        src,
        hasVisual: Boolean(src && (tp.mediaType === 'image' || tp.mediaType === 'video'))
      });
    }

    async function hydratePersistedMedia() {
      if (mediaDbLoaded || !global.WorkOSMediaDB) return;
      mediaDbLoaded = true;
      const record = await global.WorkOSMediaDB.get(MEDIA_KEY);
      if (record && record.blob) {
        revokeCache();
        objectUrlCache = URL.createObjectURL(record.blob);
        render();
      }
    }

    function getClockText() {
      return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    }

    function getDateText() {
      return new Date().toLocaleDateString('ar-MA', { weekday: 'short', day: 'numeric', month: 'short' });
    }

    function tick() {
      const clock = container.querySelector('[data-today-clock]');
      if (clock) clock.textContent = getClockText();
      const cd = container.querySelector('[data-today-cd]');
      if (cd) cd.textContent = formatCountdown((store.getState().todayPanel || {}).countdownTarget);
    }

    const timer = setInterval(tick, 15000);

    function render() {
      if (!mediaDbLoaded) hydratePersistedMedia();
      const ico = icon();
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
              <div class="today-clock font-num" data-today-clock>${esc(getClockText())}</div>
              <div class="today-date-label">${esc(getDateText())}</div>
            </div>
            <button type="button" class="icon-btn today-edit-btn" data-action="toggle-edit" title="تخصيص اللوحة الفنية" aria-label="تخصيص اللوحة الفنية">${ico('edit', 'sm')}</button>
          </div>
          <div class="today-art-bottom">
            ${hasAudio ? `
              <div class="today-audio-bar">
                <button type="button" class="tree-mini-btn" data-action="toggle-audio" aria-label="تشغيل أو إيقاف الصوت">${ico(audioPlaying ? 'pause' : 'play', 'sm')}</button>
                <span class="today-audio-name">${esc(tp.mediaName || 'صوت تركيز')}</span>
              </div>
            ` : ''}
            ${cdText ? `
              <div class="today-countdown">
                <span class="today-cd-title">${esc(tp.countdownTitle || 'موعد محدد')}</span>
                <span class="today-cd-value font-num" data-today-cd>${esc(cdText)}</span>
              </div>
            ` : (!hasVisual && !hasAudio ? `<button type="button" class="today-empty-hint" data-action="toggle-edit">${ico('image', 'sm')}<span>أضف صورة أو فيديو للوحة</span></button>` : '')}
          </div>
        </div>
      `;

      const editorHtml = editing ? `
        <form class="today-editor" data-form="today-edit">
          <div class="section-label">تخصيص اللوحة الفنية</div>
          <input class="input" name="cdTitle" type="text" placeholder="عنوان الموعد (مثال: الامتحان النهائي)" value="${esc(tp.countdownTitle || '')}" style="font-size:var(--fs-meta); padding:7px 9px;" />
          <input class="input" name="cdTarget" type="datetime-local" value="${esc(tp.countdownTarget || '')}" style="font-size:var(--fs-meta); padding:7px 9px;" />
          <label class="section-label" for="tpFile" style="margin-top:2px;">صورة / فيديو صامت / صوت تركيز</label>
          <input id="tpFile" type="file" accept="image/*,video/*,audio/*" style="font-size:0.72rem; color:var(--text-secondary);" />
          <div style="display:flex; gap:6px; margin-top:2px;">
            <button class="btn btn-primary btn-sm" type="submit" style="flex:1;">حفظ</button>
            <button class="btn btn-ghost btn-sm" type="button" data-action="clear-media">مسح</button>
          </div>
        </form>
      ` : '';

      container.innerHTML = cardHtml + editorHtml;
      notifyPreview();
      bindEvents();
    }

    function bindEvents() {
      container.querySelectorAll('[data-action="toggle-edit"]').forEach((btn) => {
        btn.addEventListener('click', () => { editing = !editing; render(); });
      });

      const clearBtn = container.querySelector('[data-action="clear-media"]');
      if (clearBtn) {
        clearBtn.addEventListener('click', async () => {
          stopAudio();
          revokeCache();
          if (global.WorkOSMediaDB) await global.WorkOSMediaDB.remove(MEDIA_KEY);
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
          const tp = store.getState().todayPanel || {};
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
        form.addEventListener('submit', async (e) => {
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

          stopAudio();
          revokeCache();
          objectUrlCache = URL.createObjectURL(file);

          if (global.WorkOSMediaDB) {
            await global.WorkOSMediaDB.put(MEDIA_KEY, file, { type, name: file.name });
            finish({ mediaType: type, mediaData: '', mediaName: file.name });
            return;
          }

          if (type === 'image' && file.size <= 900 * 1024 && typeof FileReader !== 'undefined') {
            const reader = new FileReader();
            reader.onload = () => {
              revokeCache();
              finish({ mediaType: 'image', mediaData: String(reader.result || ''), mediaName: file.name });
            };
            reader.onerror = () => finish(null);
            reader.readAsDataURL(file);
          } else {
            finish({ mediaType: type, mediaData: '', mediaName: file.name });
          }
        });
      }
    }

    return {
      render,
      getPreview: () => {
        const tp = store.getState().todayPanel || {};
        const src = objectUrlCache || tp.mediaData || '';
        return {
          type: tp.mediaType || 'none',
          src,
          hasVisual: Boolean(src && (tp.mediaType === 'image' || tp.mediaType === 'video'))
        };
      },
      destroy: () => {
        clearInterval(timer);
        stopAudio();
        revokeCache();
      }
    };
  }

  global.WorkOSTodayPanel = { createTodayPanel };
})(typeof window !== 'undefined' ? window : globalThis);
