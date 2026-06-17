// ===== UTILITY FUNCTIONS =====

// Toast
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fas ${icons[type] || icons.info}" style="color:${type==='success'?'#34d399':type==='error'?'#f87171':'#a78bfa'}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideInRight 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Field errors
function showFieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = 'flex';
  const span = el.querySelector('span');
  if (span) span.textContent = msg;
}
function clearErrors(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
}

// Firebase error messages
function getFirebaseError(err) {
  const map = {
    'auth/email-already-in-use': 'This email is already registered.',
    'auth/invalid-email': 'Invalid email address.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/user-not-found': 'No account found with this email.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/invalid-credential': 'Invalid credentials. Check email & password.',
  };
  return map[err.code] || err.message || 'Something went wrong.';
}

// Format date
function formatDate(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}
function timeAgo(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff/60) + 'm ago';
  if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
  return Math.floor(diff/86400) + 'd ago';
}

// File size
function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/1048576).toFixed(1) + ' MB';
}

// File icon & color
function getFileIcon(type) {
  if (!type) return { icon: '📄', bg: 'rgba(108,99,255,0.15)', color: '#a78bfa' };
  const t = type.toLowerCase();
  if (t.includes('pdf')) return { icon: '📕', bg: 'rgba(239,68,68,0.15)', color: '#f87171' };
  if (t.includes('word') || t.includes('doc')) return { icon: '📘', bg: 'rgba(59,130,246,0.15)', color: '#60a5fa' };
  if (t.includes('powerpoint') || t.includes('ppt')) return { icon: '📙', bg: 'rgba(245,158,11,0.15)', color: '#fbbf24' };
  return { icon: '📄', bg: 'rgba(108,99,255,0.15)', color: '#a78bfa' };
}

// Sidebar
function openSidebar() { document.getElementById('sidebar')?.classList.add('open'); }
function closeSidebar() { document.getElementById('sidebar')?.classList.remove('open'); }

// Click outside sidebar to close
document.addEventListener('click', (e) => {
  const sidebar = document.getElementById('sidebar');
  if (sidebar && sidebar.classList.contains('open')) {
    if (!sidebar.contains(e.target) && !e.target.closest('.topbar-menu-btn')) {
      closeSidebar();
    }
  }
});

// Generate initials avatar color gradient
function nameToGradient(name) {
  const gradients = [
    ['#6c63ff','#a78bfa'], ['#ec4899','#f472b6'], ['#10b981','#34d399'],
    ['#f59e0b','#fb923c'], ['#3b82f6','#60a5fa'], ['#8b5cf6','#c084fc'],
  ];
  if (!name) return gradients[0];
  let sum = 0;
  for (let c of name) sum += c.charCodeAt(0);
  return gradients[sum % gradients.length];
}
function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0,2);
}
