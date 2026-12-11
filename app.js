(function () {
  const config = window.APP_CONFIG || {};
  const DEFAULT_MACHINES = window.MACHINE_SOP_DATA || [];

  function getDemoEmployees() {
    try {
      const saved = localStorage.getItem('sop_demo_employees');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return (config.DEMO_EMPLOYEES || []).map((e) => ({ ...e, active: true }));
  }

  function saveDemoEmployees(list) {
    localStorage.setItem('sop_demo_employees', JSON.stringify(list));
  }

  function getDemoMachines() {
    try {
      const saved = localStorage.getItem('sop_demo_machines');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((m) => {
          const def = DEFAULT_MACHINES.find((d) => d.id === m.id);
          return def && !m.imageUrl ? { ...m, imageUrl: def.imageUrl || '' } : m;
        });
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_MACHINES));
  }

  function saveDemoMachines(list) {
    localStorage.setItem('sop_demo_machines', JSON.stringify(list));
  }

  let machines = getDemoMachines();

  const appRoot = document.getElementById('appRoot');
  const topbar = document.getElementById('topbar');
  const userPill = document.getElementById('userPill');
  const userPillName = document.getElementById('userPillName');
  const openAdminBtn = document.getElementById('openAdminBtn');
  const toastContainer = document.getElementById('toastContainer');

  const MACHINE_ACCENTS = ['#4f46e5', '#0d9488', '#d97706', '#e11d48', '#0284c7', '#7c3aed'];

  // Apply branding from config
  if (config.APP_TITLE) document.getElementById('brandTitle').textContent = config.APP_TITLE;
  if (config.APP_SUBTITLE) document.getElementById('brandSubtitle').textContent = config.APP_SUBTITLE;

  // State
  let searchQuery = '';
  let activeCategory = 'all';
  let adminTab = 'machines'; // 'machines' | 'topics' | 'employees'
  let editingMachineId = null;
  let editingTopicId = null;
  let editingTopicMachineId = null;
  let editingEmpId = null;
  let demoTimer = null;
  let cameraStream = null;
  let scanInterval = null;
  let dataLoadedFromSheet = false;

  function isAdminUser(emp) {
    if (!emp) return false;
    return (
      String(emp.role || '').toLowerCase() === 'admin' ||
      String(emp.id || '').toUpperCase() === 'ADMIN'
    );
  }

  // ================= AUTH / EMPLOYEE SESSION =================
  function getLoggedInEmployee() {
    try {
      const raw = sessionStorage.getItem('sop_employee');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setLoggedInEmployee(emp) {
    if (emp) {
      sessionStorage.setItem('sop_employee', JSON.stringify(emp));
    } else {
      sessionStorage.removeItem('sop_employee');
    }
  }

  async function verifyEmployeeId(empId, password) {
    const cleanId = empId.trim().toUpperCase();
    const cleanPass = String(password || '').trim();
    if (!cleanId) return { ok: false, message: 'กรุณากรอกรหัสพนักงาน' };
    if (!cleanPass) return { ok: false, message: 'กรุณากรอกรหัสผ่าน' };

    if (!config.APPS_SCRIPT_URL) {
      return {
        ok: false,
        message: 'ยังไม่ได้เชื่อมต่อ Google Sheets (กรุณาใส่ APPS_SCRIPT_URL ใน config.js)'
      };
    }

    try {
      const url = `${config.APPS_SCRIPT_URL}?action=login&empId=${encodeURIComponent(cleanId)}&password=${encodeURIComponent(cleanPass)}`;
      const res = await fetch(url);
      const json = await res.json();
      return json;
    } catch (err) {
      return { ok: false, message: 'ไม่สามารถเชื่อมต่อ Google Sheets ได้ กรุณาลองใหม่อีกครั้ง' };
    }
  }

  async function postToSheet(payload) {
    if (!config.APPS_SCRIPT_URL) return { ok: true, local: true };
    try {
      const res = await fetch(config.APPS_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return await res.json();
    } catch (err) {
      return { ok: false, message: 'บันทึกข้อมูลไปยัง Google Sheets ไม่สำเร็จ' };
    }
  }

  async function loadMachinesFromSheet() {
    if (!config.APPS_SCRIPT_URL || dataLoadedFromSheet) return;
    try {
      const res = await fetch(`${config.APPS_SCRIPT_URL}?action=data`);
      const json = await res.json();
      if (json && json.ok && Array.isArray(json.machines)) {
        if (json.machines.length > 0) {
          machines = json.machines;
          dataLoadedFromSheet = true;
          return;
        }

        // Google Sheet is empty -> auto-migrate any machines/videos saved in this browser
        machines = [];
        const rawLocal = localStorage.getItem('sop_demo_machines');
        if (rawLocal) {
          const parsedLocal = JSON.parse(rawLocal);
          if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
            machines = parsedLocal;
            dataLoadedFromSheet = true;
            for (const lm of parsedLocal) {
              await postToSheet({ action: 'addMachine', machine: lm });
              for (const lt of lm.topics || []) {
                await postToSheet({ action: 'addTopic', machineId: lm.id, topic: lt });
              }
            }
            localStorage.removeItem('sop_demo_machines');
            showToast('ย้ายข้อมูลเครื่องจักรและวิดีโอของคุณขึ้น Google Sheet เรียบร้อย!');
            return;
          }
        }
        dataLoadedFromSheet = true;
      }
    } catch (_) {
      // Network error
    }
  }

  // ================= HELPERS =================
  function showToast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2600);
  }

  function getRouteParams() {
    const params = new URLSearchParams(window.location.search);
    return {
      machineId: params.get('machine'),
      topicId: params.get('topic'),
      view: params.get('view')
    };
  }

  function navigateTo(machineId, topicId, replace = false, view = null) {
    stopDemoPlayer();
    const url = new URL(window.location.href);
    url.search = '';
    if (view) url.searchParams.set('view', view);
    if (machineId) url.searchParams.set('machine', machineId);
    if (topicId) url.searchParams.set('topic', topicId);

    if (replace) {
      window.history.replaceState({}, '', url);
    } else {
      window.history.pushState({}, '', url);
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function findMachine(idOrCode) {
    if (!idOrCode) return null;
    const key = idOrCode.trim().toLowerCase();
    return (
      machines.find((m) => m.id.toLowerCase() === key || m.code.toLowerCase() === key) || null
    );
  }

  function getMachineAccent(machine) {
    const idx = machines.findIndex((m) => m.id === machine.id);
    return MACHINE_ACCENTS[(idx >= 0 ? idx : 0) % MACHINE_ACCENTS.length];
  }

  function getCategoryMeta(cat) {
    const key = String(cat || 'alarm').trim();
    if (key === 'alarm') {
      return {
        key: 'alarm',
        label: 'แก้ไข Alarm',
        badgeClass: 'badge-alarm',
        thumbClass: 'is-alarm',
        thumbLabel: '⚠️ ALARM'
      };
    }
    if (key === 'part') {
      return {
        key: 'part',
        label: 'เปลี่ยนอะไหล่',
        badgeClass: 'badge-part',
        thumbClass: 'is-part',
        thumbLabel: '🔧 PART'
      };
    }
    return {
      key,
      label: key,
      badgeClass: 'badge-custom',
      thumbClass: 'is-custom',
      thumbLabel: '📌 SOP'
    };
  }

  function getAllCategories() {
    const set = new Set(['alarm', 'part']);
    try {
      const saved = JSON.parse(localStorage.getItem('sop_custom_categories') || '[]');
      if (Array.isArray(saved)) saved.forEach((c) => c && set.add(String(c).trim()));
    } catch (_) {}
    machines.forEach((m) =>
      (m.topics || []).forEach((t) => {
        if (t.category) set.add(String(t.category).trim());
      })
    );
    return Array.from(set);
  }

  function saveCustomCategory(cat) {
    if (!cat || cat === 'alarm' || cat === 'part') return;
    try {
      const saved = JSON.parse(localStorage.getItem('sop_custom_categories') || '[]');
      const list = Array.isArray(saved) ? saved : [];
      if (!list.includes(cat)) {
        list.push(cat);
        localStorage.setItem('sop_custom_categories', JSON.stringify(list));
      }
    } catch (_) {}
  }

  function buildMachineUrl(machineId) {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('machine', machineId);
    return url.toString();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(val) {
    const str = String(val ?? '').trim();
    if (!str) return '02:00';
    // Fix Google Sheets auto-converted time like "Sat Dec 30 1899 09:42:04 GMT+0642..."
    const match = str.match(/1899\s+(\d{2}:\d{2})/);
    if (match) return match[1];
    return str;
  }

  function stopDemoPlayer() {
    if (demoTimer) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
  }

  // ================= IMAGE & VIDEO URL PARSERS (Google Drive + YouTube + MP4) =================
  function parseImageSource(url) {
    if (!url || !String(url).trim()) return '';
    const raw = String(url).trim();
    if (raw.startsWith('drive:')) {
      const id = raw.slice(6).trim();
      return `https://drive.google.com/thumbnail?id=${id}&sz=w800`;
    }
    try {
      const u = new URL(raw);
      if (u.hostname.includes('drive.google.com')) {
        const match = u.pathname.match(/\/file\/d\/([^/]+)/);
        const fileId = match ? match[1] : u.searchParams.get('id');
        if (fileId) return `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`;
      }
    } catch (_) {}
    return raw;
  }

  function parseVideoSource(url) {
    if (!url || !String(url).trim()) return { type: 'demo' };
    const raw = String(url).trim();

    // Shorthand: drive:FILE_ID
    if (raw.startsWith('drive:')) {
      const id = raw.slice(6).trim();
      return { type: 'drive', embedUrl: `https://drive.google.com/file/d/${id}/preview` };
    }

    try {
      const u = new URL(raw);

      // Google Drive links:
      // 1) https://drive.google.com/file/d/FILE_ID/view?usp=sharing
      // 2) https://drive.google.com/open?id=FILE_ID
      // 3) https://drive.google.com/uc?id=FILE_ID
      if (u.hostname.includes('drive.google.com')) {
        const match = u.pathname.match(/\/file\/d\/([^/]+)/);
        const fileId = match ? match[1] : u.searchParams.get('id');
        if (fileId) {
          return {
            type: 'drive',
            embedUrl: `https://drive.google.com/file/d/${fileId}/preview`
          };
        }
      }

      // YouTube links
      if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${u.searchParams.get('v')}`
        };
      }
      if (u.hostname === 'youtu.be') {
        return {
          type: 'youtube',
          embedUrl: `https://www.youtube.com/embed/${u.pathname.slice(1)}`
        };
      }
    } catch (_) {
      // Relative .mp4 path
    }

    return { type: 'mp4', src: raw };
  }

  // ================= LOGIN GATE VIEW =================
  function renderLoginGate() {
    topbar.hidden = true;
    const { machineId } = getRouteParams();
    const targetMachine = findMachine(machineId);
    const isDemo = !config.APPS_SCRIPT_URL;

    appRoot.innerHTML = `
      <div class="login-shell">
        <div class="login-card">
          <div class="login-brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </span>
            <div class="brand-text">
              <strong>${escapeHtml(config.APP_TITLE || 'Machine SOP')}</strong>
              <small>${escapeHtml(config.APP_SUBTITLE || 'Smart Maintenance & Alarm Guide')}</small>
            </div>
          </div>

          ${
            targetMachine
              ? `
                <div class="login-target-banner">
                  <div class="login-target-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="3" y="3" width="7" height="7" />
                      <rect x="14" y="3" width="7" height="7" />
                      <rect x="3" y="14" width="7" height="7" />
                      <path d="M14 14h3v3h-3zM20 17v4M17 21h4" />
                    </svg>
                  </div>
                  <div>
                    <small>สแกน QR สำเร็จ — กำลังจะเปิดเครื่อง</small>
                    <strong>${escapeHtml(targetMachine.code)} : ${escapeHtml(targetMachine.name)}</strong>
                  </div>
                </div>
              `
              : ''
          }

          <h1 class="login-title">เข้าสู่ระบบพนักงาน</h1>
          <p class="login-subtitle">กรอกรหัสพนักงานและรหัสผ่านที่ลงทะเบียนไว้ใน Google Sheets</p>

          <form id="loginForm">
            <div class="input-group">
              <label for="empIdInput" class="input-label">รหัสพนักงาน (Employee ID)</label>
              <input
                type="text"
                id="empIdInput"
                class="emp-input"
                placeholder="เช่น EMP001"
                autocomplete="username"
                autofocus
                required
              />
            </div>

            <div class="input-group">
              <label for="empPassInput" class="input-label">รหัสผ่าน (Password)</label>
              <input
                type="password"
                id="empPassInput"
                class="emp-input"
                style="text-transform:none; letter-spacing:0.06em;"
                placeholder="กรอกรหัสผ่าน"
                autocomplete="current-password"
                required
              />
            </div>

            <p class="login-error" id="loginError" hidden></p>

            <button type="submit" class="btn btn-primary login-submit-btn" id="loginSubmitBtn">
              เข้าสู่ระบบ
            </button>
          </form>
        </div>
      </div>
    `;

    const empInput = document.getElementById('empIdInput');
    const passInput = document.getElementById('empPassInput');
    const loginError = document.getElementById('loginError');
    const submitBtn = document.getElementById('loginSubmitBtn');

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.hidden = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'กำลังตรวจสอบ...';

      const result = await verifyEmployeeId(empInput.value, passInput.value);
      if (result.ok && result.employee) {
        setLoggedInEmployee(result.employee);
        showToast(`ยินดีต้อนรับ ${result.employee.name} (${result.employee.id})`);
        render();
      } else {
        loginError.textContent = result.message || 'รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง';
        loginError.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'เข้าสู่ระบบ';
        passInput.value = '';
        empInput.focus();
      }
    });
  }

  // ================= HOME VIEW (MACHINE LIST) =================
  function renderHome() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = machines.filter((m) => {
      if (!q) return true;
      const inMachine =
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q);
      const inTopics = m.topics.some(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.alarmCode && t.alarmCode.toLowerCase().includes(q))
      );
      return inMachine || inTopics;
    });

    const totalAlarms = machines.reduce(
      (sum, m) => sum + m.topics.filter((t) => t.category === 'alarm').length,
      0
    );
    const totalParts = machines.reduce(
      (sum, m) => sum + m.topics.filter((t) => t.category === 'part').length,
      0
    );

    appRoot.innerHTML = `
      <div class="animate-in">
        <section class="page-header">
          <div class="hero-banner">
            <div>
              <span class="hero-badge">● Smart Factory SOP</span>
              <h1 class="page-title">เลือกเครื่องจักร</h1>
              <p class="page-subtitle">ดูวิดีโอแก้ไข Alarm และเปลี่ยนอะไหล่ — สแกน QR หน้าเครื่องเพื่อเปิดตรงจุดทันที</p>
            </div>
            <div class="hero-stats">
              <div class="hero-stat-box">
                <strong>${machines.length}</strong>
                <span>เครื่องจักร</span>
              </div>
              <div class="hero-stat-box">
                <strong>${totalAlarms}</strong>
                <span>Alarm</span>
              </div>
              <div class="hero-stat-box">
                <strong>${totalParts}</strong>
                <span>อะไหล่</span>
              </div>
            </div>
          </div>

          <div class="search-wrap">
            <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              id="homeSearchInput"
              class="search-input"
              placeholder="ค้นหาชื่อเครื่อง, รหัสเครื่อง (CNC-01), หรือรหัส Alarm (AL-104)..."
              value="${escapeHtml(searchQuery)}"
            />
          </div>
        </section>

        ${
          filtered.length === 0
            ? `<div class="empty-state">ไม่พบเครื่องจักรหรือหัวข้อที่ตรงกับ "${escapeHtml(searchQuery)}"</div>`
            : `<div class="machine-grid">
                ${filtered
                  .map((m) => {
                    const alarmCount = m.topics.filter((t) => t.category === 'alarm').length;
                    const partCount = m.topics.filter((t) => t.category === 'part').length;
                    const otherCount = m.topics.filter((t) => t.category !== 'alarm' && t.category !== 'part').length;
                    const accent = getMachineAccent(m);
                    const imgSrc = parseImageSource(m.imageUrl);
                    return `
                      <article class="machine-card" style="--card-accent: ${accent}">
                        <div class="machine-thumb-wrap js-open-machine" data-machine="${escapeHtml(m.id)}">
                          ${
                            imgSrc
                              ? `<img class="machine-thumb-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(m.name)}" loading="lazy" />`
                              : `<div class="machine-thumb-fallback">
                                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                                    <rect x="2" y="4" width="20" height="14" rx="2" />
                                    <path d="M6 20h12M9 12h6M12 9v6" />
                                  </svg>
                                  <span>${escapeHtml(m.code)}</span>
                                </div>`
                          }
                          <div class="machine-thumb-overlay">
                            <span class="code-pill">${escapeHtml(m.code)}</span>
                            <button type="button" class="btn btn-ghost btn-sm js-open-qr" data-machine="${escapeHtml(m.id)}">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="3" y="3" width="7" height="7" />
                                <rect x="14" y="3" width="7" height="7" />
                                <rect x="3" y="14" width="7" height="7" />
                                <path d="M14 14h3v3h-3zM20 17v4M17 21h4" />
                              </svg>
                              QR Code
                            </button>
                          </div>
                        </div>
                        <div class="machine-card-inner">
                          <div class="machine-card-body js-open-machine" data-machine="${escapeHtml(m.id)}">
                            <h2 class="machine-name">${escapeHtml(m.name)}</h2>
                            <p class="machine-desc">${escapeHtml(m.location)}</p>
                          </div>
                          <div class="machine-meta">
                            <div class="meta-counts">
                              <span class="pill-mini pill-alarm">${alarmCount} Alarm</span>
                              <span class="pill-mini pill-part">${partCount} อะไหล่</span>
                              ${otherCount > 0 ? `<span class="pill-mini pill-custom">+${otherCount} อื่นๆ</span>` : ''}
                            </div>
                            <button type="button" class="btn btn-ghost btn-sm js-open-machine" data-machine="${escapeHtml(m.id)}">
                              ดูหัวข้อ →
                            </button>
                          </div>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;

    const input = document.getElementById('homeSearchInput');
    if (input) {
      input.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderHome();
        const nextInput = document.getElementById('homeSearchInput');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }

    appRoot.querySelectorAll('.js-open-machine').forEach((el) => {
      el.addEventListener('click', () => {
        activeCategory = 'all';
        navigateTo(el.dataset.machine, null);
      });
    });

    appRoot.querySelectorAll('.js-open-qr').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openSingleQrModal(el.dataset.machine);
      });
    });
  }

  // ================= MACHINE DETAIL VIEW =================
  function renderMachine(machine) {
    const accent = getMachineAccent(machine);
    const topics = machine.topics.filter((t) => {
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        (t.alarmCode && t.alarmCode.toLowerCase().includes(q))
      );
    });

    appRoot.innerHTML = `
      <div class="animate-in">
        <div class="back-bar">
          <button type="button" class="back-btn" id="backToHomeBtn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m15 18-6-6 6-6" />
            </svg>
            กลับหน้าเครื่องจักรทั้งหมด
          </button>

          <button type="button" class="btn btn-ghost btn-sm" id="machineQrBtn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
              <path d="M14 14h3v3h-3zM20 17v4M17 21h4" />
            </svg>
            QR Code เครื่องนี้
          </button>
        </div>

        <section class="machine-banner" style="--card-accent: ${accent}">
          <div class="machine-banner-info">
            <span class="code-pill" style="--card-accent: ${accent}">${escapeHtml(machine.code)}</span>
            <h1>${escapeHtml(machine.name)}</h1>
            <p>${escapeHtml(machine.location)} • ${escapeHtml(machine.description)}</p>
          </div>
        </section>

        <div class="filter-row">
          <div class="tabs" role="tablist" style="flex-wrap:wrap;">
            <button type="button" class="tab-btn ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">
              ทั้งหมด (${machine.topics.length})
            </button>
            ${Array.from(new Set(machine.topics.map((t) => t.category)))
              .map((catKey) => {
                const meta = getCategoryMeta(catKey);
                const count = machine.topics.filter((t) => t.category === catKey).length;
                return `
                  <button type="button" class="tab-btn ${activeCategory === catKey ? 'active' : ''}" data-cat="${escapeHtml(catKey)}">
                    ${escapeHtml(meta.label)} (${count})
                  </button>
                `;
              })
              .join('')}
          </div>

          <div class="search-wrap" style="max-width: 300px;">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              id="topicSearchInput"
              class="search-input"
              placeholder="ค้นหาหัวข้อ / รหัส Alarm..."
              value="${escapeHtml(searchQuery)}"
            />
          </div>
        </div>

        ${
          topics.length === 0
            ? `<div class="empty-state">ไม่พบหัวข้อในหมวดนี้</div>`
            : `<div class="topic-list">
                ${topics
                  .map((t) => {
                    const vInfo = parseVideoSource(t.videoUrl);
                    const tImg = parseImageSource(t.imageUrl);
                    const cMeta = getCategoryMeta(t.category);
                    return `
                      <article class="topic-card js-open-topic" data-topic="${escapeHtml(t.id)}">
                        <div class="topic-card-left">
                          <div class="topic-thumb">
                            ${
                              tImg
                                ? `<img src="${escapeHtml(tImg)}" alt="${escapeHtml(t.title)}" loading="lazy" />`
                                : `<div class="topic-thumb-fallback ${cMeta.thumbClass}">
                                    <span>${escapeHtml(cMeta.thumbLabel)}</span>
                                  </div>`
                            }
                          </div>
                          <div class="topic-card-main">
                            <div class="topic-badges">
                              <span class="badge ${cMeta.badgeClass}">
                                ${escapeHtml(cMeta.label)}
                              </span>
                              ${t.alarmCode ? `<span class="badge badge-code">${escapeHtml(t.alarmCode)}</span>` : ''}
                              ${vInfo.type === 'drive' ? `<span class="badge badge-drive">Google Drive</span>` : ''}
                            </div>
                            <h2 class="topic-title">${escapeHtml(t.title)}</h2>
                            <p class="topic-summary">${escapeHtml(t.summary)}</p>
                          </div>
                        </div>
                        <div class="topic-card-side">
                          <span>${escapeHtml(formatDuration(t.duration))} • ${t.steps.length} ขั้นตอน</span>
                          <span class="play-circle-mini" aria-hidden="true">▶</span>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;

    document.getElementById('backToHomeBtn').addEventListener('click', () => {
      searchQuery = '';
      navigateTo(null, null);
    });

    document.getElementById('machineQrBtn').addEventListener('click', () => {
      openSingleQrModal(machine.id);
    });

    appRoot.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        renderMachine(machine);
      });
    });

    const topicSearch = document.getElementById('topicSearchInput');
    if (topicSearch) {
      topicSearch.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderMachine(machine);
        const next = document.getElementById('topicSearchInput');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    appRoot.querySelectorAll('.js-open-topic').forEach((el) => {
      el.addEventListener('click', () => {
        searchQuery = '';
        navigateTo(machine.id, el.dataset.topic);
      });
    });
  }

  // ================= TOPIC DETAIL VIEW (VIDEO + STEPS) =================
  function renderTopic(machine, topic) {
    const accent = getMachineAccent(machine);
    const vInfo = parseVideoSource(topic.videoUrl);
    let videoHtml = '';

    if (vInfo.type === 'drive') {
      videoHtml = `<iframe src="${escapeHtml(vInfo.embedUrl)}" title="${escapeHtml(topic.title)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    } else if (vInfo.type === 'youtube') {
      videoHtml = `<iframe src="${escapeHtml(vInfo.embedUrl)}" title="${escapeHtml(topic.title)}" allowfullscreen></iframe>`;
    } else if (vInfo.type === 'mp4') {
      videoHtml = `<video controls playsinline preload="metadata" src="${escapeHtml(vInfo.src)}"></video>`;
    } else {
      videoHtml = `
        <div class="demo-video-player" id="demoPlayer">
          <div class="demo-video-top">
            <span>${escapeHtml(machine.code)} • วิดีโอสาธิตขั้นตอน (Demo)</span>
            <span id="demoStepCounter">ขั้นตอน 1 / ${topic.steps.length}</span>
          </div>
          <div class="demo-video-center">
            <span class="demo-step-pill" id="demoStepPill">Step 1</span>
            <h3 id="demoStepTitle">${escapeHtml(topic.steps[0]?.title || '')}</h3>
            <p id="demoStepDetail">${escapeHtml(topic.steps[0]?.detail || '')}</p>
          </div>
          <div class="demo-video-controls">
            <button type="button" class="demo-play-btn" id="demoPlayBtn" aria-label="เล่นหรือหยุดวิดีโอสาธิต">
              ▶
            </button>
            <div class="demo-progress">
              <div class="demo-progress-bar" id="demoProgressBar"></div>
            </div>
            <span style="font-size:12px; color:#cbd5e1;">${escapeHtml(topic.duration)}</span>
          </div>
        </div>
      `;
    }

    const storageKey = `sop-checks:${machine.id}:${topic.id}`;
    const savedChecks = JSON.parse(localStorage.getItem(storageKey) || '[]');

    appRoot.innerHTML = `
      <div class="animate-in">
        <div class="back-bar">
          <button type="button" class="back-btn" id="backToMachineBtn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m15 18-6-6 6-6" />
            </svg>
            กลับไปที่ ${escapeHtml(machine.code)}
          </button>

          <button type="button" class="btn btn-ghost btn-sm" id="backHomeShortBtn">
            หน้าเครื่องจักรทั้งหมด
          </button>
        </div>

        <div class="guide-layout">
          <section class="guide-header-card">
            <div class="topic-badges">
              <span class="code-pill" style="--card-accent: ${accent}">${escapeHtml(machine.code)}</span>
              <span class="badge ${getCategoryMeta(topic.category).badgeClass}">
                ${escapeHtml(getCategoryMeta(topic.category).label)}
              </span>
              ${topic.alarmCode ? `<span class="badge badge-code">${escapeHtml(topic.alarmCode)}</span>` : ''}
              ${vInfo.type === 'drive' ? `<span class="badge badge-drive">Google Drive Video</span>` : ''}
            </div>
            <h1>${escapeHtml(topic.title)}</h1>
            <p>${escapeHtml(topic.summary)}</p>
            <div class="guide-meta-strip">
              <span>ความยาววิดีโอ: <strong>${escapeHtml(formatDuration(topic.duration))}</strong></span>
              <span>เวลาดำเนินการ: <strong>${escapeHtml(topic.estimatedTime)}</strong></span>
              <span>จำนวนขั้นตอน: <strong>${topic.steps.length} ขั้นตอน</strong></span>
            </div>
          </section>

          <section class="video-card" id="videoCard">
            <div class="video-frame">${videoHtml}</div>
            <div class="video-toolbar">
              <span class="video-caption" style="margin:0;">
                ${
                  vInfo.type === 'demo'
                    ? '* โหมดวิดีโอสาธิต (ใส่ลิงก์ Google Drive ใน Admin Panel เพื่อเล่นวิดีโอจริง)'
                    : 'กดปุ่มด้านขวาเพื่อขยายดูเต็มจอบนหน้าเว็บได้ทันที'
                }
              </span>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn-primary btn-sm video-fullscreen-open" id="videoFullscreenBtn">
                  ⛶ ขยายเต็มจอ
                </button>
                <button type="button" class="btn btn-ghost btn-sm video-fullscreen-close" id="videoFullscreenCloseBtn">
                  ✕ ปิดเต็มจอ
                </button>
              </div>
            </div>
          </section>

          <section class="guide-two-col">
            <div class="info-card">
              <h2 class="section-heading">🔧 เครื่องมือและอะไหล่ที่ต้องใช้</h2>
              <ul class="bullet-list">
                ${topic.tools.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>

            <div class="info-card safety-card">
              <h2 class="section-heading">⚠️ ข้อควรระวังด้านความปลอดภัย</h2>
              <ul class="bullet-list">
                ${topic.safety.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>
          </section>

          <section class="steps-card">
            <div class="steps-header">
              <h2 class="section-heading" style="margin:0;">✅ ขั้นตอนการปฏิบัติงาน</h2>
              <span class="steps-progress-text" id="stepsProgressText"></span>
            </div>
            <div class="checklist-bar-track">
              <div class="checklist-bar-fill" id="checklistBarFill"></div>
            </div>
            <div class="step-list" id="stepList">
              ${topic.steps
                .map((s, idx) => {
                  const checked = Boolean(savedChecks[idx]);
                  return `
                    <label class="step-item ${checked ? 'done' : ''}">
                      <input type="checkbox" class="step-check" data-idx="${idx}" ${checked ? 'checked' : ''} />
                      <div>
                        <div class="step-num">ขั้นตอนที่ ${idx + 1}</div>
                        <h3 class="step-title">${escapeHtml(s.title)}</h3>
                        <p class="step-detail">${escapeHtml(s.detail)}</p>
                      </div>
                    </label>
                  `;
                })
                .join('')}
            </div>
          </section>
        </div>
      </div>
    `;

    document.getElementById('backToMachineBtn').addEventListener('click', () => {
      navigateTo(machine.id, null);
    });

    document.getElementById('backHomeShortBtn').addEventListener('click', () => {
      navigateTo(null, null);
    });

    const videoCard = document.getElementById('videoCard');
    const fsOpenBtn = document.getElementById('videoFullscreenBtn');
    const fsCloseBtn = document.getElementById('videoFullscreenCloseBtn');
    if (videoCard && fsOpenBtn && fsCloseBtn) {
      fsOpenBtn.addEventListener('click', () => {
        videoCard.classList.add('is-fullscreen');
        document.body.style.overflow = 'hidden';
      });
      fsCloseBtn.addEventListener('click', () => {
        videoCard.classList.remove('is-fullscreen');
        document.body.style.overflow = '';
      });
    }

    function updateChecklistProgress(notifyComplete = false) {
      const boxes = Array.from(appRoot.querySelectorAll('.step-check'));
      const doneCount = boxes.filter((b) => b.checked).length;
      const pct = boxes.length > 0 ? Math.round((doneCount / boxes.length) * 100) : 0;
      const label = document.getElementById('stepsProgressText');
      const bar = document.getElementById('checklistBarFill');
      if (label) label.textContent = `ทำแล้ว ${doneCount} / ${boxes.length} (${pct}%)`;
      if (bar) bar.style.width = `${pct}%`;
      if (notifyComplete && boxes.length > 0 && doneCount === boxes.length) {
        showToast('ดำเนินการครบทุกขั้นตอนเรียบร้อย!');
      }
    }
    updateChecklistProgress(false);

    appRoot.querySelectorAll('.step-check').forEach((box) => {
      box.addEventListener('change', () => {
        const item = box.closest('.step-item');
        if (item) item.classList.toggle('done', box.checked);
        const state = Array.from(appRoot.querySelectorAll('.step-check')).map((b) => b.checked);
        localStorage.setItem(storageKey, JSON.stringify(state));
        updateChecklistProgress(box.checked);
      });
    });

    // Interactive Demo Video Player
    if (vInfo.type === 'demo' && topic.steps.length > 0) {
      let currentIdx = 0;
      let playing = false;
      const playBtn = document.getElementById('demoPlayBtn');
      const pill = document.getElementById('demoStepPill');
      const titleEl = document.getElementById('demoStepTitle');
      const detailEl = document.getElementById('demoStepDetail');
      const counterEl = document.getElementById('demoStepCounter');
      const barEl = document.getElementById('demoProgressBar');

      function showDemoStep(idx) {
        const step = topic.steps[idx];
        pill.textContent = `Step ${idx + 1}`;
        titleEl.textContent = step.title;
        detailEl.textContent = step.detail;
        counterEl.textContent = `ขั้นตอน ${idx + 1} / ${topic.steps.length}`;
        barEl.style.width = `${((idx + 1) / topic.steps.length) * 100}%`;
      }

      showDemoStep(0);

      playBtn.addEventListener('click', () => {
        if (playing) {
          playing = false;
          playBtn.textContent = '▶';
          stopDemoPlayer();
        } else {
          playing = true;
          playBtn.textContent = '❚❚';
          demoTimer = setInterval(() => {
            currentIdx = (currentIdx + 1) % topic.steps.length;
            showDemoStep(currentIdx);
          }, 3000);
        }
      });
    }
  }

  // ================= QR MODALS =================
  const qrModal = document.getElementById('qrModal');
  function openSingleQrModal(machineId) {
    const machine = findMachine(machineId);
    if (!machine) return;
    const directUrl = buildMachineUrl(machine.id);

    document.getElementById('qrMachineCode').textContent = machine.code;
    document.getElementById('qrMachineName').textContent = machine.name;
    document.getElementById('qrMachineLoc').textContent = machine.location;
    document.getElementById('qrDirectUrl').value = directUrl;

    const wrap = document.getElementById('qrCanvasWrap');
    wrap.innerHTML = '';
    const canvas = document.createElement('canvas');
    window.SimpleQR.renderToCanvas(directUrl, canvas, 220);
    wrap.appendChild(canvas);

    qrModal.dataset.machineCode = machine.code;
    qrModal.hidden = false;
  }

  document.getElementById('closeQrModalBtn').addEventListener('click', () => {
    qrModal.hidden = true;
  });

  document.getElementById('copyQrUrlBtn').addEventListener('click', async () => {
    const input = document.getElementById('qrDirectUrl');
    try {
      await navigator.clipboard.writeText(input.value);
      showToast('คัดลอกลิงก์ QR Code แล้ว');
    } catch (_) {
      input.select();
    }
  });

  document.getElementById('downloadQrBtn').addEventListener('click', () => {
    const canvas = document.querySelector('#qrCanvasWrap canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `QR-${qrModal.dataset.machineCode || 'machine'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  });

  document.getElementById('printQrBtn').addEventListener('click', () => {
    window.print();
  });

  const allQrModal = document.getElementById('allQrModal');
  document.getElementById('openAllQrBtn').addEventListener('click', () => {
    const grid = document.getElementById('allQrGrid');
    grid.innerHTML = '';
    machines.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'qr-print-sheet';
      card.innerHTML = `
        <div class="qr-badge">${escapeHtml(m.code)}</div>
        <h4 class="qr-machine-name">${escapeHtml(m.name)}</h4>
        <p class="qr-machine-loc">${escapeHtml(m.location)}</p>
        <div class="qr-canvas-wrap"></div>
        <p class="qr-hint">สแกนเพื่อเปิดคู่มือเครื่อง</p>
      `;
      const canvas = document.createElement('canvas');
      window.SimpleQR.renderToCanvas(buildMachineUrl(m.id), canvas, 150);
      card.querySelector('.qr-canvas-wrap').appendChild(canvas);
      grid.appendChild(card);
    });
    allQrModal.hidden = false;
  });

  document.getElementById('closeAllQrModalBtn').addEventListener('click', () => {
    allQrModal.hidden = true;
  });

  document.getElementById('printAllQrBtn').addEventListener('click', () => {
    window.print();
  });

  // ================= SCANNER MODAL =================
  const scannerModal = document.getElementById('scannerModal');
  const scannerVideo = document.getElementById('scannerVideo');
  const scannerPlaceholder = document.getElementById('scannerPlaceholder');
  const scannerStatus = document.getElementById('scannerStatus');

  function stopCamera() {
    if (scanInterval) {
      clearInterval(scanInterval);
      scanInterval = null;
    }
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      cameraStream = null;
    }
    scannerVideo.hidden = true;
    scannerPlaceholder.hidden = false;
    scannerStatus.textContent = '';
  }

  document.getElementById('openScannerBtn').addEventListener('click', () => {
    scannerModal.hidden = false;
  });

  document.getElementById('closeScannerModalBtn').addEventListener('click', () => {
    stopCamera();
    scannerModal.hidden = true;
  });

  document.getElementById('startCameraBtn').addEventListener('click', async () => {
    if (!('BarcodeDetector' in window)) {
      scannerStatus.textContent =
        'เบราว์เซอร์นี้ไม่รองรับ BarcodeDetector — แนะนำใช้กล้องมือถือสแกน QR ได้เลย หรือกรอกรหัสเครื่องด้านล่าง';
      return;
    }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      scannerVideo.srcObject = cameraStream;
      await scannerVideo.play();
      scannerVideo.hidden = false;
      scannerPlaceholder.hidden = true;
      scannerStatus.textContent = 'กำลังส่องหา QR Code...';

      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      scanInterval = setInterval(async () => {
        try {
          const codes = await detector.detect(scannerVideo);
          if (codes.length > 0) {
            const raw = codes[0].rawValue;
            let targetId = raw;
            try {
              const parsed = new URL(raw);
              if (parsed.searchParams.get('machine')) {
                targetId = parsed.searchParams.get('machine');
              }
            } catch (_) {}

            const matched = findMachine(targetId);
            if (matched) {
              stopCamera();
              scannerModal.hidden = true;
              navigateTo(matched.id, null);
            } else {
              scannerStatus.textContent = `พบ QR: ${raw} (ไม่พบเครื่องในระบบ)`;
            }
          }
        } catch (_) {}
      }, 350);
    } catch (_) {
      scannerStatus.textContent = 'ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้องหรือกรอกรหัสเครื่องด้านล่าง';
    }
  });

  document.getElementById('quickJumpForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('quickJumpInput').value;
    const matched = findMachine(val);
    if (matched) {
      stopCamera();
      scannerModal.hidden = true;
      document.getElementById('quickJumpInput').value = '';
      navigateTo(matched.id, null);
    } else {
      scannerStatus.textContent = `ไม่พบรหัสเครื่อง "${val}" (ลอง: CNC-01, PK-02, RB-03)`;
    }
  });

  [qrModal, allQrModal, scannerModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        if (modal === scannerModal) stopCamera();
        modal.hidden = true;
      }
    });
  });

  document.getElementById('brandHomeLink').addEventListener('click', (e) => {
    e.preventDefault();
    searchQuery = '';
    activeCategory = 'all';
    navigateTo(null, null);
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    setLoggedInEmployee(null);
    showToast('ออกจากระบบแล้ว');
    render();
  });

  if (openAdminBtn) {
    openAdminBtn.addEventListener('click', () => {
      navigateTo(null, null, false, 'admin');
    });
  }

  // ================= ADMIN PANEL VIEW =================
  async function fetchAdminEmployees() {
    if (config.APPS_SCRIPT_URL) {
      try {
        const res = await fetch(`${config.APPS_SCRIPT_URL}?action=employees`);
        const json = await res.json();
        if (json && json.ok && Array.isArray(json.employees)) return json.employees;
      } catch (_) {}
    }
    return getDemoEmployees();
  }

  async function renderAdminPanel() {
    const emp = getLoggedInEmployee();
    if (!isAdminUser(emp)) {
      showToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Admin เท่านั้น');
      navigateTo(null, null, true);
      return;
    }

    const employees = adminTab === 'employees' ? await fetchAdminEmployees() : [];

    appRoot.innerHTML = `
      <div class="animate-in">
        <div class="back-bar">
          <button type="button" class="back-btn" id="adminBackHomeBtn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m15 18-6-6 6-6" />
            </svg>
            กลับหน้าเครื่องจักรทั้งหมด
          </button>
        </div>

        <section class="admin-header-card">
          <div>
            <h1>⚙️ Admin Panel — จัดการข้อมูลหน้าเว็บ</h1>
            <p>${
              config.APPS_SCRIPT_URL
                ? 'เชื่อมต่อ Google Sheets แล้ว (บันทึกตรงลงฐานข้อมูล)'
                : 'โหมด Demo (บันทึกลงเบราว์เซอร์อัตโนมัติ — เชื่อม Google Sheets ได้ใน config.js)'
            }</p>
          </div>
          <div class="tabs" style="background: rgba(255,255,255,0.12);">
            <button type="button" class="tab-btn ${adminTab === 'machines' ? 'active' : ''}" data-admintab="machines" style="${adminTab !== 'machines' ? 'color:#e2e8f0;' : ''}">
              เครื่องจักร (${machines.length})
            </button>
            <button type="button" class="tab-btn ${adminTab === 'topics' ? 'active' : ''}" data-admintab="topics" style="${adminTab !== 'topics' ? 'color:#e2e8f0;' : ''}">
              หัวข้อ &amp; วิดีโอ
            </button>
            <button type="button" class="tab-btn ${adminTab === 'employees' ? 'active' : ''}" data-admintab="employees" style="${adminTab !== 'employees' ? 'color:#e2e8f0;' : ''}">
              พนักงาน
            </button>
          </div>
        </section>

        <div class="admin-grid" id="adminTabContent"></div>
      </div>
    `;

    document.getElementById('adminBackHomeBtn').addEventListener('click', () => {
      navigateTo(null, null);
    });

    appRoot.querySelectorAll('[data-admintab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminTab = btn.dataset.admintab;
        editingMachineId = null;
        editingTopicId = null;
        editingTopicMachineId = null;
        editingEmpId = null;
        renderAdminPanel();
      });
    });

    const contentEl = document.getElementById('adminTabContent');

    // Check if there is old local data from before Google Sheets was connected
    let localUnsyncedMachines = [];
    if (config.APPS_SCRIPT_URL) {
      try {
        const rawLocal = localStorage.getItem('sop_demo_machines');
        if (rawLocal) {
          const parsedLocal = JSON.parse(rawLocal);
          const sheetIds = new Set(machines.map((m) => m.id));
          localUnsyncedMachines = parsedLocal.filter(
            (lm) => !sheetIds.has(lm.id) && !['mc-01', 'mc-02', 'mc-03'].includes(lm.id)
          );
        }
      } catch (_) {}
    }

    if (localUnsyncedMachines.length > 0) {
      const syncBanner = document.createElement('div');
      syncBanner.className = 'admin-card';
      syncBanner.style.background = '#fffbeb';
      syncBanner.style.borderColor = '#fde68a';
      syncBanner.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <div>
            <strong style="color:#92400e;">พบข้อมูลที่เคยเพิ่มไว้ในเครื่องนี้ (${localUnsyncedMachines.length} เครื่อง)</strong>
            <div style="font-size:13px; color:#92400e;">เช่น ${escapeHtml(localUnsyncedMachines.map((m) => m.code).join(', '))} — กดปุ่มนี้เพื่อย้ายขึ้น Google Sheet ให้มือถือและคอมเห็นตรงกัน</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="syncLocalToSheetBtn">นำเข้าขึ้น Google Sheet</button>
        </div>
      `;
      contentEl.parentNode.insertBefore(syncBanner, contentEl);

      document.getElementById('syncLocalToSheetBtn').addEventListener('click', async (e) => {
        const btn = e.target;
        btn.disabled = true;
        btn.textContent = 'กำลังนำเข้า...';
        for (const lm of localUnsyncedMachines) {
          await postToSheet({ action: 'addMachine', machine: lm });
          for (const lt of lm.topics || []) {
            await postToSheet({ action: 'addTopic', machineId: lm.id, topic: lt });
          }
          machines.push(lm);
        }
        localStorage.removeItem('sop_demo_machines');
        showToast('นำเข้าข้อมูลขึ้น Google Sheet เรียบร้อย!');
        renderAdminPanel();
      });
    }

    if (adminTab === 'machines') {
      const editM = editingMachineId ? findMachine(editingMachineId) : null;
      contentEl.innerHTML = `
        <div class="admin-card">
          <h2>${editM ? `✏️ แก้ไขเครื่องจักร: ${escapeHtml(editM.code)}` : '➕ เพิ่มเครื่องจักรใหม่'}</h2>
          <form id="addMachineForm" class="form-grid">
            <div class="form-field">
              <label>รหัสเครื่อง (Code) *</label>
              <input type="text" id="mCode" class="form-control" placeholder="เช่น CNC-04" value="${escapeHtml(editM?.code || '')}" required />
            </div>
            <div class="form-field">
              <label>ชื่อเครื่องจักร *</label>
              <input type="text" id="mName" class="form-control" placeholder="เช่น เครื่องกลึง CNC Lathe" value="${escapeHtml(editM?.name || '')}" required />
            </div>
            <div class="form-field">
              <label>โซน / Line</label>
              <input type="text" id="mLoc" class="form-control" placeholder="เช่น Line D — โซนประกอบ" value="${escapeHtml(editM?.location || '')}" />
            </div>
            <div class="form-field">
              <label>คำอธิบายสั้นๆ</label>
              <input type="text" id="mDesc" class="form-control" placeholder="รายละเอียดเครื่องจักร" value="${escapeHtml(editM?.description || '')}" />
            </div>
            <div class="form-field full">
              <label>ลิงก์รูปภาพเครื่องจักร (Google Drive หรือ URL รูปภาพ)</label>
              <input type="text" id="mImageUrl" class="form-control" placeholder="https://drive.google.com/file/d/XXXXX/view?usp=sharing" value="${escapeHtml(editM?.imageUrl || '')}" />
              <span class="form-hint">* รองรับลิงก์แชร์ Google Drive (ตั้งค่า Anyone with the link -> Viewer) หรือลิงก์รูป .jpg/.png</span>
            </div>
            <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
              ${editM ? `<button type="button" class="btn btn-ghost" id="cancelEditMachineBtn">ยกเลิกแก้ไข</button>` : ''}
              <button type="submit" class="btn btn-primary">${editM ? 'บันทึกการแก้ไข' : 'บันทึกเครื่องจักร'}</button>
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h2>📋 รายการเครื่องจักรทั้งหมด (${machines.length})</h2>
          <div class="admin-list">
            ${machines
              .map(
                (m) => `
                <div class="admin-row">
                  <div class="admin-row-info">
                    <span class="admin-row-title">${escapeHtml(m.code)} — ${escapeHtml(m.name)}</span>
                    <span class="admin-row-sub">${escapeHtml(m.location)} • ${m.topics.length} หัวข้อ</span>
                  </div>
                  <div class="admin-row-actions">
                    <button type="button" class="btn btn-ghost btn-sm js-admin-qr" data-id="${escapeHtml(m.id)}">QR Code</button>
                    <button type="button" class="btn btn-ghost btn-sm js-edit-machine" data-id="${escapeHtml(m.id)}">แก้ไข</button>
                    <button type="button" class="btn btn-danger-ghost js-del-machine" data-id="${escapeHtml(m.id)}">ลบ</button>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `;

      if (editM) {
        document.getElementById('cancelEditMachineBtn').addEventListener('click', () => {
          editingMachineId = null;
          renderAdminPanel();
        });
      }

      document.getElementById('addMachineForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = document.getElementById('mCode').value.trim().toUpperCase();
        const name = document.getElementById('mName').value.trim();
        const location = document.getElementById('mLoc').value.trim();
        const description = document.getElementById('mDesc').value.trim();
        const imageUrl = document.getElementById('mImageUrl').value.trim();

        if (editM) {
          const updated = { ...editM, code, name, location, description, imageUrl };
          const res = await postToSheet({ action: 'updateMachine', machine: updated });
          if (!res.ok) {
            showToast(res.message || 'แก้ไขไม่สำเร็จ');
            return;
          }
          const idx = machines.findIndex((m) => m.id === editM.id);
          if (idx >= 0) machines[idx] = updated;
          saveDemoMachines(machines);
          editingMachineId = null;
          showToast(`อัปเดตเครื่อง ${code} เรียบร้อย`);
          renderAdminPanel();
          return;
        }

        const id = code.toLowerCase().replace(/[^a-z0-9-]/g, '') + '-' + Date.now().toString().slice(-4);
        const newMachine = { id, code, name, location, description, imageUrl, topics: [] };
        const res = await postToSheet({ action: 'addMachine', machine: newMachine });
        if (!res.ok) {
          showToast(res.message || 'เกิดข้อผิดพลาด');
          return;
        }
        machines.push(newMachine);
        saveDemoMachines(machines);
        showToast(`เพิ่มเครื่อง ${code} เรียบร้อย`);
        renderAdminPanel();
      });

      contentEl.querySelectorAll('.js-admin-qr').forEach((btn) => {
        btn.addEventListener('click', () => openSingleQrModal(btn.dataset.id));
      });

      contentEl.querySelectorAll('.js-edit-machine').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingMachineId = btn.dataset.id;
          renderAdminPanel();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });

      contentEl.querySelectorAll('.js-del-machine').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetId = btn.dataset.id;
          const res = await postToSheet({ action: 'deleteMachine', machineId: targetId });
          if (!res.ok) {
            showToast(res.message || 'ลบไม่สำเร็จ');
            return;
          }
          machines = machines.filter((m) => m.id !== targetId);
          saveDemoMachines(machines);
          showToast('ลบเครื่องจักรแล้ว');
          renderAdminPanel();
        });
      });
    } else if (adminTab === 'topics') {
      const allTopics = machines.flatMap((m) =>
        m.topics.map((t) => ({ ...t, machineId: m.id, machineCode: m.code }))
      );
      const allCats = getAllCategories();
      const editTopic =
        editingTopicId && editingTopicMachineId
          ? findMachine(editingTopicMachineId)?.topics.find((t) => t.id === editingTopicId) || null
          : null;

      const editToolsText = editTopic ? (editTopic.tools || []).join('\n') : '';
      const editSafetyText = editTopic ? (editTopic.safety || []).join('\n') : '';
      const editStepsText = editTopic
        ? (editTopic.steps || []).map((s) => `${s.title}|${s.detail}`).join('\n')
        : '';

      contentEl.innerHTML = `
        <div class="admin-card">
          <h2>${editTopic ? `✏️ แก้ไขหัวข้อ: ${escapeHtml(editTopic.title)}` : '🎬 เพิ่มหัวข้อแก้ไข Alarm / เปลี่ยนอะไหล่ &amp; วิดีโอ'}</h2>
          <form id="addTopicForm" class="form-grid">
            <div class="form-field">
              <label>เลือกเครื่องจักร *</label>
              <select id="tMachineId" class="form-control" required>
                ${machines
                  .map(
                    (m) =>
                      `<option value="${escapeHtml(m.id)}" ${
                        editTopic && editingTopicMachineId === m.id ? 'selected' : ''
                      }>${escapeHtml(m.code)} — ${escapeHtml(m.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="form-field">
              <label>หมวดหมู่ *</label>
              <select id="tCategory" class="form-control">
                ${allCats
                  .map(
                    (c) =>
                      `<option value="${escapeHtml(c)}" ${
                        editTopic && editTopic.category === c ? 'selected' : ''
                      }>${escapeHtml(getCategoryMeta(c).label)}</option>`
                  )
                  .join('')}
                <option value="__new__">+ เพิ่มหมวดหมู่ใหม่...</option>
              </select>
              <input
                type="text"
                id="tCustomCategory"
                class="form-control"
                placeholder="พิมพ์ชื่อหมวดหมู่ใหม่ เช่น ตรวจเช็คประจำวัน"
                style="margin-top:6px;"
                hidden
              />
            </div>
            <div class="form-field">
              <label>รหัส Alarm (ถ้ามี)</label>
              <input type="text" id="tAlarmCode" class="form-control" placeholder="เช่น AL-205" value="${escapeHtml(editTopic?.alarmCode || '')}" />
            </div>
            <div class="form-field">
              <label>ความยาววิดีโอ / เวลาทำ</label>
              <input type="text" id="tDuration" class="form-control" value="${escapeHtml(editTopic?.duration || '03:00')}" placeholder="เช่น 03:00" />
            </div>
            <div class="form-field full">
              <label>ชื่อหัวข้อ *</label>
              <input type="text" id="tTitle" class="form-control" placeholder="เช่น แก้ไข Alarm AL-205: Servo Error หรือ เปลี่ยนสายพานแกน Y" value="${escapeHtml(editTopic?.title || '')}" required />
            </div>
            <div class="form-field full">
              <label>คำอธิบายสั้นๆ</label>
              <input type="text" id="tSummary" class="form-control" placeholder="สรุปอาการหรือสิ่งที่ต้องทำ" value="${escapeHtml(editTopic?.summary || '')}" />
            </div>
            <div class="form-field full">
              <label>ลิงก์วิดีโอ Google Drive / YouTube / MP4</label>
              <input type="text" id="tVideoUrl" class="form-control" placeholder="https://drive.google.com/file/d/XXXXX/view?usp=sharing" value="${escapeHtml(editTopic?.videoUrl || '')}" />
              <span class="form-hint">* แนะนำให้แชร์ไฟล์ใน Google Drive เป็น "Anyone with the link -> Viewer" แล้วนำลิงก์มาวางตรงนี้ได้เลย</span>
            </div>
            <div class="form-field full">
              <label>ลิงก์รูปภาพปกหัวข้อ (Google Drive หรือ URL รูปภาพ)</label>
              <input type="text" id="tImageUrl" class="form-control" placeholder="https://drive.google.com/file/d/YYYYY/view?usp=sharing" value="${escapeHtml(editTopic?.imageUrl || '')}" />
            </div>
            <div class="form-field">
              <label>เครื่องมือ/อะไหล่ (บรรทัดละ 1 อย่าง)</label>
              <textarea id="tTools" class="form-control" placeholder="ประแจเบอร์ 10&#10;ไขควงแฉก">${escapeHtml(editToolsText)}</textarea>
            </div>
            <div class="form-field">
              <label>ข้อควรระวัง (บรรทัดละ 1 ข้อ)</label>
              <textarea id="tSafety" class="form-control" placeholder="กด Emergency Stop ก่อนเริ่มงาน&#10;ตัดไฟหลักก่อนถอดสาย">${escapeHtml(editSafetyText)}</textarea>
            </div>
            <div class="form-field full">
              <label>ขั้นตอนการทำ (บรรทัดละ 1 ขั้นตอน รูปแบบ: หัวข้อ | รายละเอียด)</label>
              <textarea id="tSteps" class="form-control" placeholder="ปิดสวิตช์หลัก|หมุน Main Breaker ไปที่ OFF&#10;ถอดอะไหล่เดิม|ใช้ประแจคลายน็อต 4 ตัว">${escapeHtml(editStepsText)}</textarea>
            </div>
            <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
              ${editTopic ? `<button type="button" class="btn btn-ghost" id="cancelEditTopicBtn">ยกเลิกแก้ไข</button>` : ''}
              <button type="submit" class="btn btn-primary">${editTopic ? 'บันทึกการแก้ไข' : 'บันทึกหัวข้อและวิดีโอ'}</button>
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h2>📚 หัวข้อทั้งหมดในระบบ (${allTopics.length})</h2>
          <div class="admin-list">
            ${allTopics
              .map(
                (t) => `
                <div class="admin-row">
                  <div class="admin-row-info">
                    <span class="admin-row-title">[${escapeHtml(t.machineCode)}] ${escapeHtml(t.title)}</span>
                    <span class="admin-row-sub">
                      ${escapeHtml(getCategoryMeta(t.category).label)}
                      ${t.videoUrl ? '• มีลิงก์วิดีโอแล้ว' : '• โหมด Demo'}
                    </span>
                  </div>
                  <div class="admin-row-actions">
                    <button type="button" class="btn btn-ghost btn-sm js-view-topic" data-m="${escapeHtml(t.machineId)}" data-t="${escapeHtml(t.id)}">เปิดดู</button>
                    <button type="button" class="btn btn-ghost btn-sm js-edit-topic" data-m="${escapeHtml(t.machineId)}" data-t="${escapeHtml(t.id)}">แก้ไข</button>
                    <button type="button" class="btn btn-danger-ghost js-del-topic" data-m="${escapeHtml(t.machineId)}" data-t="${escapeHtml(t.id)}">ลบ</button>
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `;

      if (editTopic) {
        document.getElementById('cancelEditTopicBtn').addEventListener('click', () => {
          editingTopicId = null;
          editingTopicMachineId = null;
          renderAdminPanel();
        });
      }

      const catSelect = document.getElementById('tCategory');
      const customCatInput = document.getElementById('tCustomCategory');
      catSelect.addEventListener('change', () => {
        const isNew = catSelect.value === '__new__';
        customCatInput.hidden = !isNew;
        customCatInput.required = isNew;
        if (isNew) customCatInput.focus();
      });

      document.getElementById('addTopicForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const machineId = document.getElementById('tMachineId').value;
        let category = catSelect.value;
        if (category === '__new__') {
          category = customCatInput.value.trim();
          if (!category) {
            showToast('กรุณากรอกชื่อหมวดหมู่ใหม่');
            return;
          }
          saveCustomCategory(category);
        }
        const alarmCode = document.getElementById('tAlarmCode').value.trim() || null;
        const duration = document.getElementById('tDuration').value.trim() || '03:00';
        const title = document.getElementById('tTitle').value.trim();
        const summary = document.getElementById('tSummary').value.trim();
        const videoUrl = document.getElementById('tVideoUrl').value.trim();
        const imageUrl = document.getElementById('tImageUrl').value.trim();

        const splitLines = (txt) =>
          txt
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

        const tools = splitLines(document.getElementById('tTools').value);
        const safety = splitLines(document.getElementById('tSafety').value);
        const steps = splitLines(document.getElementById('tSteps').value).map((line) => {
          const [stTitle, ...rest] = line.split('|');
          return { title: (stTitle || '').trim(), detail: rest.join('|').trim() };
        });

        const topicPayload = {
          id: editTopic ? editTopic.id : 'tp-' + Date.now().toString(36),
          category,
          alarmCode,
          title,
          summary,
          duration,
          estimatedTime: editTopic?.estimatedTime || '10-15 นาที',
          videoUrl,
          imageUrl,
          tools: tools.length ? tools : ['เครื่องมือพื้นฐาน'],
          safety: safety.length ? safety : ['ปฏิบัติตามกฎความปลอดภัยหน้างาน'],
          steps: steps.length ? steps : [{ title: 'ดำเนินการตามวิดีโอสาธิต', detail: summary || title }]
        };

        if (editTopic) {
          const res = await postToSheet({ action: 'updateTopic', machineId, topic: topicPayload });
          if (!res.ok) {
            showToast(res.message || 'แก้ไขหัวข้อไม่สำเร็จ');
            return;
          }
          const oldMachine = findMachine(editingTopicMachineId);
          if (oldMachine) {
            oldMachine.topics = oldMachine.topics.filter((t) => t.id !== editTopic.id);
          }
          const newMachine = findMachine(machineId);
          if (newMachine) newMachine.topics.push(topicPayload);
          saveDemoMachines(machines);
          editingTopicId = null;
          editingTopicMachineId = null;
          showToast('อัปเดตหัวข้อเรียบร้อย');
          renderAdminPanel();
          return;
        }

        const res = await postToSheet({ action: 'addTopic', machineId, topic: topicPayload });
        if (!res.ok) {
          showToast(res.message || 'เพิ่มหัวข้อไม่สำเร็จ');
          return;
        }
        const targetMachine = findMachine(machineId);
        if (targetMachine) targetMachine.topics.push(topicPayload);
        saveDemoMachines(machines);
        showToast('บันทึกหัวข้อและวิดีโอเรียบร้อย');
        renderAdminPanel();
      });

      contentEl.querySelectorAll('.js-view-topic').forEach((btn) => {
        btn.addEventListener('click', () => navigateTo(btn.dataset.m, btn.dataset.t));
      });

      contentEl.querySelectorAll('.js-edit-topic').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingTopicMachineId = btn.dataset.m;
          editingTopicId = btn.dataset.t;
          renderAdminPanel();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });

      contentEl.querySelectorAll('.js-del-topic').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const mId = btn.dataset.m;
          const tId = btn.dataset.t;
          const res = await postToSheet({ action: 'deleteTopic', topicId: tId });
          if (!res.ok) {
            showToast(res.message || 'ลบไม่สำเร็จ');
            return;
          }
          const m = findMachine(mId);
          if (m) m.topics = m.topics.filter((t) => t.id !== tId);
          saveDemoMachines(machines);
          showToast('ลบหัวข้อแล้ว');
          renderAdminPanel();
        });
      });
    } else if (adminTab === 'employees') {
      const editEmp = editingEmpId
        ? employees.find((x) => x.id.toUpperCase() === editingEmpId.toUpperCase()) || null
        : null;

      contentEl.innerHTML = `
        <div class="admin-card">
          <h2>${editEmp ? `✏️ แก้ไขข้อมูลพนักงาน: ${escapeHtml(editEmp.id)}` : '👤 เพิ่มพนักงานเข้าใช้งานระบบ'}</h2>
          <form id="addEmpForm" class="form-grid">
            <div class="form-field">
              <label>รหัสพนักงาน *</label>
              <input type="text" id="eId" class="form-control" placeholder="เช่น EMP003" value="${escapeHtml(editEmp?.id || '')}" ${editEmp ? 'readonly' : ''} required />
            </div>
            <div class="form-field">
              <label>ชื่อ - นามสกุล *</label>
              <input type="text" id="eName" class="form-control" placeholder="เช่น กิตติพงษ์ ช่างซ่อม" value="${escapeHtml(editEmp?.name || '')}" required />
            </div>
            <div class="form-field">
              <label>สิทธิ์ / ตำแหน่ง</label>
              <select id="eRole" class="form-control">
                <option value="Technician" ${editEmp?.role === 'Technician' ? 'selected' : ''}>Technician (พนักงานทั่วไป)</option>
                <option value="Maintenance Engineer" ${editEmp?.role === 'Maintenance Engineer' ? 'selected' : ''}>Maintenance Engineer</option>
                <option value="Admin" ${editEmp?.role === 'Admin' ? 'selected' : ''}>Admin (จัดการระบบได้)</option>
              </select>
            </div>
            <div class="form-field">
              <label>${editEmp ? 'เปลี่ยนรหัสผ่าน (เว้นว่างถ้าใช้เดิม)' : 'รหัสผ่าน (Password) *'}</label>
              <input type="text" id="ePass" class="form-control" placeholder="${editEmp ? 'เว้นว่างถ้าไม่เปลี่ยน' : 'เช่น 1234'}" ${editEmp ? '' : 'required'} />
            </div>
            <div class="form-field full" style="flex-direction:row; justify-content:flex-end; gap:8px;">
              ${editEmp ? `<button type="button" class="btn btn-ghost" id="cancelEditEmpBtn">ยกเลิกแก้ไข</button>` : ''}
              <button type="submit" class="btn btn-primary">${editEmp ? 'บันทึกการแก้ไข' : 'เพิ่มพนักงาน'}</button>
            </div>
          </form>
        </div>

        <div class="admin-card">
          <h2>👥 รายชื่อพนักงานในระบบ (${employees.length})</h2>
          <div class="admin-list">
            ${employees
              .map(
                (e) => `
                <div class="admin-row">
                  <div class="admin-row-info">
                    <span class="admin-row-title">${escapeHtml(e.id)} — ${escapeHtml(e.name)}</span>
                    <span class="admin-row-sub">
                      ${escapeHtml(e.role)} •
                      <strong style="color:${e.active !== false ? '#047857' : '#be123c'}">
                        ${e.active !== false ? 'เปิดใช้งาน' : 'ระงับสิทธิ์'}
                      </strong>
                    </span>
                  </div>
                  <div class="admin-row-actions">
                    <button type="button" class="btn btn-ghost btn-sm js-edit-emp" data-id="${escapeHtml(e.id)}">แก้ไข</button>
                    <button type="button" class="btn btn-ghost btn-sm js-toggle-emp" data-id="${escapeHtml(e.id)}">
                      ${e.active !== false ? 'ระงับสิทธิ์' : 'เปิดใช้งาน'}
                    </button>
                    ${
                      e.id !== 'ADMIN'
                        ? `<button type="button" class="btn btn-danger-ghost js-del-emp" data-id="${escapeHtml(e.id)}">ลบ</button>`
                        : ''
                    }
                  </div>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `;

      if (editEmp) {
        document.getElementById('cancelEditEmpBtn').addEventListener('click', () => {
          editingEmpId = null;
          renderAdminPanel();
        });
      }

      document.getElementById('addEmpForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('eId').value.trim().toUpperCase();
        const name = document.getElementById('eName').value.trim();
        const role = document.getElementById('eRole').value;
        const password = document.getElementById('ePass').value.trim();

        if (editEmp) {
          const updatedEmp = { ...editEmp, name, role, ...(password ? { password } : {}) };
          const res = await postToSheet({ action: 'updateEmployee', employee: updatedEmp });
          if (!res.ok) {
            showToast(res.message || 'แก้ไขพนักงานไม่สำเร็จ');
            return;
          }
          const list = getDemoEmployees();
          const idx = list.findIndex((x) => x.id.toUpperCase() === id);
          if (idx >= 0) list[idx] = updatedEmp;
          saveDemoEmployees(list);
          editingEmpId = null;
          showToast(`อัปเดตพนักงาน ${id} เรียบร้อย`);
          renderAdminPanel();
          return;
        }

        const newEmp = { id, name, role, password: password || '1234', active: true };
        const res = await postToSheet({ action: 'addEmployee', employee: newEmp });
        if (!res.ok) {
          showToast(res.message || 'เพิ่มพนักงานไม่สำเร็จ');
          return;
        }
        const list = getDemoEmployees();
        if (!list.some((x) => x.id.toUpperCase() === id)) {
          list.push(newEmp);
          saveDemoEmployees(list);
        }
        showToast(`เพิ่มพนักงาน ${id} เรียบร้อย`);
        renderAdminPanel();
      });

      contentEl.querySelectorAll('.js-edit-emp').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingEmpId = btn.dataset.id;
          renderAdminPanel();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });

      contentEl.querySelectorAll('.js-toggle-emp').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetId = btn.dataset.id;
          const res = await postToSheet({ action: 'toggleEmployee', empId: targetId });
          if (!res.ok) {
            showToast(res.message || 'อัปเดตไม่สำเร็จ');
            return;
          }
          const list = getDemoEmployees();
          const item = list.find((x) => x.id.toUpperCase() === targetId.toUpperCase());
          if (item) item.active = item.active === false ? true : false;
          saveDemoEmployees(list);
          showToast('อัปเดตสถานะพนักงานแล้ว');
          renderAdminPanel();
        });
      });

      contentEl.querySelectorAll('.js-del-emp').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetId = btn.dataset.id;
          const res = await postToSheet({ action: 'deleteEmployee', empId: targetId });
          if (!res.ok) {
            showToast(res.message || 'ลบไม่สำเร็จ');
            return;
          }
          const list = getDemoEmployees().filter(
            (x) => x.id.toUpperCase() !== targetId.toUpperCase()
          );
          saveDemoEmployees(list);
          showToast('ลบพนักงานแล้ว');
          renderAdminPanel();
        });
      });
    }
  }

  // ================= MAIN ROUTER =================
  async function render() {
    await loadMachinesFromSheet();

    const emp = getLoggedInEmployee();
    if (!emp) {
      renderLoginGate();
      return;
    }

    topbar.hidden = false;
    userPill.hidden = false;
    userPillName.textContent = `${emp.name} (${emp.id})`;
    if (openAdminBtn) openAdminBtn.hidden = !isAdminUser(emp);

    const { machineId, topicId, view } = getRouteParams();

    if (view === 'admin') {
      renderAdminPanel();
      return;
    }

    const machine = findMachine(machineId);

    if (!machine) {
      renderHome();
      return;
    }

    if (topicId) {
      const topic = machine.topics.find((t) => t.id === topicId);
      if (topic) {
        renderTopic(machine, topic);
        return;
      }
    }

    renderMachine(machine);
  }

  window.addEventListener('popstate', () => {
    stopDemoPlayer();
    render();
  });

  render();
})();
