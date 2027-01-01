/**
 * WorkOS — Floating Dual-Card Sidebar
 * Top detached card: Artistic Today Panel (collapses to circular avatar/day pill).
 * Bottom detached card: Hierarchical Tree (Domains -> Activities -> Branches -> Items)
 * with pinned Violet CTA button (collapses to compact icon rail with violet + button).
 */
(function (global) {
  const PRESET_COLORS = [
    '#9B4DFF', // Electric Violet
    '#608FC2', // Slate Blue
    '#67A089', // Clean Sage
    '#D6A54F', // Honey Amber
    '#C87996', // Soft Rose
    '#B86ED6'  // Orchid
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSidebar(container, store, sidePeek) {
    const expandedActs = new Set();
    const expandedBranches = new Set();
    let showAddActivity = false;
    let showAddDomain = false;
    let selectedActColor = PRESET_COLORS[0];
    let addingBranchFor = null;
    let addingItemFor = null; // `${actId}|${branchId}`
    let editingNode = null;   // { kind: 'domain'|'branch'|'item', actId?, branchId?, id, name }
    let mediaPreview = { type: 'none', src: '', hasVisual: false };

    const icon = () => global.WorkOSIcons.icon;

    // Detached Top Floating Card (Artistic Media + Clock)
    const topCard = document.createElement('div');
    topCard.className = 'sidebar-top-card';

    const topExpanded = document.createElement('div');
    topExpanded.className = 'sidebar-top-expanded';

    const railTop = document.createElement('div');
    railTop.className = 'sidebar-rail-top';

    topCard.appendChild(topExpanded);
    topCard.appendChild(railTop);

    // Detached Bottom Floating Tall Card (Tree + Violet CTA)
    const mainCard = document.createElement('div');
    mainCard.className = 'sidebar-main-card';

    const mainScroll = document.createElement('div');
    mainScroll.className = 'sidebar-main-scroll';

    const ctaWrap = document.createElement('div');
    ctaWrap.className = 'sidebar-cta-wrap';

    const railMain = document.createElement('div');
    railMain.className = 'sidebar-rail-main';

    mainCard.appendChild(mainScroll);
    mainCard.appendChild(ctaWrap);
    mainCard.appendChild(railMain);

    let todayPanel = null;
    let mounted = false;

    function renderRailTop() {
      const now = new Date();
      const dayNum = String(now.getDate());
      let innerHtml = `<span class="font-num" style="font-size:0.86rem; font-weight:700;">${dayNum}</span>`;
      if (mediaPreview.hasVisual && mediaPreview.type === 'image') {
        innerHtml = `<img src="${esc(mediaPreview.src)}" alt="" />`;
      } else if (mediaPreview.hasVisual && mediaPreview.type === 'video') {
        innerHtml = `<video src="${esc(mediaPreview.src)}" autoplay loop muted playsinline></video>`;
      }

      railTop.innerHTML = `
        <button type="button" class="rail-avatar-btn" data-rail-expand title="توسيع الشريط الجانبي" aria-label="توسيع الشريط الجانبي">
          ${innerHtml}
        </button>
      `;

      const expBtn = railTop.querySelector('[data-rail-expand]');
      if (expBtn) {
        expBtn.addEventListener('click', () => {
          const shell = container.closest('.app-shell');
          if (shell) shell.classList.remove('sidebar-collapsed');
        });
      }
    }

    function ensureMounted() {
      if (mounted) return;
      container.innerHTML = '';
      container.appendChild(topCard);
      container.appendChild(mainCard);

      if (global.WorkOSTodayPanel) {
        todayPanel = global.WorkOSTodayPanel.createTodayPanel(topExpanded, store, {
          onMediaUpdate: (preview) => {
            mediaPreview = preview || { type: 'none', src: '', hasVisual: false };
            renderRailTop();
          }
        });
        todayPanel.render();
      }
      renderRailTop();
      mounted = true;
    }

    function renderRailMain(activeActivities, spot) {
      const ico = icon();
      railMain.innerHTML = `
        <div class="rail-items-scroll">
          ${activeActivities.map((act) => {
            const isSpot = spot.type === 'activity' && spot.id === act.id;
            return `
              <button type="button" class="rail-dot-btn ${isSpot ? 'active' : ''}" data-rail-act="${esc(act.id)}" title="${esc(act.name)}" aria-label="${esc(act.name)}">
                <span class="rail-color-swatch" style="background:${esc(act.color || PRESET_COLORS[0])};"></span>
              </button>
            `;
          }).join('')}
        </div>
        <button type="button" class="rail-cta-btn" data-rail-add title="إضافة نشاط جديد" aria-label="إضافة نشاط جديد">
          ${ico('plus', 'sm')}
        </button>
      `;

      const addBtn = railMain.querySelector('[data-rail-add]');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const shell = container.closest('.app-shell');
          if (shell) shell.classList.remove('sidebar-collapsed');
          showAddActivity = true;
          showAddDomain = false;
          render();
        });
      }

      railMain.querySelectorAll('[data-rail-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.railAct;
          store.setSession({ activeActivityId: id, activeBranchId: null, activeItemId: null }, 'brush');
          store.toggleSpotlight('activity', id);
        });
      });
    }

    function renderCtaFooter() {
      const ico = icon();
      ctaWrap.innerHTML = `
        <button type="button" class="sidebar-cta-btn" data-action="cta-add-act">
          ${ico('plus', 'sm')}
          <span>نشاط جديد</span>
        </button>
      `;
      const btn = ctaWrap.querySelector('[data-action="cta-add-act"]');
      if (btn) {
        btn.addEventListener('click', () => {
          showAddActivity = !showAddActivity;
          showAddDomain = false;
          render();
          if (showAddActivity) {
            const input = mainScroll.querySelector('input[name="actName"]');
            if (input) input.focus();
          }
        });
      }
    }

    function renderActivityNode(act, spot) {
      const ico = icon();
      const isExp = expandedActs.has(act.id);
      const isSpotAct = spot.type === 'activity' && spot.id === act.id;
      const branches = act.branches || [];

      const branchesHtml = isExp ? `
        <div class="tree-branches">
          ${branches.map((br) => {
            const brExp = expandedBranches.has(br.id);
            const isSpotBr = spot.type === 'branch' && spot.id === br.id;
            const itemKey = act.id + '|' + br.id;
            const isEditingBr = editingNode && editingNode.kind === 'branch' && editingNode.id === br.id;
            const items = br.items || [];

            return `
              <div class="tree-branch-wrap">
                ${isEditingBr ? `
                  <form class="inline-add-form" data-form="edit-branch" data-act-id="${esc(act.id)}" data-branch-id="${esc(br.id)}" style="margin:2px 0; padding:6px;">
                    <div class="inline-add-row">
                      <input class="input" name="name" type="text" value="${esc(br.name)}" required style="padding:5px 8px; font-size:var(--fs-meta);" />
                      <button class="btn btn-primary btn-sm" type="submit">حفظ</button>
                      <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-edit">×</button>
                    </div>
                  </form>
                ` : `
                  <div class="tree-row ${isSpotBr ? 'active-spot' : ''} ${br.done ? 'is-done' : ''}">
                    <button type="button" class="tree-mini-btn" data-toggle-branch="${esc(br.id)}" aria-label="توسيع الفرع">${ico(brExp ? 'chevronDown' : 'chevronLeft', 'sm')}</button>
                    <span class="tree-row-label tree-sub-label" data-spot-type="branch" data-spot-id="${esc(br.id)}" data-act-id="${esc(act.id)}">${esc(br.name)}</span>
                    <div class="tree-row-actions">
                      <button type="button" class="tree-mini-btn" data-toggle-done-branch="${esc(itemKey)}" title="${br.done ? 'إعادة فتح' : 'تم'}">${ico('check', 'sm')}</button>
                      <button type="button" class="tree-mini-btn" data-edit-branch="${esc(itemKey)}" data-name="${esc(br.name)}" title="تعديل">${ico('edit', 'sm')}</button>
                      <button type="button" class="tree-mini-btn" data-open-item="${esc(itemKey)}" title="إضافة درس/عنصر">${ico('plus', 'sm')}</button>
                      <button type="button" class="tree-mini-btn danger" data-del-branch="${esc(itemKey)}" title="حذف">${ico('trash', 'sm')}</button>
                    </div>
                  </div>
                `}

                ${addingItemFor === itemKey ? `
                  <form class="inline-add-form" data-form="add-item" data-act-id="${esc(act.id)}" data-branch-id="${esc(br.id)}" style="margin:3px 0; padding:6px;">
                    <div class="inline-add-row">
                      <input class="input" name="itemName" type="text" placeholder="اسم الدرس/الخطوة..." required style="padding:5px 8px; font-size:var(--fs-meta);" />
                      <button class="btn btn-primary btn-sm" type="submit">+</button>
                      <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-item">×</button>
                    </div>
                  </form>
                ` : ''}

                ${brExp && items.length > 0 ? `
                  <div class="tree-items">
                    ${items.map((it) => {
                      const isSpotIt = spot.type === 'item' && spot.id === it.id;
                      const isEditingIt = editingNode && editingNode.kind === 'item' && editingNode.id === it.id;
                      const itKey = act.id + '|' + br.id + '|' + it.id;
                      if (isEditingIt) {
                        return `
                          <form class="inline-add-form" data-form="edit-item" data-act-id="${esc(act.id)}" data-branch-id="${esc(br.id)}" data-item-id="${esc(it.id)}" style="margin:2px 0; padding:6px;">
                            <div class="inline-add-row">
                              <input class="input" name="name" type="text" value="${esc(it.name)}" required style="padding:5px 8px; font-size:var(--fs-meta);" />
                              <button class="btn btn-primary btn-sm" type="submit">حفظ</button>
                              <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-edit">×</button>
                            </div>
                          </form>
                        `;
                      }
                      return `
                        <div class="tree-row ${isSpotIt ? 'active-spot' : ''} ${it.done ? 'is-done' : ''}">
                          <span class="color-dot round" style="width:5px; height:5px; background:${it.done ? 'var(--accent-violet)' : 'var(--text-muted)'}; margin-inline:4px;"></span>
                          <span class="tree-row-label tree-sub-label" data-spot-type="item" data-spot-id="${esc(it.id)}" data-branch-id="${esc(br.id)}" data-act-id="${esc(act.id)}">${esc(it.name)}</span>
                          <div class="tree-row-actions">
                            <button type="button" class="tree-mini-btn" data-toggle-done-item="${esc(itKey)}" title="${it.done ? 'إعادة فتح' : 'تم'}">${ico('check', 'sm')}</button>
                            <button type="button" class="tree-mini-btn" data-edit-item="${esc(itKey)}" data-name="${esc(it.name)}" title="تعديل">${ico('edit', 'sm')}</button>
                            <button type="button" class="tree-mini-btn danger" data-del-item="${esc(itKey)}" title="حذف">${ico('trash', 'sm')}</button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}

          ${addingBranchFor === act.id ? `
            <form class="inline-add-form" data-form="add-branch" data-act-id="${esc(act.id)}" style="margin:3px 0; padding:6px;">
              <div class="inline-add-row">
                <input class="input" name="branchName" type="text" placeholder="اسم الفصل/المرحلة..." required style="padding:5px 8px; font-size:var(--fs-meta);" />
                <button class="btn btn-primary btn-sm" type="submit">+</button>
                <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-branch">×</button>
              </div>
            </form>
          ` : `
            <button type="button" class="tree-add-ghost" data-open-branch="${esc(act.id)}">
              ${ico('plus', 'sm')}<span>إضافة فرع/فصل</span>
            </button>
          `}
        </div>
      ` : '';

      return `
        <div class="tree-activity">
          <div class="tree-row ${isSpotAct ? 'active-spot' : ''}">
            <button type="button" class="tree-mini-btn" data-toggle-act="${esc(act.id)}" aria-label="توسيع النشاط">${ico(isExp ? 'chevronDown' : 'chevronLeft', 'sm')}</button>
            <span class="act-color-bar" style="background:${esc(act.color || PRESET_COLORS[0])}"></span>
            <span class="tree-row-label" data-spot-type="activity" data-spot-id="${esc(act.id)}">${esc(act.name)}</span>
            <div class="tree-row-actions">
              <button type="button" class="tree-mini-btn" data-edit-act="${esc(act.id)}" title="إعدادات النشاط">${ico('settings', 'sm')}</button>
            </div>
          </div>
          ${branchesHtml}
        </div>
      `;
    }

    function render() {
      ensureMounted();
      const ico = icon();
      const state = store.getState();
      const session = store.getSession();
      const domains = state.domains || [];
      const activeActivities = (state.activities || []).filter((a) => !a.archived);
      const spot = session.spotlight || { type: 'none', id: null };

      renderRailTop();
      renderRailMain(activeActivities, spot);
      renderCtaFooter();

      const addDomainForm = showAddDomain ? `
        <form class="inline-add-form" data-form="add-domain">
          <div class="inline-add-row">
            <input class="input" name="domainName" type="text" placeholder="اسم المجال (مثال: دراسة، عمل، صحة)..." required />
          </div>
          <div class="inline-add-row">
            <button class="btn btn-primary btn-sm" type="submit" style="flex:1;">إضافة مجال</button>
            <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-domain">إلغاء</button>
          </div>
        </form>
      ` : '';

      const addActForm = showAddActivity ? `
        <form class="inline-add-form" data-form="add-activity">
          <input class="input" name="actName" type="text" placeholder="اسم النشاط (مثال: رياضيات، تصميم...)" required />
          ${domains.length > 0 ? `
            <select class="select" name="domainId" style="font-size:var(--fs-meta); padding:6px 8px;">
              <option value="">بدون مجال</option>
              ${domains.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}
            </select>
          ` : ''}
          <div class="inline-add-row">
            <select class="select" name="trackType" style="flex:1; font-size:var(--fs-meta); padding:6px 8px;">
              <option value="time">وقت (مربعات)</option>
              <option value="counter">عدّاد كمّي</option>
              <option value="binary">إنجاز يومي</option>
              <option value="project">مشروع</option>
            </select>
            <input class="input font-num" name="unitMin" type="number" min="5" max="120" value="15" title="دقائق المربع" style="width:62px; padding:6px;" />
            <input class="input font-num" name="capacity" type="number" min="1" max="16" value="4" title="السعة اليومية" style="width:56px; padding:6px;" />
          </div>
          <div class="inline-color-swatches" role="group" aria-label="اختر لون النشاط">
            ${PRESET_COLORS.map((hex) => `
              <button type="button" class="swatch-btn ${selectedActColor === hex ? 'selected' : ''}" data-pick-act-color="${hex}" style="background:${hex};" title="${hex}"></button>
            `).join('')}
            <input type="color" name="actColor" value="${selectedActColor}" title="لون مخصص" style="width:24px; height:24px; border:1px solid var(--border-subtle); border-radius:6px; padding:1px; background:var(--bg-surface); cursor:pointer;" />
          </div>
          <div class="inline-add-row">
            <button class="btn btn-primary btn-sm" type="submit" style="flex:1;">حفظ النشاط</button>
            <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-act">إلغاء</button>
          </div>
        </form>
      ` : '';

      const groupedHtml = [];
      domains.forEach((dom) => {
        const list = activeActivities.filter((a) => a.domainId === dom.id);
        const isEditingDom = editingNode && editingNode.kind === 'domain' && editingNode.id === dom.id;
        groupedHtml.push(`
          <div class="tree-domain-group">
            ${isEditingDom ? `
              <form class="inline-add-form" data-form="edit-domain" data-domain-id="${esc(dom.id)}" style="margin:2px 0; padding:6px;">
                <div class="inline-add-row">
                  <input class="input" name="name" type="text" value="${esc(dom.name)}" required style="padding:5px 8px; font-size:var(--fs-meta);" />
                  <button class="btn btn-primary btn-sm" type="submit">حفظ</button>
                  <button class="btn btn-ghost btn-sm" type="button" data-action="cancel-edit">×</button>
                </div>
              </form>
            ` : `
              <div class="tree-domain-head">
                <span>${esc(dom.name)}</span>
                <div class="tree-row-actions">
                  <button type="button" class="tree-mini-btn" data-edit-domain="${esc(dom.id)}" data-name="${esc(dom.name)}" title="تعديل المجال">${ico('edit', 'sm')}</button>
                  <button type="button" class="tree-mini-btn danger" data-del-domain="${esc(dom.id)}" title="حذف المجال">${ico('trash', 'sm')}</button>
                </div>
              </div>
            `}
            <div class="tree-list">
              ${list.map((act) => renderActivityNode(act, spot)).join('') || '<div class="muted" style="padding:2px 8px; font-size:0.7rem;">لا أنشطة بعد في هذا المجال</div>'}
            </div>
          </div>
        `);
      });

      const ungrouped = activeActivities.filter((a) => !a.domainId || !domains.some((d) => d.id === a.domainId));
      if (ungrouped.length > 0) {
        groupedHtml.push(`
          <div class="tree-domain-group">
            ${domains.length > 0 ? '<div class="tree-domain-head"><span>عام</span></div>' : ''}
            <div class="tree-list">${ungrouped.map((act) => renderActivityNode(act, spot)).join('')}</div>
          </div>
        `);
      }

      mainScroll.innerHTML = `
        <div class="tree-header">
          <span class="section-label">الأنشطة والفروع</span>
          <div class="tree-header-actions">
            <button type="button" class="icon-btn" data-action="toggle-add-domain" title="إضافة مجال" aria-label="إضافة مجال" style="width:28px; height:28px;">${ico('folder', 'sm')}</button>
          </div>
        </div>
        ${addDomainForm}
        ${addActForm}
        ${groupedHtml.join('') || '<div class="muted sidebar-note" style="padding:8px;">اضغط زر «نشاط جديد» بالأسفل للبدء.</div>'}
      `;

      bindEvents();
    }

    function bindEvents() {
      const addDomBtn = mainScroll.querySelector('[data-action="toggle-add-domain"]');
      if (addDomBtn) addDomBtn.addEventListener('click', () => { showAddDomain = !showAddDomain; showAddActivity = false; render(); });
      const cancelDom = mainScroll.querySelector('[data-action="cancel-domain"]');
      if (cancelDom) cancelDom.addEventListener('click', () => { showAddDomain = false; render(); });

      const domForm = mainScroll.querySelector('[data-form="add-domain"]');
      if (domForm) {
        domForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = domForm.domainName.value.trim();
          if (!name) return;
          store.addDomain({ name });
          showAddDomain = false;
        });
      }

      const cancelAct = mainScroll.querySelector('[data-action="cancel-act"]');
      if (cancelAct) cancelAct.addEventListener('click', () => { showAddActivity = false; render(); });

      mainScroll.querySelectorAll('[data-pick-act-color]').forEach((sw) => {
        sw.addEventListener('click', () => {
          selectedActColor = sw.dataset.pickActColor;
          const colorInput = mainScroll.querySelector('[data-form="add-activity"] input[name="actColor"]');
          if (colorInput) colorInput.value = selectedActColor;
          mainScroll.querySelectorAll('[data-pick-act-color]').forEach((x) => x.classList.toggle('selected', x === sw));
        });
      });

      const actForm = mainScroll.querySelector('[data-form="add-activity"]');
      if (actForm) {
        actForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = actForm.actName.value.trim();
          if (!name) return;
          const act = store.addActivity({
            name,
            domainId: actForm.domainId ? (actForm.domainId.value || null) : null,
            trackType: actForm.trackType.value,
            unitMin: Number(actForm.unitMin.value) || 15,
            dailyCapacity: Number(actForm.capacity.value) || 4,
            color: actForm.actColor.value || selectedActColor
          });
          showAddActivity = false;
          expandedActs.add(act.id);
          store.setSession({ activeActivityId: act.id, activeBranchId: null, activeItemId: null }, 'brush');
        });
      }

      // Edit Domain
      mainScroll.querySelectorAll('[data-edit-domain]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          editingNode = { kind: 'domain', id: b.dataset.editDomain, name: b.dataset.name };
          render();
        });
      });
      const edDomForm = mainScroll.querySelector('[data-form="edit-domain"]');
      if (edDomForm) {
        edDomForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = edDomForm.name.value.trim();
          const domId = edDomForm.dataset.domainId;
          if (!name) return;
          store.mutate((s) => {
            const d = (s.domains || []).find((x) => x.id === domId);
            if (d) d.name = name;
          }, 'domain:update');
          editingNode = null;
        });
      }
      mainScroll.querySelectorAll('[data-del-domain]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const domId = b.dataset.delDomain;
          if (!confirm('حذف هذا المجال؟ (ستبقى الأنشطة داخله محفوظة ضمن «عام»)')) return;
          store.mutate((s) => {
            s.domains = (s.domains || []).filter((d) => d.id !== domId);
            s.activities.forEach((a) => { if (a.domainId === domId) a.domainId = null; });
          }, 'domain:delete');
        });
      });

      // Toggle Expand
      mainScroll.querySelectorAll('[data-toggle-act]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = b.dataset.toggleAct;
          if (expandedActs.has(id)) expandedActs.delete(id); else expandedActs.add(id);
          render();
        });
      });
      mainScroll.querySelectorAll('[data-toggle-branch]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = b.dataset.toggleBranch;
          if (expandedBranches.has(id)) expandedBranches.delete(id); else expandedBranches.add(id);
          render();
        });
      });

      // Cancel inline forms
      mainScroll.querySelectorAll('[data-action="cancel-edit"]').forEach((b) => b.addEventListener('click', () => { editingNode = null; render(); }));
      mainScroll.querySelectorAll('[data-action="cancel-branch"]').forEach((b) => b.addEventListener('click', () => { addingBranchFor = null; render(); }));
      mainScroll.querySelectorAll('[data-action="cancel-item"]').forEach((b) => b.addEventListener('click', () => { addingItemFor = null; render(); }));

      // Branches CRUD
      mainScroll.querySelectorAll('[data-open-branch]').forEach((b) => {
        b.addEventListener('click', () => { addingBranchFor = b.dataset.openBranch; addingItemFor = null; render(); });
      });
      const brForm = mainScroll.querySelector('[data-form="add-branch"]');
      if (brForm) {
        brForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = brForm.branchName.value.trim();
          if (!name) return;
          const br = store.addBranch(brForm.dataset.actId, name);
          addingBranchFor = null;
          if (br) expandedBranches.add(br.id);
        });
      }
      mainScroll.querySelectorAll('[data-edit-branch]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId] = b.dataset.editBranch.split('|');
          editingNode = { kind: 'branch', actId, id: brId, name: b.dataset.name };
          render();
        });
      });
      const edBrForm = mainScroll.querySelector('[data-form="edit-branch"]');
      if (edBrForm) {
        edBrForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = edBrForm.name.value.trim();
          if (!name) return;
          const { actId, branchId } = edBrForm.dataset;
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            const br = a && (a.branches || []).find((x) => x.id === branchId);
            if (br) br.name = name;
          }, 'branch:update');
          editingNode = null;
        });
      }
      mainScroll.querySelectorAll('[data-toggle-done-branch]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId] = b.dataset.toggleDoneBranch.split('|');
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            const br = a && (a.branches || []).find((x) => x.id === brId);
            if (br) br.done = !br.done;
          }, 'branch:toggle');
        });
      });
      mainScroll.querySelectorAll('[data-del-branch]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId] = b.dataset.delBranch.split('|');
          if (!confirm('حذف هذا الفرع ودروسه؟ (تبقى المربعات الملوّنة محفوظة في السجل)')) return;
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            if (a) a.branches = (a.branches || []).filter((x) => x.id !== brId);
          }, 'branch:delete');
        });
      });

      // Items CRUD
      mainScroll.querySelectorAll('[data-open-item]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          addingItemFor = b.dataset.openItem;
          addingBranchFor = null;
          render();
        });
      });
      const itForm = mainScroll.querySelector('[data-form="add-item"]');
      if (itForm) {
        itForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = itForm.itemName.value.trim();
          if (!name) return;
          store.addItem(itForm.dataset.actId, itForm.dataset.branchId, name);
          expandedBranches.add(itForm.dataset.branchId);
          addingItemFor = null;
        });
      }
      mainScroll.querySelectorAll('[data-edit-item]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId, itId] = b.dataset.editItem.split('|');
          editingNode = { kind: 'item', actId, branchId: brId, id: itId, name: b.dataset.name };
          render();
        });
      });
      const edItForm = mainScroll.querySelector('[data-form="edit-item"]');
      if (edItForm) {
        edItForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = edItForm.name.value.trim();
          if (!name) return;
          const { actId, branchId, itemId } = edItForm.dataset;
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            const br = a && (a.branches || []).find((x) => x.id === branchId);
            const it = br && (br.items || []).find((x) => x.id === itemId);
            if (it) it.name = name;
          }, 'item:update');
          editingNode = null;
        });
      }
      mainScroll.querySelectorAll('[data-toggle-done-item]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId, itId] = b.dataset.toggleDoneItem.split('|');
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            const br = a && (a.branches || []).find((x) => x.id === brId);
            const it = br && (br.items || []).find((x) => x.id === itId);
            if (it) it.done = !it.done;
          }, 'item:toggle');
        });
      });
      mainScroll.querySelectorAll('[data-del-item]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const [actId, brId, itId] = b.dataset.delItem.split('|');
          store.mutate((s) => {
            const a = s.activities.find((x) => x.id === actId);
            const br = a && (a.branches || []).find((x) => x.id === brId);
            if (br) br.items = (br.items || []).filter((x) => x.id !== itId);
          }, 'item:delete');
        });
      });

      // Hierarchical Spotlight Click Handlers
      mainScroll.querySelectorAll('[data-spot-type]').forEach((el) => {
        el.addEventListener('click', () => {
          const type = el.dataset.spotType;
          const id = el.dataset.spotId;
          if (type === 'activity') {
            store.setSession({ activeActivityId: id, activeBranchId: null, activeItemId: null }, 'brush');
          } else if (type === 'branch') {
            store.setSession({ activeActivityId: el.dataset.actId, activeBranchId: id, activeItemId: null }, 'brush');
          } else if (type === 'item') {
            store.setSession({ activeActivityId: el.dataset.actId, activeBranchId: el.dataset.branchId, activeItemId: id }, 'brush');
          }
          store.toggleSpotlight(type, id);
        });
      });

      mainScroll.querySelectorAll('[data-edit-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (sidePeek) sidePeek.openActivity(btn.dataset.editAct);
        });
      });
    }

    return { render, renderToday: () => { if (todayPanel) todayPanel.render(); } };
  }

  global.WorkOSSidebar = { createSidebar };
})(typeof window !== 'undefined' ? window : globalThis);
