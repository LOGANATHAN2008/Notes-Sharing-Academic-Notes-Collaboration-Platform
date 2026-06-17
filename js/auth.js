// ===== AUTH GUARD & SHARED AUTH LOGIC =====

// Pages that require login
const PROTECTED_PAGES = ['dashboard.html', 'admin.html'];
const ADMIN_ONLY_PAGES = ['admin.html'];

const currentPage = window.location.pathname.split('/').pop();

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    if (PROTECTED_PAGES.includes(currentPage)) {
      window.location.href = 'login.html';
    }
    return;
  }

  // Fetch full user data — auto-create doc if missing
  try {
    const doc = await db.collection('users').doc(user.uid).get();
    if (doc.exists) {
      window.currentUserData = { uid: user.uid, ...doc.data() };
    } else {
      // Doc missing → create it now from Firebase Auth info
      const nameParts = (user.displayName || '').split(' ');
      const fallback = {
        uid:         user.uid,
        firstName:   nameParts[0] || '',
        lastName:    nameParts.slice(1).join(' ') || '',
        displayName: user.displayName || '',
        email:       user.email || '',
        role:        'student',
        uploads:     0,
        downloads:   0,
        bookmarks:   [],
        createdAt:   firebase.firestore.FieldValue.serverTimestamp(),
      };
      await db.collection('users').doc(user.uid).set(fallback);
      window.currentUserData = fallback;
    }
  } catch (e) {
    console.warn('Could not fetch user doc:', e.message);
    window.currentUserData = {
      uid:         user.uid,
      displayName: user.displayName || '',
      email:       user.email || '',
      role:        'student',
      uploads: 0, downloads: 0, bookmarks: [],
    };
  }

  // Admin guard
  if (ADMIN_ONLY_PAGES.includes(currentPage) && window.currentUserData?.role !== 'admin') {
    window.location.href = 'dashboard.html';
    return;
  }

  // Redirect logged-in users away from auth pages
  if (['login.html', 'register.html'].includes(currentPage)) {
    window.location.href = window.currentUserData?.role === 'admin' ? 'admin.html' : 'dashboard.html';
    return;
  }

  // Call page init if defined
  if (typeof initPage === 'function') initPage();
});

// Logout
document.addEventListener('DOMContentLoaded', () => {
  const logoutBtns = document.querySelectorAll('#logoutBtn, #adminLogoutBtn');
  logoutBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      await auth.signOut();
      window.location.href = '../index.html';
    });
  });
});
