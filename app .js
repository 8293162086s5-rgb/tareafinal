/**
 * ClassRoom Pro — app.js
 * Lógica completa: Auth, Dashboard, Sesiones, Estudiantes, Actividades, Calificaciones, PDF
 * Persistencia: localStorage únicamente
 */

const App = (() => {

  // =========================================================
  // CONSTANTES DE CLAVES EN LOCALSTORAGE
  // =========================================================
  const KEY_USERS    = 'crp_users';      // Array de usuarios registrados
  const KEY_SESSIONS = 'crp_sessions';   // Array de todas las sesiones
  const KEY_CURRENT  = 'crp_current';    // Email del usuario con sesión activa

  // =========================================================
  // ESTADO EN MEMORIA (runtime)
  // =========================================================
  let currentUser    = null;   // Objeto del usuario logueado
  let currentSession = null;   // Objeto de la sesión abierta
  let sessionToDelete = null;  // ID de sesión pendiente de eliminar

  // =========================================================
  // UTILIDADES DE LOCALSTORAGE
  // =========================================================

  /** Lee y parsea un valor JSON del localStorage. Si no existe retorna el fallback. */
  function lsGet(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  /** Serializa y guarda un valor en localStorage. */
  function lsSet(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // =========================================================
  // UTILIDADES DE UI
  // =========================================================

  /** Muestra una pantalla y oculta las demás. */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  /** Muestra un mensaje de error dentro de un elemento. */
  function showError(id, msg) {
    const el = document.getElementById(id);
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  /** Oculta un mensaje de error. */
  function hideMsg(id) {
    document.getElementById(id).classList.add('hidden');
  }

  /** Muestra un toast de notificación temporal (2.5s). */
  function toast(msg, type = 'success') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = `toast ${type}`;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 2500);
  }

  /** Abre un modal quitando la clase 'hidden'. */
  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  /** Cierra un modal. */
  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // =========================================================
  // AUTENTICACIÓN
  // =========================================================

  /** Muestra la vista de registro. */
  function showRegister() {
    document.getElementById('view-login').classList.remove('active');
    document.getElementById('view-register').classList.add('active');
    hideMsg('reg-error'); hideMsg('reg-success');
  }

  /** Muestra la vista de login. */
  function showLogin() {
    document.getElementById('view-register').classList.remove('active');
    document.getElementById('view-login').classList.add('active');
    hideMsg('login-error');
  }

  /** Registra un nuevo usuario. Valida duplicados y longitud de contraseña. */
  function register() {
    const name  = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const pass  = document.getElementById('reg-pass').value;

    hideMsg('reg-error'); hideMsg('reg-success');

    if (!name)              return showError('reg-error', 'El nombre no puede estar vacío.');
    if (!email || !email.includes('@')) return showError('reg-error', 'Ingresa un correo válido.');
    if (pass.length < 6)   return showError('reg-error', 'La contraseña debe tener al menos 6 caracteres.');

    const users = lsGet(KEY_USERS, []);
    if (users.find(u => u.email === email)) return showError('reg-error', 'Este correo ya está registrado.');

    users.push({ name, email, pass });
    lsSet(KEY_USERS, users);

    document.getElementById('reg-name').value = '';
    document.getElementById('reg-email').value = '';
    document.getElementById('reg-pass').value = '';

    const ok = document.getElementById('reg-success');
    ok.textContent = '¡Cuenta creada! Ahora inicia sesión.';
    ok.classList.remove('hidden');

    setTimeout(() => { showLogin(); hideMsg('reg-success'); }, 1600);
  }

  /** Inicia sesión. Verifica credenciales y persiste la sesión. */
  function login() {
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass  = document.getElementById('login-pass').value;

    hideMsg('login-error');

    if (!email || !pass) return showError('login-error', 'Completa todos los campos.');

    const users = lsGet(KEY_USERS, []);
    const user  = users.find(u => u.email === email && u.pass === pass);

    if (!user) return showError('login-error', 'Correo o contraseña incorrectos.');

    lsSet(KEY_CURRENT, email);
    currentUser = user;
    initDashboard();
  }

  /** Cierra sesión: limpia estado y muestra pantalla de auth. */
  function logout() {
    lsSet(KEY_CURRENT, null);
    currentUser = null;
    currentSession = null;
    document.getElementById('login-email').value = '';
    document.getElementById('login-pass').value = '';
    showScreen('screen-auth');
    showLogin();
  }

  /** Comprueba si hay sesión guardada al cargar la app. */
  function checkSession() {
    const email = lsGet(KEY_CURRENT);
    if (!email) return showScreen('screen-auth');

    const users = lsGet(KEY_USERS, []);
    const user  = users.find(u => u.email === email);
    if (!user) return showScreen('screen-auth');

    currentUser = user;
    initDashboard();
  }

  // =========================================================
  // DASHBOARD
  // =========================================================

  /** Inicializa la pantalla principal del maestro. */
  function initDashboard() {
    document.getElementById('dash-name').textContent  = currentUser.name;
    document.getElementById('dash-email').textContent = currentUser.email;
    document.getElementById('dash-avatar').textContent  = currentUser.name.charAt(0).toUpperCase();
    const mobAvatar = document.getElementById('mob-dash-avatar');
    if (mobAvatar) mobAvatar.textContent = currentUser.name.charAt(0).toUpperCase();
    renderSessions();
    showScreen('screen-dashboard');
  }

  /** Obtiene todas las sesiones del usuario logueado. */
  function getUserSessions() {
    const all = lsGet(KEY_SESSIONS, []);
    return all.filter(s => s.owner === currentUser.email);
  }

  /** Renderiza las tarjetas de sesiones en el grid. */
  function renderSessions() {
    const sessions = getUserSessions();
    const grid     = document.getElementById('sessions-grid');
    const countEl  = document.getElementById('session-count');

    countEl.textContent = `${sessions.length} sesión${sessions.length !== 1 ? 'es' : ''}`;

    if (sessions.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <p>No tienes sesiones aún.<br>Crea tu primera sesión desde el panel izquierdo.</p>
        </div>`;
      return;
    }

    grid.innerHTML = sessions.map(s => `
      <div class="session-card" id="card-${s.id}">
        <div class="session-card-name">${escHtml(s.name)}</div>
        <div class="session-card-desc">${escHtml(s.desc || 'Sin descripción')}</div>
        <div class="session-card-meta">
          Estudiantes: ${(s.students||[]).length} &nbsp;·&nbsp; Actividades: ${(s.activities||[]).length}
        </div>
        <div class="session-card-actions">
          <button class="btn-enter" onclick="App.enterSession('${s.id}')">Entrar →</button>
          <button class="btn-delete-card" onclick="App.openDeleteSession('${s.id}')">🗑</button>
        </div>
      </div>`).join('');
  }

  // =========================================================
  // CREAR SESIÓN
  // =========================================================

  function openCreateSession() {
    document.getElementById('new-session-name').value = '';
    document.getElementById('new-session-desc').value = '';
    hideMsg('create-session-error');
    openModal('modal-create-session');
  }

  function createSession() {
    const name = document.getElementById('new-session-name').value.trim();
    const desc = document.getElementById('new-session-desc').value.trim();

    hideMsg('create-session-error');
    if (!name) return showError('create-session-error', 'El nombre de la sesión no puede estar vacío.');

    const newSession = {
      id:         `s_${Date.now()}`,
      owner:      currentUser.email,
      name,
      desc,
      students:   [],   // [{id, name}]
      activities: [],   // [{id, name, type, period}]
      grades:     {}    // { activityId: { studentId: nota } }
    };

    const all = lsGet(KEY_SESSIONS, []);
    all.push(newSession);
    lsSet(KEY_SESSIONS, all);

    closeModal('modal-create-session');
    renderSessions();
    toast(`Sesión "${name}" creada.`);
  }

  // =========================================================
  // ELIMINAR SESIÓN (con modal de confirmación + contraseña)
  // =========================================================

  function openDeleteSession(sessionId) {
    sessionToDelete = sessionId;
    document.getElementById('delete-confirm-pass').value = '';
    hideMsg('delete-error');
    openModal('modal-delete-session');
  }

  function confirmDeleteSession() {
    const pass = document.getElementById('delete-confirm-pass').value;
    hideMsg('delete-error');

    if (!pass) return showError('delete-error', 'Ingresa tu contraseña para confirmar.');
    if (pass !== currentUser.pass) return showError('delete-error', 'Contraseña incorrecta.');

    const all     = lsGet(KEY_SESSIONS, []);
    const updated = all.filter(s => s.id !== sessionToDelete);
    lsSet(KEY_SESSIONS, updated);

    closeModal('modal-delete-session');
    sessionToDelete = null;
    renderSessions();
    toast('Sesión eliminada.', 'error');
  }

  // =========================================================
  // ENTRAR A UNA SESIÓN
  // =========================================================

  function enterSession(sessionId) {
    const all = lsGet(KEY_SESSIONS, []);
    currentSession = all.find(s => s.id === sessionId) || null;
    if (!currentSession) return toast('Sesión no encontrada.', 'error');

    document.getElementById('session-title-panel').textContent = currentSession.name;
    const mobTitle = document.getElementById('mob-session-title');
    if (mobTitle) mobTitle.textContent = currentSession.name;

    // Reset tabs
    document.querySelectorAll('.nav-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
    document.querySelectorAll('.tab-panel').forEach((p, i) => p.classList.toggle('active', i === 0));

    renderStudents();
    renderActivities();
    renderGrades();
    showScreen('screen-session');
  }

  function goToDashboard() {
    currentSession = null;
    initDashboard();
  }

  /** Persiste los cambios de currentSession en localStorage. */
  function saveSession() {
    const all     = lsGet(KEY_SESSIONS, []);
    const idx     = all.findIndex(s => s.id === currentSession.id);
    if (idx !== -1) all[idx] = currentSession;
    lsSet(KEY_SESSIONS, all);
  }

  // =========================================================
  // TABS
  // =========================================================

  function showTab(tabName, btn) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${tabName}`).classList.add('active');
  }

  // =========================================================
  // ESTUDIANTES
  // =========================================================

  function openAddStudent() {
    document.getElementById('new-student-name').value = '';
    hideMsg('add-student-error');
    openModal('modal-add-student');
  }

  function addStudent() {
    const name = document.getElementById('new-student-name').value.trim();
    hideMsg('add-student-error');
    if (!name) return showError('add-student-error', 'El nombre no puede estar vacío.');

    const student = { id: `st_${Date.now()}`, name };
    currentSession.students.push(student);
    saveSession();
    closeModal('modal-add-student');
    renderStudents();
    renderGrades();
    toast(`Estudiante "${name}" agregado.`);
  }

  function deleteStudent(studentId) {
    currentSession.students = currentSession.students.filter(s => s.id !== studentId);
    // Eliminar calificaciones asociadas
    for (const actId in currentSession.grades) {
      delete currentSession.grades[actId][studentId];
    }
    saveSession();
    renderStudents();
    renderGrades();
    toast('Estudiante eliminado.', 'error');
  }

  function renderStudents() {
    const list = document.getElementById('students-list');
    if (!currentSession.students.length) {
      list.innerHTML = '<div class="empty-state"><div class="empty-icon">👥</div><p>No hay estudiantes aún.</p></div>';
      return;
    }
    list.innerHTML = currentSession.students.map((s, i) => `
      <div class="item-card">
        <div class="item-left">
          <div class="item-num">${i + 1}</div>
          <div>
            <div class="item-name">${escHtml(s.name)}</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="btn-icon-sm" onclick="App.deleteStudent('${s.id}')" title="Eliminar">✕</button>
        </div>
      </div>`).join('');
  }

  // =========================================================
  // ACTIVIDADES
  // =========================================================

  function openAddActivity() {
    document.getElementById('new-activity-name').value = '';
    hideMsg('add-activity-error');
    openModal('modal-add-activity');
  }

  function addActivity() {
    const name   = document.getElementById('new-activity-name').value.trim();
    const type   = document.getElementById('new-activity-type').value;
    const period = document.getElementById('new-activity-period').value;

    hideMsg('add-activity-error');
    if (!name) return showError('add-activity-error', 'El nombre no puede estar vacío.');

    const act = { id: `act_${Date.now()}`, name, type, period };
    currentSession.activities.push(act);
    if (!currentSession.grades[act.id]) currentSession.grades[act.id] = {};
    saveSession();
    closeModal('modal-add-activity');
    renderActivities();
    renderGrades();
    toast(`Actividad "${name}" agregada.`);
  }

  function deleteActivity(actId) {
    currentSession.activities = currentSession.activities.filter(a => a.id !== actId);
    delete currentSession.grades[actId];
    saveSession();
    renderActivities();
    renderGrades();
    toast('Actividad eliminada.', 'error');
  }

  function renderActivities() {
    const list = document.getElementById('activities-list');
    if (!currentSession.activities.length) {
      list.innerHTML = '<div class="empty-state"><div class="empty-icon">📝</div><p>No hay actividades aún.</p></div>';
      return;
    }
    list.innerHTML = currentSession.activities.map(a => `
      <div class="item-card">
        <div class="item-left">
          <div class="item-num">📝</div>
          <div>
            <div class="item-name">${escHtml(a.name)}</div>
            <div class="item-meta">
              <span class="type-badge type-${a.type.replace(/\s/g,'-')}">${a.type}</span>
              <span class="period-badge">Período ${a.period}</span>
            </div>
          </div>
        </div>
        <div class="item-actions">
          <button class="btn-icon-sm" onclick="App.deleteActivity('${a.id}')" title="Eliminar">✕</button>
        </div>
      </div>`).join('');
  }

  // =========================================================
  // CALIFICACIONES
  // =========================================================

  /**
   * Construye la tabla de calificaciones agrupada por período.
   * Cada celda tiene un input que auto-guarda al perder el foco (onblur).
   * La columna "Promedio" se calcula en tiempo real.
   */
  function renderGrades() {
    const container = document.getElementById('grades-content');
    const { students, activities, grades } = currentSession;

    if (!students.length || !activities.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📊</div>
          <p>Agrega estudiantes y actividades para registrar calificaciones.</p>
        </div>`;
      return;
    }

    // Agrupar actividades por período
    const periods = {};
    activities.forEach(a => {
      if (!periods[a.period]) periods[a.period] = [];
      periods[a.period].push(a);
    });

    let html = '';

    Object.keys(periods).sort().forEach(period => {
      const acts = periods[period];
      html += `<div class="period-block">
        <div class="period-title">Período ${period}</div>
        <div class="grades-table-wrap">
          <table class="grades-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                ${acts.map(a => `<th>${escHtml(a.name)}<br><span style="font-weight:400;font-size:11px;color:var(--text3)">${a.type}</span></th>`).join('')}
                <th>Promedio</th>
              </tr>
            </thead>
            <tbody>`;

      students.forEach(st => {
        const cells = acts.map(act => {
          const val = grades[act.id]?.[st.id] ?? '';
          return `<td>
            <input class="grade-input"
              type="number" min="0" max="100"
              value="${val}"
              onblur="App.saveGrade('${act.id}','${st.id}',this.value)"
              oninput="App.updateRowAvg(this,'${st.id}','${period}')"
              placeholder="—"
            />
          </td>`;
        });

        const avg = calcStudentAvgForPeriod(st.id, acts, grades);
        const avgDisplay = avg !== null
          ? `<span class="avg-cell ${avg >= 70 ? 'avg-pass' : 'avg-fail'}">${avg.toFixed(1)}</span>`
          : '<span style="color:var(--text3)">—</span>';

        html += `<tr data-student="${st.id}" data-period="${period}">
          <td>${escHtml(st.name)}</td>
          ${cells.join('')}
          <td id="avg-${st.id}-${period}">${avgDisplay}</td>
        </tr>`;
      });

      html += `</tbody></table></div></div>`;
    });

    container.innerHTML = html;
  }

  /** Calcula el promedio de un estudiante para las actividades dadas. */
  function calcStudentAvgForPeriod(studentId, acts, grades) {
    const notas = acts
      .map(a => parseFloat(grades[a.id]?.[studentId]))
      .filter(n => !isNaN(n));
    if (!notas.length) return null;
    return notas.reduce((s, n) => s + n, 0) / notas.length;
  }

  /** Guarda una calificación individual y recalcula el promedio visible. */
  function saveGrade(actId, studentId, rawValue) {
    const val = parseFloat(rawValue);

    // Validar rango
    if (rawValue === '' || rawValue === null) {
      delete currentSession.grades[actId]?.[studentId];
    } else if (!isNaN(val) && val >= 0 && val <= 100) {
      if (!currentSession.grades[actId]) currentSession.grades[actId] = {};
      currentSession.grades[actId][studentId] = val;
    } else {
      toast('La nota debe estar entre 0 y 100.', 'error');
      return;
    }
    saveSession();
    // Actualizar celda de promedio en la tabla sin re-render completo
    refreshAvgCell(studentId);
  }

  /** Recalcula y actualiza todas las celdas de promedio de un estudiante. */
  function refreshAvgCell(studentId) {
    const { activities, grades } = currentSession;
    const periods = {};
    activities.forEach(a => { if (!periods[a.period]) periods[a.period] = []; periods[a.period].push(a); });

    Object.keys(periods).forEach(period => {
      const cell = document.getElementById(`avg-${studentId}-${period}`);
      if (!cell) return;
      const avg = calcStudentAvgForPeriod(studentId, periods[period], grades);
      cell.innerHTML = avg !== null
        ? `<span class="avg-cell ${avg >= 70 ? 'avg-pass' : 'avg-fail'}">${avg.toFixed(1)}</span>`
        : '<span style="color:var(--text3)">—</span>';
    });
  }

  /** Actualiza el promedio en tiempo real mientras el usuario escribe (sin guardar aún). */
  function updateRowAvg(input, studentId, period) {
    const row  = input.closest('tr');
    if (!row) return;
    const inputs = Array.from(row.querySelectorAll('.grade-input'));
    const vals   = inputs.map(i => parseFloat(i.value)).filter(n => !isNaN(n) && n >= 0 && n <= 100);
    const cell   = document.getElementById(`avg-${studentId}-${period}`);
    if (!cell) return;
    if (!vals.length) { cell.innerHTML = '<span style="color:var(--text3)">—</span>'; return; }
    const avg = vals.reduce((s, n) => s + n, 0) / vals.length;
    cell.innerHTML = `<span class="avg-cell ${avg >= 70 ? 'avg-pass' : 'avg-fail'}">${avg.toFixed(1)}</span>`;
  }

  // =========================================================
  // EXPORTAR PDF
  // =========================================================

  function exportPDF() {
    if (!currentSession) return;

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });

    const { name, students, activities, grades } = currentSession;

    // ---- Encabezado ----
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('ClassRoom Pro — Reporte de calificaciones', 40, 40);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(`Sesión: ${name}`, 40, 60);
    doc.text(`Maestro: ${currentUser.name}  |  Fecha: ${new Date().toLocaleDateString('es-DO')}`, 40, 75);

    let yOffset = 100;

    // ---- Agrupar por período ----
    const periods = {};
    activities.forEach(a => { if (!periods[a.period]) periods[a.period] = []; periods[a.period].push(a); });

    if (!students.length || !activities.length) {
      doc.setFontSize(12);
      doc.text('No hay datos de estudiantes o actividades para exportar.', 40, yOffset);
    } else {
      Object.keys(periods).sort().forEach(period => {
        const acts = periods[period];

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text(`Período ${period}`, 40, yOffset);
        yOffset += 16;

        // Cabeceras de tabla
        const head = [['#', 'Estudiante', ...acts.map(a => `${a.name}\n(${a.type})`), 'Promedio']];

        // Filas de tabla
        const body = students.map((st, i) => {
          const notas = acts.map(a => {
            const v = grades[a.id]?.[st.id];
            return v !== undefined ? v.toString() : '—';
          });
          const avg = calcStudentAvgForPeriod(st.id, acts, grades);
          return [i + 1, st.name, ...notas, avg !== null ? avg.toFixed(1) : '—'];
        });

        doc.autoTable({
          startY: yOffset,
          head,
          body,
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 5, font: 'helvetica' },
          headStyles: { fillColor: [30, 45, 26], textColor: [212, 168, 67], fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [245, 248, 244] },
          columnStyles: { 0: { cellWidth: 25 }, 1: { cellWidth: 130 } },
          margin: { left: 40, right: 40 },
          didDrawPage: (data) => { yOffset = data.cursor.y + 20; }
        });

        yOffset = doc.lastAutoTable.finalY + 30;
      });

      // ---- Resumen global ----
      const summaryHead = [['Estudiante', 'Promedio Global', 'Estado']];
      const summaryBody = students.map(st => {
        const allNotas = activities
          .map(a => parseFloat(grades[a.id]?.[st.id]))
          .filter(n => !isNaN(n));
        const avg = allNotas.length ? (allNotas.reduce((s, n) => s + n, 0) / allNotas.length) : null;
        return [
          st.name,
          avg !== null ? avg.toFixed(1) : '—',
          avg !== null ? (avg >= 70 ? 'Aprobado' : 'Reprobado') : '—'
        ];
      });

      if (yOffset > 480) { doc.addPage(); yOffset = 40; }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('Resumen general', 40, yOffset);
      yOffset += 16;

      doc.autoTable({
        startY: yOffset,
        head: summaryHead,
        body: summaryBody,
        theme: 'grid',
        styles: { fontSize: 10, cellPadding: 6, font: 'helvetica' },
        headStyles: { fillColor: [30, 45, 26], textColor: [212, 168, 67], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [245, 248, 244] },
        margin: { left: 40, right: 40 },
        didParseCell: (data) => {
          if (data.column.index === 2 && data.section === 'body') {
            if (data.cell.raw === 'Aprobado')  data.cell.styles.textColor = [30, 120, 60];
            if (data.cell.raw === 'Reprobado') data.cell.styles.textColor = [180, 40, 40];
          }
        }
      });
    }

    // Pie de página
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(150);
      doc.text(`ClassRoom Pro — Página ${i} de ${pageCount}`, 40, doc.internal.pageSize.height - 20);
      doc.setTextColor(0);
    }

    doc.save(`${name.replace(/\s+/g, '_')}_calificaciones.pdf`);
    toast('PDF generado y descargado.');
  }

  // =========================================================
  // UTILIDADES VARIAS
  // =========================================================

  /** Escapa HTML para prevenir XSS al insertar datos del usuario en el DOM. */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================
  // INIT — punto de entrada de la aplicación
  // =========================================================
  function init() {
    checkSession();
  }

  // Exponer funciones públicas (las que se llaman desde el HTML)
  return {
    // Auth
    login, logout, register, showLogin, showRegister,
    // Dashboard
    openCreateSession, createSession,
    openDeleteSession, confirmDeleteSession,
    enterSession, goToDashboard,
    // Session
    showTab,
    // Students
    openAddStudent, addStudent, deleteStudent,
    // Activities
    openAddActivity, addActivity, deleteActivity,
    // Grades
    saveGrade, updateRowAvg,
    // PDF
    exportPDF,
    // Modals
    closeModal,
  };

})();

// Arrancar la app al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
  // checkSession() ya está definida dentro del módulo App (scope privado)
  // La invocamos a través del flujo interno iniciando la comprobación
  const KEY_CURRENT = 'crp_current';
  const KEY_USERS   = 'crp_users';
  try {
    const email = JSON.parse(localStorage.getItem(KEY_CURRENT));
    if (!email) { document.getElementById('screen-auth').classList.add('active'); return; }
    const users = JSON.parse(localStorage.getItem(KEY_USERS)) || [];
    const user  = users.find(u => u.email === email);
    if (!user)  { document.getElementById('screen-auth').classList.add('active'); return; }
    // Hay sesión guardada: hacer login automático
    document.getElementById('login-email').value = email;
    document.getElementById('login-pass').value  = user.pass;
    App.login();
  } catch {
    document.getElementById('screen-auth').classList.add('active');
  }
});
