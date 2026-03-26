// =============================================
//  TASK//BOARD — Auth JavaScript
// =============================================

const AUTH_API = 'auth.php';

// ─── CHECK IF ALREADY LOGGED IN ──────────────
// Redirect to app if already logged in (on login/register pages)
if (window.location.pathname.includes('login') || window.location.pathname.includes('register')) {
  const token = localStorage.getItem('tb_token');
  if (token) window.location.href = 'index.html';
}

// ─── LOGIN ───────────────────────────────────
async function login() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  if (!username || !password) {
    showError('Please enter username and password');
    return;
  }

  const btn = document.getElementById('btnLogin');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'SIGNING IN...';

  try {
    const res  = await fetch(AUTH_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username, password })
    });
    const data = await res.json();

    if (data.success) {
      localStorage.setItem('tb_token',    data.token);
      localStorage.setItem('tb_username', data.username);
      localStorage.setItem('tb_user_id',  data.user_id);
      window.location.href = 'index.html';
    } else {
      showError(data.message || 'Invalid username or password');
    }
  } catch {
    showError('Cannot connect to server');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'SIGN IN';
  }
}

// ─── REGISTER ────────────────────────────────
async function register() {
  const username        = document.getElementById('username').value.trim();
  const password        = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;

  if (!username || !password) {
    showError('Please fill in all fields');
    return;
  }
  if (username.length < 3) {
    showError('Username must be at least 3 characters');
    return;
  }
  if (password.length < 6) {
    showError('Password must be at least 6 characters');
    return;
  }
  if (password !== confirmPassword) {
    showError('Passwords do not match');
    return;
  }

  const btn = document.getElementById('btnRegister');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'CREATING...';

  try {
    const res  = await fetch(AUTH_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register', username, password })
    });
    const data = await res.json();

    if (data.success) {
      showSuccess('Account created! Redirecting to login...');
      setTimeout(() => window.location.href = 'login.html', 1800);
    } else {
      showError(data.message || 'Registration failed');
    }
  } catch {
    showError('Cannot connect to server');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'CREATE ACCOUNT';
  }
}

// ─── LOGOUT ──────────────────────────────────
function logout() {
  localStorage.removeItem('tb_token');
  localStorage.removeItem('tb_username');
  localStorage.removeItem('tb_user_id');
  window.location.href = 'login.html';
}

// ─── TOGGLE PASSWORD VISIBILITY ──────────────
function togglePw(id) {
  const input = document.getElementById(id);
  input.type  = input.type === 'password' ? 'text' : 'password';
}

// ─── HELPERS ─────────────────────────────────
function showError(msg) {
  const el = document.getElementById('authError');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 4000);
}

function showSuccess(msg) {
  const el = document.getElementById('authSuccess');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
}

// Enter key support
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (document.getElementById('btnLogin'))    login();
  if (document.getElementById('btnRegister')) register();
});
