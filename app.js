// =============================================
//  TASK//BOARD — Frontend Application Logic
//  Communicates with api.php via fetch()
// =============================================

const API = 'api.php';
let allTasks = [];
let activeFilter = 'all';
let activePriority = null;

// ─── INIT ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadTasks();

  // Live char counter
  const titleInput = document.getElementById('taskTitle');
  const charHint   = document.getElementById('charHint');
  titleInput.addEventListener('input', () => {
    const remaining = 100 - titleInput.value.length;
    charHint.textContent = remaining;
    charHint.style.color = remaining < 15 ? 'var(--high)' : '';
  });

  // Enter key submits new task
  titleInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') createTask();
  });
});

// ─── API HELPERS ─────────────────────────────
async function request(method, data = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (data) opts.body = JSON.stringify(data);
  const res = await fetch(API, opts);
  return res.json();
}

// ─── LOAD / READ ─────────────────────────────
async function loadTasks() {
  showLoading(true);
  try {
    const data = await request('GET');
    if (data.success) {
      allTasks = data.tasks;
      renderTasks();
      updateCount();
    } else {
      showToast(data.message || 'Failed to load tasks', 'error');
    }
  } catch {
    showToast('Cannot connect to server. Is XAMPP running?', 'error');
    document.getElementById('taskList').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚡</div>
        <div class="empty-text">SERVER UNREACHABLE — START XAMPP</div>
      </div>`;
  } finally {
    showLoading(false);
  }
}

// ─── CREATE ──────────────────────────────────
async function createTask() {
  const title    = document.getElementById('taskTitle').value.trim();
  const priority = document.getElementById('taskPriority').value;
  const notes    = document.getElementById('taskNotes').value.trim();

  if (!title) {
    shakeElement(document.getElementById('taskTitle'));
    showToast('TASK TITLE REQUIRED', 'error');
    return;
  }

  const btn = document.getElementById('btnAdd');
  btn.disabled = true;
  btn.querySelector('span').textContent = '...ADDING';

  try {
    const data = await request('POST', { title, priority, notes });
    if (data.success) {
      allTasks.unshift(data.task);
      renderTasks();
      updateCount();
      showToast('TASK CREATED', 'success');
      // Clear inputs
      document.getElementById('taskTitle').value = '';
      document.getElementById('taskNotes').value = '';
      document.getElementById('charHint').textContent = '100';
      document.getElementById('taskPriority').value = 'medium';
    } else {
      showToast(data.message || 'Failed to create task', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = '+ ADD TASK';
  }
}

// ─── UPDATE ──────────────────────────────────
function openEditModal(id) {
  const task = allTasks.find(t => t.id == id);
  if (!task) return;
  document.getElementById('editId').value    = task.id;
  document.getElementById('editTitle').value  = task.title;
  document.getElementById('editPriority').value = task.priority;
  document.getElementById('editStatus').value   = task.status;
  document.getElementById('editNotes').value    = task.notes || '';
  document.getElementById('modalOverlay').classList.add('open');
}

async function updateTask() {
  const id       = document.getElementById('editId').value;
  const title    = document.getElementById('editTitle').value.trim();
  const priority = document.getElementById('editPriority').value;
  const status   = document.getElementById('editStatus').value;
  const notes    = document.getElementById('editNotes').value.trim();

  if (!title) {
    shakeElement(document.getElementById('editTitle'));
    return;
  }

  const btn = document.querySelector('.btn-save');
  btn.textContent = 'SAVING...'; btn.disabled = true;

  try {
    const data = await request('PUT', { id, title, priority, status, notes });
    if (data.success) {
      const idx = allTasks.findIndex(t => t.id == id);
      if (idx !== -1) allTasks[idx] = data.task;
      renderTasks();
      closeModal();
      showToast('TASK UPDATED', 'success');
    } else {
      showToast(data.message || 'Failed to update', 'error');
    }
  } catch {
    showToast('Server error', 'error');
  } finally {
    btn.textContent = 'SAVE CHANGES'; btn.disabled = false;
  }
}

async function toggleStatus(id) {
  const task = allTasks.find(t => t.id == id);
  if (!task) return;
  const newStatus = task.status === 'completed' ? 'pending' : 'completed';

  try {
    const data = await request('PUT', { ...task, status: newStatus });
    if (data.success) {
      const idx = allTasks.findIndex(t => t.id == id);
      if (idx !== -1) allTasks[idx] = data.task;
      renderTasks();
      showToast(newStatus === 'completed' ? 'TASK COMPLETE ✓' : 'MARKED PENDING', 'success');
    }
  } catch {
    showToast('Server error', 'error');
  }
}

// ─── DELETE ──────────────────────────────────
async function deleteTask(id) {
  const card = document.querySelector(`[data-id="${id}"]`);
  if (!card) return;

  if (!confirm('Delete this task?')) return;

  card.classList.add('removing');
  await delay(220);

  try {
    const data = await request('DELETE', { id });
    if (data.success) {
      allTasks = allTasks.filter(t => t.id != id);
      renderTasks();
      updateCount();
      showToast('TASK DELETED', 'success');
    } else {
      showToast(data.message || 'Failed to delete', 'error');
      card.classList.remove('removing');
    }
  } catch {
    showToast('Server error', 'error');
    card.classList.remove('removing');
  }
}

// ─── RENDER ──────────────────────────────────
function renderTasks() {
  const list = document.getElementById('taskList');

  let filtered = allTasks.filter(t => {
    const statusMatch   = activeFilter === 'all' ||
      (activeFilter === 'pending'   && t.status === 'pending') ||
      (activeFilter === 'completed' && t.status === 'completed');
    const priorityMatch = !activePriority || t.priority === activePriority;
    return statusMatch && priorityMatch;
  });

  if (!filtered.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">◻</div>
        <div class="empty-text">NO TASKS FOUND</div>
      </div>`;
    return;
  }

  list.innerHTML = filtered.map(task => `
    <div class="task-card priority-${task.priority} ${task.status === 'completed' ? 'done' : ''}" data-id="${task.id}">
      <div class="task-check ${task.status === 'completed' ? 'checked' : ''}"
           onclick="toggleStatus(${task.id})" title="Toggle status"></div>
      <div class="task-body">
        <div class="task-title">${escHtml(task.title)}</div>
        ${task.notes ? `<div class="task-notes">${escHtml(task.notes)}</div>` : ''}
        <div class="task-meta">
          <span class="priority-tag ${task.priority}">${task.priority.toUpperCase()}</span>
          <span class="task-date">${formatDate(task.created_at)}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-action edit" onclick="openEditModal(${task.id})" title="Edit">✎</button>
        <button class="btn-action delete" onclick="deleteTask(${task.id})" title="Delete">✕</button>
      </div>
    </div>
  `).join('');
}

// ─── FILTERS ─────────────────────────────────
function setFilter(btn, filter) {
  document.querySelectorAll('.filter-btn:not(.priority-btn)').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  activeFilter = filter;
  renderTasks();
}

function setPriority(btn, priority) {
  if (activePriority === priority) {
    btn.classList.remove('active');
    activePriority = null;
  } else {
    document.querySelectorAll('.priority-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activePriority = priority;
  }
  renderTasks();
}

// ─── MODAL ───────────────────────────────────
function closeModal(e) {
  if (e && e.target !== document.getElementById('modalOverlay')) return;
  document.getElementById('modalOverlay').classList.remove('open');
}

// ─── UTILS ───────────────────────────────────
function updateCount() {
  const el = document.getElementById('taskCount');
  el.textContent = String(allTasks.length).padStart(2, '0');
}

function showLoading(show) {
  const s = document.getElementById('loadingState');
  if (s) s.style.display = show ? 'block' : 'none';
}

let toastTimer;
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function shakeElement(el) {
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'shake 0.3s ease';
  el.addEventListener('animationend', () => el.style.animation = '', { once: true });
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

// Shake animation
const style = document.createElement('style');
style.textContent = `@keyframes shake {
  0%,100%{transform:translateX(0)} 20%{transform:translateX(-5px)} 60%{transform:translateX(5px)} 80%{transform:translateX(-3px)}
}`;
document.head.appendChild(style);