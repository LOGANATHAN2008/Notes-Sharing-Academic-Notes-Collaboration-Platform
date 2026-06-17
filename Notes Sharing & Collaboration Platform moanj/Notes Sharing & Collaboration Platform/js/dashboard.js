// ===== DASHBOARD LOGIC =====

let allNotes       = [];
let currentNoteId  = null;
let myRating       = 0;
let currentFilter  = 'all';
let bookmarks      = [];

// Real-time listener unsubscribe handles
let _unsubUser     = null;
let _unsubNotes    = null;
let _unsubActivity = null;

function initPage() {
  setupSidebar();
  startRealtimeListeners();
  setupSearch();
  setupDragDrop();

  // Handle direct tab deep-linking via URL (e.g. ?tab=notes)
  const urlParams = new URLSearchParams(window.location.search);
  const targetTab = urlParams.get('tab');
  if (targetTab) {
    showPage(targetTab);
  }
}

// ===== REAL-TIME LISTENERS =====
function startRealtimeListeners() {
  const user = window.currentUserData;
  if (!user?.uid) return;

  // 1️⃣ Listen to user document — stats update instantly
  if (_unsubUser) _unsubUser();
  _unsubUser = db.collection('users').doc(user.uid).onSnapshot(doc => {
    if (!doc.exists) return;
    const data = { uid: user.uid, ...doc.data() };
    window.currentUserData = data;
    bookmarks = data.bookmarks || [];

    // Update welcome message
    const nameToDisplay = data.displayName || (data.firstName + ' ' + (data.lastName || '')) || 'Student';
    const welcomeNameEl = document.getElementById('welcomeName');
    if (welcomeNameEl) welcomeNameEl.textContent = nameToDisplay;

    // Update greeting and date
    updateDashboardHeader();

    // Update sidebar
    setupSidebar();

    // Update dashboard stat cards
    const uploads   = data.uploads   || 0;
    const downloads = data.downloads || 0;
    const bk        = (data.bookmarks || []).length;
    animateCount('dashUploadsVal',   uploads);
    animateCount('dashDownloadsVal', downloads);
    animateCount('dashBookmarksVal', bk);
    document.getElementById('dashUploads').textContent   = `+${uploads}`;
    document.getElementById('dashDownloads').textContent = `+${downloads}`;
    document.getElementById('dashBookmarks').textContent = `+${bk}`;
  }, err => console.warn('User listener:', err.message));

  // 2️⃣ Listen to notes collection — updates grid in real-time
  if (_unsubNotes) _unsubNotes();
  _unsubNotes = db.collection('notes')
    .where('status', '==', 'approved')
    .onSnapshot(snap => {
      allNotes = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      // Update notes grid if visible
      const notesPage = document.getElementById('page-notes');
      if (notesPage && notesPage.style.display !== 'none') {
        renderNotesGrid(allNotes);
      }

      // Update popular notes on dashboard
      const popular = [...allNotes]
        .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
        .slice(0, 4);
      const container = document.getElementById('popularNotesList');
      if (container) {
        container.innerHTML = popular.length
          ? popular.map(n => renderNoteCardSmall(n)).join('')
          : '<div style="padding:32px;text-align:center;color:var(--text-muted)">No notes yet. Be the first to upload!</div>';
      }

      // Update avg rating received (from notes uploaded by this user)
      const myNotes = allNotes.filter(n => n.uploaderUid === user.uid && n.ratingCount > 0);
      if (myNotes.length) {
        const avg = myNotes.reduce((s, n) => s + (n.avgRating || 0), 0) / myNotes.length;
        const ratingEl = document.getElementById('dashRating');
        if (ratingEl) ratingEl.textContent = avg.toFixed(1) + ' ★';
      }
    }, err => {
      console.error('Notes listener error:', err.message);
      const grid = document.getElementById('notesGrid');
      if (grid) grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-muted)">Unable to load notes. Check Firebase setup.</div>';
    });

  // 3️⃣ Listen to user's own uploads for recent activity
  if (_unsubActivity) _unsubActivity();
  _unsubActivity = db.collection('notes')
    .where('uploaderUid', '==', user.uid)
    .onSnapshot(snap => {
      const container = document.getElementById('recentActivity');
      if (!container) return;
      if (snap.empty) {
        container.innerHTML = '<div style="padding:32px;text-align:center;color:var(--text-muted)">No activity yet. Upload your first note!</div>';
        return;
      }
      const recent = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        .slice(0, 5);
      container.innerHTML = recent.map(d => `
        <div class="notif-item">
          <div class="notif-icon" style="background:rgba(108,99,255,0.15);color:#a78bfa"><i class="fas fa-upload"></i></div>
          <div class="notif-body">
            <div class="notif-text">You uploaded <strong>${escHtml(d.title)}</strong></div>
            <div class="notif-time">${timeAgo(d.createdAt)} · ${d.downloads || 0} downloads</div>
          </div>
        </div>`).join('');
    }, err => console.warn('Activity listener:', err.message));

  // Also load notifications
  loadNotifications();
}

// ===== SIDEBAR & NAVIGATION =====
function setupSidebar() {
  const user = window.currentUserData;
  if (!user) return;
  document.getElementById('sidebarName').textContent = user.displayName || user.firstName + ' ' + user.lastName || 'Student';
  document.getElementById('sidebarDept').textContent = (user.department || '') + (user.year ? ' · ' + user.year : '');
  const initials = getInitials(user.displayName || user.firstName || 'U');
  document.getElementById('sidebarAvatar').textContent = initials;
  const [c1, c2] = nameToGradient(user.displayName || '');
  document.getElementById('sidebarAvatar').style.background = `linear-gradient(135deg, ${c1}, ${c2})`;
}

function showPage(page) {
  document.querySelectorAll('[id^="page-"]').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.sidebar-link').forEach(el => el.classList.remove('active'));

  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.style.display = '';

  const navEl = document.getElementById(`nav-${page}`);
  if (navEl) navEl.classList.add('active');

  closeSidebar();

  // Lazy load page content
  if (page === 'notes') renderNotesGrid(allNotes);
  if (page === 'bookmarks') loadBookmarks();
  if (page === 'groups') loadGroups();
  if (page === 'notifications') renderNotifications();
  if (page === 'profile') loadProfile();
  if (page === 'dashboard') loadDashboard();
  if (page === 'reports') loadMyReports();
}

// loadDashboard still callable from showPage
function loadDashboard() { /* stats come from realtime listener */ }

function renderNoteCardSmall(note) {
  const fi = getFileIcon(note.fileType);
  const stars = '★'.repeat(Math.round(note.avgRating || 0)) + '☆'.repeat(5 - Math.round(note.avgRating || 0));
  return `
  <div class="note-card" onclick="openNoteModal('${note.id}')" style="margin-bottom:12px">
    <div class="note-card-header">
      <div class="note-file-icon" style="background:${fi.bg};color:${fi.color}">${fi.icon}</div>
      <div class="note-card-title">${escHtml(note.title)}</div>
      <div class="note-card-subject">${escHtml(note.subject || '')} ${note.semester ? '· ' + note.semester : ''}</div>
    </div>
    <div class="note-card-footer">
      <div class="note-meta">
        <span class="note-meta-item"><i class="fas fa-download"></i>${note.downloads || 0}</span>
        <span class="note-meta-item" style="color:var(--amber)">${stars}</span>
      </div>
    </div>
  </div>`;
}

// ===== LOAD/RENDER NOTES =====
function loadNotes() { /* handled by realtime listener in startRealtimeListeners */ }

function renderNotesGrid(notes) {
  const grid = document.getElementById('notesGrid');
  if (!grid) return;
  if (!notes.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px">
      <div class="empty-state-icon">📭</div>
      <h3>No notes found</h3>
      <p style="color:var(--text-secondary)">Try different filters or upload the first note!</p>
    </div>`;
    return;
  }
  grid.innerHTML = notes.map(n => renderNoteCard(n)).join('');
}

function renderNoteCard(note) {
  const fi = getFileIcon(note.fileType);
  const isBookmarked = bookmarks.includes(note.id);
  const tags = (note.tags || []).slice(0,3).map(t => `<span class="tag">${escHtml(t)}</span>`).join('');
  const stars = note.avgRating ? '★'.repeat(Math.round(note.avgRating)) + '☆'.repeat(5 - Math.round(note.avgRating)) : '☆☆☆☆☆';

  return `
  <div class="note-card" id="ncard-${note.id}" onclick="openNoteModal('${note.id}')">
    <div class="note-card-header">
      <div class="note-file-icon" style="background:${fi.bg};color:${fi.color}">${fi.icon}</div>
      <div class="note-card-title">${escHtml(note.title)}</div>
      <div class="note-card-subject">${escHtml(note.subject || '')} ${note.department ? '· ' + note.department : ''}</div>
      <div class="note-tags">${tags}${note.semester ? `<span class="tag" style="background:rgba(16,185,129,0.1);color:#34d399;border-color:rgba(16,185,129,0.2)">${note.semester}</span>` : ''}</div>
    </div>
    <div class="note-card-body">
      <div class="note-card-desc">${escHtml(note.description || 'No description provided.')}</div>
    </div>
    <div class="note-card-footer">
      <div class="note-meta">
        <span class="note-meta-item"><i class="fas fa-download"></i>${note.downloads || 0}</span>
        <span class="note-meta-item" style="color:var(--amber)">${stars} ${note.avgRating ? note.avgRating.toFixed(1) : ''}</span>
        <span class="note-meta-item"><i class="fas fa-user"></i>${escHtml(note.uploaderName || 'Unknown')}</span>
      </div>
      <div class="note-card-actions" onclick="event.stopPropagation()">
        <button class="icon-btn ${isBookmarked ? 'active' : ''}" onclick="toggleBookmark('${note.id}')" title="Bookmark" id="bm-${note.id}">
          <i class="fas fa-bookmark"></i>
        </button>
        <button class="icon-btn" onclick="downloadNote('${note.id}','${escHtml(note.title)}')" title="Download">
          <i class="fas fa-download"></i>
        </button>
      </div>
    </div>
  </div>`;
}

// ===== FILTERS & SEARCH =====
function filterNotes() {
  const semester = document.getElementById('filterSemester').value;
  const dept = document.getElementById('filterDept').value;
  const type = document.getElementById('filterType').value;

  let filtered = allNotes.filter(n => {
    if (semester && n.semester !== semester) return false;
    if (dept && n.department !== dept) return false;
    if (type && !(n.fileType || '').toLowerCase().includes(type)) return false;
    return true;
  });

  applyChipFilter(filtered);
}

function setChip(chip) {
  currentFilter = chip;
  document.querySelectorAll('.filter-chip').forEach(el => el.classList.remove('active'));
  document.getElementById(`chip-${chip}`)?.classList.add('active');
  filterNotes();
}

function applyChipFilter(notes) {
  let sorted = [...notes];
  if (currentFilter === 'top') sorted.sort((a,b) => (b.avgRating||0) - (a.avgRating||0));
  else if (currentFilter === 'popular') sorted.sort((a,b) => (b.downloads||0) - (a.downloads||0));
  else if (currentFilter === 'recent') sorted.sort((a,b) => { const at = a.createdAt?.seconds||0, bt = b.createdAt?.seconds||0; return bt - at; });
  renderNotesGrid(sorted);
}

function setupSearch() {
  const inp = document.getElementById('globalSearch');
  if (!inp) return;
  inp.addEventListener('input', () => {
    const q = inp.value.toLowerCase().trim();
    if (!q) { renderNotesGrid(allNotes); return; }
    const filtered = allNotes.filter(n =>
      (n.title || '').toLowerCase().includes(q) ||
      (n.subject || '').toLowerCase().includes(q) ||
      (n.description || '').toLowerCase().includes(q) ||
      (n.tags || []).some(t => t.toLowerCase().includes(q))
    );
    renderNotesGrid(filtered);
  });
}

// ===== NOTE MODAL =====
async function openNoteModal(noteId) {
  currentNoteId = noteId;
  const note = allNotes.find(n => n.id === noteId);
  if (!note) return;

  const fi = getFileIcon(note.fileType);
  const modal = document.getElementById('noteModal');
  const user = window.currentUserData;

  document.getElementById('modalFileIcon').innerHTML = `<span style="font-size:32px">${fi.icon}</span>`;
  document.getElementById('modalFileIcon').style.background = fi.bg;
  document.getElementById('modalTitle').textContent = note.title;

  const info = [
    `<span><i class="fas fa-user"></i> ${escHtml(note.uploaderName || 'Unknown')}</span>`,
    note.subject ? `<span><i class="fas fa-book"></i> ${escHtml(note.subject)}</span>` : '',
    note.semester ? `<span><i class="fas fa-calendar"></i> ${note.semester}</span>` : '',
    note.department ? `<span><i class="fas fa-building"></i> ${note.department}</span>` : '',
    `<span><i class="fas fa-download"></i> ${note.downloads || 0} downloads</span>`,
    `<span><i class="fas fa-calendar-alt"></i> ${formatDate(note.createdAt)}</span>`,
    note.fileSize ? `<span><i class="fas fa-file"></i> ${formatSize(note.fileSize)}</span>` : '',
  ].filter(Boolean).join('');
  document.getElementById('modalMeta').innerHTML = info;

  document.getElementById('modalTags').innerHTML = (note.tags || []).map(t => `<span class="tag">${escHtml(t)}</span>`).join('');

  // Download & bookmark
  document.getElementById('modalDownloadBtn').onclick = () => downloadNote(noteId, note.title);
  const isBookmarked = bookmarks.includes(noteId);
  const bmBtn = document.getElementById('modalBookmarkBtn');
  bmBtn.innerHTML = isBookmarked ? '<i class="fas fa-bookmark"></i> Bookmarked' : '<i class="fas fa-bookmark"></i> Bookmark';
  bmBtn.onclick = () => toggleBookmark(noteId);

  // Rating display
  document.getElementById('modalAvgRating').textContent = note.avgRating ? note.avgRating.toFixed(1) + ' ★' : '—';
  document.getElementById('modalRatingCount').textContent = note.ratingCount ? `${note.ratingCount} rating${note.ratingCount>1?'s':''}` : 'No ratings yet';

  // Setup star UI
  setupStarRating(note);

  // ── Preview (Google Docs Viewer for PDF/DOC/PPT) ──────────────────────
  const previewBox = document.getElementById('previewContainer');
  if (note.fileUrl) {
    const isPdf  = (note.fileType || '').includes('pdf');
    const isDoc  = (note.fileType || '').includes('word') || (note.fileName || '').match(/\.docx?$/i);
    const isPpt  = (note.fileType || '').includes('powerpoint') || (note.fileName || '').match(/\.pptx?$/i);

    if (isPdf || isDoc || isPpt) {
      // Google Docs Viewer — works with any public URL
      const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(note.fileUrl)}&embedded=true`;
      previewBox.innerHTML = `<iframe src="${viewerUrl}" style="width:100%;height:480px;border:none;" allowfullscreen></iframe>`;
    } else {
      // Fallback: download button card
      previewBox.innerHTML = `
        <div style="text-align:center;padding:40px;color:#666">
          <div style="font-size:56px;margin-bottom:16px">📁</div>
          <div style="font-size:15px;font-weight:600;margin-bottom:8px">Preview not available for this file type</div>
          <div style="font-size:13px;margin-bottom:20px;color:#999">${escHtml(note.fileName || '')}</div>
          <button class="btn btn-purple btn-sm" onclick="downloadNote('${note.id}','${escHtml(note.title)}')">
            <i class="fas fa-download"></i> Download to View
          </button>
        </div>`;
    }
  } else {
    previewBox.innerHTML = '<div style="color:#999;padding:40px;text-align:center">No file available</div>';
  }

  // Avatar for comment input
  if (user) {
    const initials = getInitials(user.displayName || user.firstName || 'U');
    document.getElementById('commentAvatar').textContent = initials;
  }

  // Open modal
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
  
  // Load comments
  loadComments(noteId);
}

function closeNoteModal() {
  document.getElementById('noteModal')?.classList.remove('open');
  document.body.style.overflow = '';
  // Clear preview to stop loading
  const previewBox = document.getElementById('previewContainer');
  if (previewBox) previewBox.innerHTML = '<div style="color:#666;font-size:14px">Loading preview...</div>';
  if (commentsUnsubscribe) { commentsUnsubscribe(); commentsUnsubscribe = null; }
}
document.getElementById('noteModal')?.addEventListener('click', (e) => {
  if (e.target === document.getElementById('noteModal')) closeNoteModal();
});

// ===== RATINGS =====
function setupStarRating(note) {
  const stars = document.querySelectorAll('#modalStarRating .star');
  myRating = 0;

  stars.forEach(star => {
    star.addEventListener('mouseenter', () => {
      const val = parseInt(star.dataset.val);
      stars.forEach((s,i) => s.classList.toggle('active', i < val));
    });
    star.addEventListener('mouseleave', () => {
      stars.forEach((s,i) => s.classList.toggle('active', i < myRating));
    });
    star.addEventListener('click', async () => {
      const val = parseInt(star.dataset.val);
      myRating = val;
      stars.forEach((s,i) => s.classList.toggle('active', i < val));
      await submitRating(note.id, val);
    });
  });
  stars.forEach((s,i) => s.classList.toggle('active', i < myRating));
}

async function submitRating(noteId, rating) {
  const user = window.currentUserData;
  if (!user) { showToast('Please login to rate notes', 'error'); return; }
  try {
    const noteRef = db.collection('notes').doc(noteId);
    let newAvg = 0, newCount = 0;

    await db.runTransaction(async tx => {
      const doc = await tx.get(noteRef);
      if (!doc.exists) throw new Error('Note not found');
      const data    = doc.data();
      const ratings = { ...(data.ratings || {}), [user.uid]: rating };
      const vals    = Object.values(ratings);
      newAvg        = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
      newCount      = vals.length;
      tx.update(noteRef, { ratings, avgRating: newAvg, ratingCount: newCount });
    });

    // Update local cache & UI — no extra Firestore read needed
    const idx = allNotes.findIndex(n => n.id === noteId);
    if (idx !== -1) {
      allNotes[idx].avgRating   = newAvg;
      allNotes[idx].ratingCount = newCount;
    }
    document.getElementById('modalAvgRating').textContent   = newAvg.toFixed(1) + ' ★';
    document.getElementById('modalRatingCount').textContent = `${newCount} rating${newCount > 1 ? 's' : ''}`;

    showToast(`Rated ${rating} star${rating > 1 ? 's' : ''}! ⭐`, 'success');
  } catch (e) {
    console.error('Rating error:', e);
    showToast('Could not submit rating: ' + (e.message || 'Permission denied'), 'error');
  }
}

// ===== DOWNLOAD =====
async function downloadNote(noteId, title) {
  const note = allNotes.find(n => n.id === noteId);
  if (!note?.fileUrl) { showToast('File not available', 'error'); return; }

  // Open file in new tab (works for Cloudinary URLs)
  window.open(note.fileUrl, '_blank');
  showToast(`Downloading "${title}"... 📥`, 'info');

  // Increment note downloads count (independent — don't block user update)
  try {
    await db.collection('notes').doc(noteId).update({
      downloads: firebase.firestore.FieldValue.increment(1)
    });
    const idx = allNotes.findIndex(n => n.id === noteId);
    if (idx !== -1) allNotes[idx].downloads = (allNotes[idx].downloads || 0) + 1;
  } catch (e) { console.warn('Note downloads update:', e.message); }

  // Increment user's own download counter (separate try — always runs)
  try {
    const uid = window.currentUserData?.uid;
    if (uid) {
      await db.collection('users').doc(uid).update({
        downloads: firebase.firestore.FieldValue.increment(1)
      });
    }
  } catch (e) { console.warn('User downloads update:', e.message); }
}

// ===== BOOKMARKS =====
async function toggleBookmark(noteId) {
  const user = window.currentUserData;
  if (!user) { showToast('Please login to bookmark', 'error'); return; }

  const isBookmarked = bookmarks.includes(noteId);
  try {
    if (isBookmarked) {
      bookmarks = bookmarks.filter(id => id !== noteId);
      await db.collection('users').doc(user.uid).update({
        bookmarks: firebase.firestore.FieldValue.arrayRemove(noteId)
      });
      showToast('Removed from bookmarks', 'info');
    } else {
      bookmarks.push(noteId);
      await db.collection('users').doc(user.uid).update({
        bookmarks: firebase.firestore.FieldValue.arrayUnion(noteId)
      });
      showToast('Bookmarked! 🔖', 'success');
    }
    window.currentUserData.bookmarks = bookmarks;

    // Update UI
    const bmBtnCard = document.getElementById(`bm-${noteId}`);
    if (bmBtnCard) bmBtnCard.classList.toggle('active', !isBookmarked);
    const bmBtnModal = document.getElementById('modalBookmarkBtn');
    if (bmBtnModal) {
      bmBtnModal.innerHTML = bookmarks.includes(noteId)
        ? '<i class="fas fa-bookmark"></i> Bookmarked'
        : '<i class="fas fa-bookmark"></i> Bookmark';
    }
  } catch (e) { showToast('Could not update bookmark', 'error'); }
}

async function loadBookmarks() {
  const grid = document.getElementById('bookmarksGrid');
  if (!grid) return;
  if (!bookmarks.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px">
      <div class="empty-state-icon">🔖</div><h3>No bookmarks yet</h3>
      <p style="color:var(--text-secondary)">Bookmark notes while browsing to save them here.</p></div>`;
    return;
  }
  const bookmarkedNotes = allNotes.filter(n => bookmarks.includes(n.id));
  if (!bookmarkedNotes.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-muted)">Loading bookmarks...</div>';
    // Fetch from Firestore if not in local array
    const fetched = await Promise.all(bookmarks.map(id => db.collection('notes').doc(id).get()));
    const notes = fetched.filter(d => d.exists).map(d => ({ id: d.id, ...d.data() }));
    grid.innerHTML = notes.length ? notes.map(n => renderNoteCard(n)).join('') : '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text-muted)">Bookmarked notes not found.</div>';
    return;
  }
  grid.innerHTML = bookmarkedNotes.map(n => renderNoteCard(n)).join('');
}

// ===== UPLOAD =====
let selectedFile = null;

function setupDragDrop() {
  const zone = document.getElementById('uploadZone');
  if (!zone) return;
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragging'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragging');
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  });
}

function handleFileSelect(input) {
  const file = input.files[0];
  if (file) processFile(file);
}

function processFile(file) {
  const allowedTypes = ['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'];
  if (!allowedTypes.includes(file.type)) {
    showToast('Invalid file type. Use PDF, DOC, DOCX, PPT, or PPTX.', 'error');
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    showToast('File too large. Max size is 20MB.', 'error');
    return;
  }
  selectedFile = file;
  document.getElementById('uploadZoneTitle').textContent = '✅ File selected!';
  const sf = document.getElementById('selectedFile');
  sf.style.display = 'flex';
  document.getElementById('selectedFileName').textContent = `${file.name} (${formatSize(file.size)})`;
}

function clearFile() {
  selectedFile = null;
  document.getElementById('selectedFile').style.display = 'none';
  document.getElementById('uploadZoneTitle').textContent = 'Drop your file here or click to browse';
  document.getElementById('fileInput').value = '';
}

async function uploadNote() {
  const user = window.currentUserData;
  if (!user) { showToast('Please login first', 'error'); return; }
  if (!selectedFile) { showToast('Please select a file first', 'error'); return; }

  // Cloudinary config guard
  if (CLOUDINARY_CLOUD_NAME === 'YOUR_CLOUD_NAME' || CLOUDINARY_UPLOAD_PRESET === 'YOUR_UPLOAD_PRESET') {
    showToast('⚠️ Cloudinary config not set! Open firebase-config.js and fill in CLOUDINARY_CLOUD_NAME & CLOUDINARY_UPLOAD_PRESET.', 'error');
    return;
  }

  const title   = document.getElementById('noteTitle').value.trim();
  const subject = document.getElementById('noteSubject').value.trim();
  const semester = document.getElementById('noteSemester').value;
  const dept    = document.getElementById('noteDept').value;
  const desc    = document.getElementById('noteDesc').value.trim();
  const tagsRaw = document.getElementById('noteTags').value;
  const tags    = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);

  if (!title)   { showToast('Note title is required', 'error'); return; }
  if (!subject) { showToast('Subject is required', 'error'); return; }

  const btn         = document.getElementById('uploadBtn');
  const progressDiv = document.getElementById('uploadProgress');
  const bar         = document.getElementById('uploadBar');
  const pct         = document.getElementById('uploadPercent');

  btn.disabled  = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
  progressDiv.style.display = 'block';
  bar.style.width = '0%';
  pct.textContent = '0%';

  try {
    // ── Build FormData for Cloudinary ──────────────────────────────────────
    const formData = new FormData();
    formData.append('file',           selectedFile);
    formData.append('upload_preset',  CLOUDINARY_UPLOAD_PRESET);
    formData.append('resource_type',  'auto');              // handles PDF/DOC/PPT
    formData.append('folder',         `Notes Sharing /${user.uid}`);  // organised folder
    formData.append('public_id',      `${Date.now()}_${title.replace(/\s+/g,'_')}`);

    // ── Upload via XHR (to track progress) ────────────────────────────────
    const downloadURL = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const progress = Math.round((e.loaded / e.total) * 100);
          bar.style.width = progress + '%';
          pct.textContent = progress + '%';
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const res = JSON.parse(xhr.responseText);
          resolve(res.secure_url);   // HTTPS URL from Cloudinary
        } else {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err.error?.message || 'Cloudinary upload failed'));
        }
      });

      xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
      xhr.open('POST', CLOUDINARY_UPLOAD_URL);
      xhr.send(formData);
    });

    // ── Save note metadata to Firestore ───────────────────────────────────
    const noteDoc = {
      title, subject, semester,
      department: dept,
      description: desc,
      tags,
      fileUrl:      downloadURL,         // Cloudinary URL
      fileName:     selectedFile.name,
      fileType:     selectedFile.type,
      fileSize:     selectedFile.size,
      uploaderUid:  user.uid,
      uploaderName: user.displayName || (user.firstName + ' ' + user.lastName),
      downloads:    0,
      avgRating:    0,
      ratingCount:  0,
      ratings:      {},
      status:       'approved',
      createdAt:    firebase.firestore.FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection('notes').add(noteDoc);

    // Increment user upload counter
    await db.collection('users').doc(user.uid).update({
      uploads: firebase.firestore.FieldValue.increment(1)
    });
    window.currentUserData.uploads = (window.currentUserData.uploads || 0) + 1;

    // Add to local cache
    allNotes.unshift({ id: docRef.id, ...noteDoc });

    // Send notification
    await sendUploadNotification(user, title, docRef.id);

    showToast('Note uploaded successfully! 🎉', 'success');
    clearFile();
    document.getElementById('uploadForm').reset();
    progressDiv.style.display = 'none';
    btn.disabled  = false;
    btn.innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Upload Note';

    setTimeout(() => showPage('notes'), 1200);

  } catch (e) {
    console.error('Upload error:', e);
    showToast('Upload failed: ' + e.message, 'error');
    btn.disabled  = false;
    btn.innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Upload Note';
    progressDiv.style.display = 'none';
  }
}

async function sendUploadNotification(uploader, noteTitle, noteId) {
  try {
    await db.collection('notifications').add({
      type: 'new_upload',
      message: `${uploader.displayName || uploader.firstName} uploaded a new note: "${noteTitle}"`,
      noteId,
      from: uploader.uid,
      targetAll: true,
      read: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch {}
}

// ===== COMMENTS =====
let commentsUnsubscribe = null;

function loadComments(noteId) {
  if (commentsUnsubscribe) commentsUnsubscribe();
  const list = document.getElementById('commentsList');
  list.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted)">Loading...</div>';

  commentsUnsubscribe = db.collection('notes').doc(noteId).collection('comments')
    .orderBy('createdAt', 'asc')
    .onSnapshot(snap => {
      document.getElementById('commentCount').textContent = snap.size;
      if (snap.empty) {
        list.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-muted)">No comments yet. Start the discussion!</div>';
        return;
      }
      list.innerHTML = snap.docs.map(doc => renderComment({ id: doc.id, ...doc.data() })).join('');
    });
}

function renderComment(c) {
  const [c1,c2] = nameToGradient(c.authorName || '');
  const initials = getInitials(c.authorName || 'U');
  return `
  <div class="comment ${c.parentId ? 'reply' : ''}">
    <div class="comment-avatar" style="background:linear-gradient(135deg,${c1},${c2})">${initials}</div>
    <div class="comment-body">
      <div class="comment-header">
        <span class="comment-author">${escHtml(c.authorName || 'Anonymous')}</span>
        <span class="comment-time">${timeAgo(c.createdAt)}</span>
      </div>
      <div class="comment-text">${escHtml(c.text)}</div>
      <div class="comment-actions">
        <button class="comment-action-btn" onclick="replyToComment('${c.id}','${escHtml(c.authorName)}')">
          <i class="fas fa-reply"></i> Reply
        </button>
      </div>
    </div>
  </div>`;
}

async function postComment(parentId = null) {
  const user = window.currentUserData;
  if (!user) { showToast('Login to comment', 'error'); return; }
  const inp = document.getElementById('commentInput');
  const text = inp.value.trim();
  if (!text) return;
  
  try {
    await db.collection('notes').doc(currentNoteId).collection('comments').add({
      text,
      authorUid: user.uid,
      authorName: user.displayName || user.firstName + ' ' + user.lastName,
      parentId: parentId || null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    inp.value = '';
    showToast('Comment posted!', 'success');

    // Notify note owner
    const note = allNotes.find(n => n.id === currentNoteId);
    if (note && note.uploaderUid !== user.uid) {
      db.collection('notifications').add({
        type: 'comment',
        message: `${user.displayName || user.firstName} commented on your note "${note.title}"`,
        noteId: currentNoteId,
        targetUid: note.uploaderUid,
        from: user.uid,
        read: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  } catch (e) { showToast('Could not post comment', 'error'); }
}

function replyToComment(commentId, authorName) {
  const inp = document.getElementById('commentInput');
  inp.value = `@${authorName} `;
  inp.focus();
}

// ===== GROUPS =====
async function loadGroups() {
  const user = window.currentUserData;
  const grid = document.getElementById('groupsGrid');
  if (!grid || !user) return;

  try {
    // No orderBy — sort client-side to avoid composite index
    const snap = await db.collection('groups')
      .where('members', 'array-contains', user.uid).get();

    if (snap.empty) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px">
        <div class="empty-state-icon">👥</div>
        <h3>No groups yet</h3>
        <p style="color:var(--text-secondary)">Create a group or ask a friend to invite you!</p>
      </div>`;
      return;
    }
    grid.innerHTML = snap.docs.map(doc => renderGroupCard({ id: doc.id, ...doc.data() })).join('');
  } catch (e) {
    grid.innerHTML = '<div style="grid-column:1/-1;padding:40px;text-align:center;color:var(--text-muted)">Could not load groups.</div>';
  }
}

function renderGroupCard(group) {
  const emojis = ['📚','🎓','💡','🔬','📝','🏫'];
  const emoji = emojis[group.name?.charCodeAt(0) % emojis.length] || '📚';
  return `
  <div class="group-card" onclick="openGroupChat('${group.id}', '${escHtml(group.name)}', '${emoji}', ${(group.members || []).length})">
    <div class="group-avatar">${emoji}</div>
    <div class="group-name">${escHtml(group.name)}</div>
    <div class="group-desc">${escHtml(group.description || 'Study group')}</div>
    <div class="group-footer">
      <span class="group-members"><i class="fas fa-users"></i> ${(group.members || []).length} members</span>
      <span style="font-size:11px;color:var(--text-muted)">${formatDate(group.createdAt)}</span>
    </div>
  </div>`;
}

let _unsubChat = null;
let currentChatGroupId = null;

function openGroupChat(groupId, groupName, emoji, memberCount) {
  currentChatGroupId = groupId;
  document.getElementById('chatGroupName').textContent = groupName;
  document.getElementById('chatGroupIcon').textContent = emoji;
  document.getElementById('chatGroupMembers').textContent = `${memberCount} members`;
  
  document.getElementById('groupChatModal').classList.add('open');
  document.body.style.overflow = 'hidden';
  
  loadGroupMessages(groupId);
}

function closeGroupChat() {
  document.getElementById('groupChatModal').classList.remove('open');
  document.body.style.overflow = '';
  if (_unsubChat) {
    _unsubChat();
    _unsubChat = null;
  }
  currentChatGroupId = null;
  clearChatImage();
}

// ===== GROUP CHAT IMAGE SHARING =====
let currentChatImage = null;


function handleChatImage(input) {
  const file = input.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Only image files are allowed in chat', 'error');
    input.value = ''; return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Image too large. Max 5MB.', 'error');
    input.value = ''; return;
  }

  currentChatImage = file;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('chatImagePreviewImg').src = e.target.result;
    document.getElementById('chatImagePreview').style.display = 'block';
  };
  reader.readAsDataURL(file);
}

function clearChatImage() {
  currentChatImage = null;
  const inp = document.getElementById('chatImageInput');
  if (inp) inp.value = '';
  const pre = document.getElementById('chatImagePreview');
  if (pre) pre.style.display = 'none';
}

async function uploadChatImage(file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('resource_type', 'image');
  formData.append('folder', 'Chat_Attachments');

  const res = await fetch(CLOUDINARY_UPLOAD_URL, { method: 'POST', body: formData });
  if (!res.ok) {
     const errorData = await res.json();
     throw new Error(errorData.error?.message || 'Image upload failed');
  }
  const data = await res.json();
  return data.secure_url;
}

function loadGroupMessages(groupId) {
  const chatMessages = document.getElementById('chatMessages');
  if (!chatMessages) return;

  if (_unsubChat) _unsubChat();

  _unsubChat = db.collection('groups').doc(groupId).collection('messages')
    .orderBy('createdAt', 'asc')
    .onSnapshot(snap => {
      // If no messages, show empty state
      if (snap.empty) {
        chatMessages.innerHTML = '<div style="text-align:center; color:var(--text-muted); padding:40px;"><div style="font-size:40px;margin-bottom:12px;">👋</div><p>No messages yet.</p><p style="font-size:12px;margin-top:8px;">Start the conversation by sending a message!</p></div>';
        return;
      }

      chatMessages.innerHTML = snap.docs.map(doc => {
        const msg = doc.data();
        const isMine = msg.senderUid === window.currentUserData.uid;
        
        return `
          <div style="display:flex; flex-direction:column; align-items: ${isMine ? 'flex-end' : 'flex-start'}; margin-bottom: 4px;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:2px; opacity: 0.7;">
              ${!isMine ? `<span style="font-size:11px; font-weight:700; color:var(--purple-light);">${escHtml(msg.senderName)}</span>` : ''}
              <span style="font-size:9px; color:var(--text-muted);">${formatDateShort(msg.createdAt)}</span>
            </div>
            <div style="max-width:85%; padding:${msg.imageUrl ? '8px' : '10px 14px'}; border-radius: ${isMine ? '14px 14px 0 14px' : '14px 14px 14px 0'}; background: ${isMine ? 'linear-gradient(135deg,var(--purple),var(--purple-light))' : 'var(--bg-card)'}; color: #fff; font-size:13.5px; position:relative; box-shadow: 0 2px 8px rgba(0,0,0,0.15); border: 1px solid rgba(255,255,255,0.05); overflow:hidden;">
              ${msg.imageUrl ? `<img src="${msg.imageUrl}" style="max-width:100%; max-height:300px; display:block; border-radius:8px; cursor:pointer;" onclick="window.open('${msg.imageUrl}','_blank')" />` : ''}
              ${msg.text ? `<div style="${msg.imageUrl ? 'margin-top:8px; padding:0 6px 4px 6px;' : ''}">${escHtml(msg.text)}</div>` : ''}
            </div>
          </div>
        `;
      }).join('');
      
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }, err => {
      console.error('Chat error:', err);
      chatMessages.innerHTML = `<div style="text-align:center; color:var(--red); padding:20px;">
        <i class="fas fa-exclamation-triangle" style="font-size:24px;margin-bottom:12px;"></i>
        <p>Could not load messages.</p>
        <p style="font-size:11px;margin-top:8px;">Make sure you are a member of this group and rules are updated.</p>
      </div>`;
    });
}

async function sendGroupMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  const user = window.currentUserData || { uid: auth.currentUser?.uid, firstName: 'User', lastName: '' };

  if (!currentChatGroupId) {
     showToast('Please select a group first', 'error');
     return;
  }
  if (!text && !currentChatImage) return;

  const btn = document.getElementById('sendMsgBtn');
  if (btn) {
    btn.disabled = true;
    const originalHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

    try {
      let imageUrl = null;
      if (currentChatImage) {
        imageUrl = await uploadChatImage(currentChatImage);
      }

      const msgData = {
        text: text || '',
        imageUrl: imageUrl || null,
        senderUid: user.uid || auth.currentUser?.uid,
        senderName: user.displayName || ((user.firstName || 'User') + ' ' + (user.lastName || '')).trim(),
        createdAt: new Date() // Use local date temporarily for stability
      };

      await db.collection('groups').doc(currentChatGroupId).collection('messages').add(msgData);
      
      input.value = '';
      clearChatImage();
      const chatMessages = document.getElementById('chatMessages');
      if (chatMessages) {
          setTimeout(() => { chatMessages.scrollTop = chatMessages.scrollHeight; }, 100);
      }
    } catch (e) {
      console.error('Group Chat Send Error:', e);
      showToast('Could not send message: ' + (e.message || 'Error occurred'), 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
}

function formatDateShort(ts) {
  if (!ts) return '';
  const date = ts.toDate ? ts.toDate() : new Date(ts);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function openCreateGroup() {
  document.getElementById('createGroupModal').classList.add('open');
}
function closeCreateGroup() {
  document.getElementById('createGroupModal').classList.remove('open');
}

async function createGroup() {
  const user = window.currentUserData;
  const name = document.getElementById('groupName').value.trim();
  const desc = document.getElementById('groupDesc').value.trim();
  if (!name) { showToast('Group name required', 'error'); return; }

  try {
    await db.collection('groups').add({
      name, description: desc,
      createdBy: user.uid,
      members: [user.uid],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    closeCreateGroup();
    document.getElementById('groupName').value = '';
    document.getElementById('groupDesc').value = '';
    showToast('Group created! 👥', 'success');
    loadGroups();
  } catch (e) { showToast('Could not create group', 'error'); }
}

// ===== NOTIFICATIONS =====
let notifications    = [];
let _unsubNotifAll   = null;
let _unsubNotifMine  = null;
let _notifAllData    = [];
let _notifMineData   = [];

function loadNotifications() {
  const user = window.currentUserData;
  if (!user?.uid) return;

  function mergeAndRender() {
    // Merge global + personal, deduplicate by id, sort by time desc
    const map = {};
    [..._notifAllData, ..._notifMineData].forEach(n => { map[n.id] = n; });
    notifications = Object.values(map)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    // Update unread badges
    const unread   = notifications.filter(n => !n.read).length;
    const dot      = document.getElementById('notifDot');
    const topDot   = document.getElementById('topbarNotifDot');
    if (dot)    { dot.style.display = unread ? '' : 'none'; dot.textContent = unread > 9 ? '9+' : unread; }
    if (topDot)   topDot.style.display = unread ? '' : 'none';

    // If notification page is open, re-render it
    const notifPage = document.getElementById('page-notifications');
    if (notifPage && notifPage.style.display !== 'none') renderNotifications();
  }

  // 1️⃣ Global upload notifications (new notes for everyone)
  if (_unsubNotifAll) _unsubNotifAll();
  _unsubNotifAll = db.collection('notifications')
    .where('targetAll', '==', true)
    .onSnapshot(snap => {
      _notifAllData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      mergeAndRender();
    }, err => console.warn('Global notif listener:', err.message));

  // 2️⃣ Personal notifications (comments on your notes, etc.)
  if (_unsubNotifMine) _unsubNotifMine();
  _unsubNotifMine = db.collection('notifications')
    .where('targetUid', '==', user.uid)
    .onSnapshot(snap => {
      _notifMineData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      mergeAndRender();
    }, err => console.warn('Personal notif listener:', err.message));
}

function renderNotifications() {
  const list = document.getElementById('notifList');
  if (!list) return;

  if (!notifications.length) {
    list.innerHTML = `
      <div style="padding:60px;text-align:center;color:var(--text-muted)">
        <div style="font-size:56px;margin-bottom:16px;opacity:.4">🔔</div>
        <p style="font-size:15px">No notifications yet.</p>
        <p style="font-size:13px;margin-top:8px">You'll be notified when new notes are uploaded or someone comments on your notes.</p>
      </div>`;
    return;
  }

  const iconMap = {
    new_upload: { icon: 'fa-upload',  bg: 'rgba(108,99,255,0.15)', color: '#a78bfa' },
    comment:    { icon: 'fa-comment', bg: 'rgba(16,185,129,0.15)',  color: '#34d399' },
    default:    { icon: 'fa-bell',    bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24' },
  };

  list.innerHTML = notifications.slice(0, 30).map(n => {
    const ic = iconMap[n.type] || iconMap.default;
    return `
    <div class="notif-item ${n.read ? '' : 'unread'}"
         onclick="openNotification('${n.id}', '${n.noteId || ''}')"
         style="cursor:pointer; display:flex; align-items:center; position:relative;">
      <div class="notif-icon" style="background:${ic.bg};color:${ic.color}">
        <i class="fas ${ic.icon}"></i>
      </div>
      <div class="notif-body" style="flex:1">
        <div class="notif-text" style="font-size:14px; color:#fff; line-height:1.4; padding-right:24px;">${escHtml(n.message || '')}</div>
        <div class="notif-time" style="display:flex;align-items:center;gap:8px; margin-top:4px; font-size:11px; opacity:0.6;">
          ${timeAgo(n.createdAt)}
          ${n.noteId ? '<span style="font-size:11px;color:var(--purple-light); font-weight:700;"><i class="fas fa-arrow-right"></i> Open note</span>' : ''}
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        ${!n.read ? '<div style="width:8px;height:8px;border-radius:50%;background:var(--purple);flex-shrink:0;"></div>' : ''}
        ${n.targetUid === auth.currentUser.uid ? `
          <button onclick="event.stopPropagation(); deleteNotification('${n.id}')" 
                  title="Delete Alert"
                  style="background:none; border:none; color:var(--text-muted); padding:8px; cursor:pointer; opacity:0; transition:0.3s; margin-right:-8px;"
                  class="notif-delete-btn">
            <i class="fas fa-trash-alt"></i>
          </button>
        ` : ''}
      </div>
    </div>`;
  }).join('');
}

async function openNotification(notifId, noteId) {
  // Mark as read
  markNotifRead(notifId);

  // If there's a linked note, open it
  if (noteId) {
    // Switch to notes page first so the modal has context
    showPage('notes');
    // Small delay to let the page switch
    setTimeout(() => openNoteModal(noteId), 150);
  }
}

let allRegisteredUsers = [];

function openInviteMember() {
  document.getElementById('inviteMemberModal').classList.add('open');
  loadRegisteredUsers();
}
function closeInviteMember() {
  document.getElementById('inviteMemberModal').classList.remove('open');
  document.getElementById('inviteEmail').value = '';
  document.getElementById('userListSearch').value = '';
}

async function loadRegisteredUsers() {
  const container = document.getElementById('registeredUsersList');
  if (!container) return;
  
  try {
    const snap = await db.collection('users').get();
    allRegisteredUsers = snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(u => u.id !== auth.currentUser.uid && u.role !== 'admin');
      
    renderUserList(allRegisteredUsers);
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div style="padding:10px; text-align:center; font-size:11px; color:var(--red)">Failed to load users</div>';
  }
}

function renderUserList(users) {
  const container = document.getElementById('registeredUsersList');
  if (!users.length) {
    container.innerHTML = '<div style="padding:24px; text-align:center; color:var(--text-muted); font-size:12px">No students found</div>';
    return;
  }
  
  container.innerHTML = users.map(u => {
    const name = u.displayName || (u.firstName + ' ' + (u.lastName || '')) || 'User';
    const [c1, c2] = nameToGradient(name);
    return `
      <div class="quick-user-item" onclick="selectInviteUser('${u.email}')" 
           style="display:flex; align-items:center; gap:10px; padding:10px; border-radius:10px; cursor:pointer; transition:0.2s; margin-bottom:2px"
           onmouseover="this.style.background='rgba(255,255,255,0.05)'" 
           onmouseout="this.style.background='transparent'">
        <div style="width:34px; height:34px; border-radius:50%; background:linear-gradient(135deg, ${c1}, ${c2}); display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:#fff; flex-shrink:0">${getInitials(name)}</div>
        <div style="flex:1; min-width:0">
          <div style="font-size:12px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">${escHtml(name)}</div>
          <div style="font-size:10px; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis">${escHtml(u.department || 'Student')}</div>
        </div>
        <i class="fas fa-plus-circle" style="font-size:14px; color:var(--purple-light); opacity:0.6"></i>
      </div>
    `;
  }).join('');
}

function filterUserList() {
  const q = document.getElementById('userListSearch').value.toLowerCase();
  const filtered = allRegisteredUsers.filter(u => {
    const name = (u.displayName || (u.firstName + ' ' + (u.lastName || '')) || '').toLowerCase();
    const email = (u.email || '').toLowerCase();
    return name.includes(q) || email.includes(q);
  });
  renderUserList(filtered);
}

function selectInviteUser(email) {
  document.getElementById('inviteEmail').value = email;
  showToast('User selected! Click Add to Group.', 'info');
}

async function inviteToGroup() {
  const email = document.getElementById('inviteEmail').value.trim().toLowerCase();
  if (!email) return;
  if (!currentChatGroupId) return;

  try {
    // 1. Find user by email (in users collection)
    const userSnap = await db.collection('users').where('email', '==', email).get();
    if (userSnap.empty) {
      showToast('No user found with this email.', 'error');
      return;
    }
    const newUser = userSnap.docs[0].data();
    const newUid = userSnap.docs[0].id;

    // 2. Load current group to check if user is already a member
    const groupRef = db.collection('groups').doc(currentChatGroupId);
    const groupDoc = await groupRef.get();
    const currentMembers = groupDoc.data().members || [];

    if (currentMembers.includes(newUid)) {
      showToast('User is already a member of this group.', 'info');
      closeInviteMember();
      return;
    }

    // 3. Update group members
    await groupRef.update({
      members: firebase.firestore.FieldValue.arrayUnion(newUid)
    });

    // 4. Send notification to the invited user
    await db.collection('notifications').add({
      type: 'group_invite',
      message: `${window.currentUserData.displayName || 'Someone'} added you to the group "${groupDoc.data().name}"`,
      targetUid: newUid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      read: false
    });

    showToast('Member added successfully! 🎉', 'success');
    closeInviteMember();
    
    // Refresh member count in header
    document.getElementById('chatGroupMembers').textContent = `${currentMembers.length + 1} members`;
    
  } catch (e) {
    console.error('Invite error:', e);
    showToast('Could not add member.', 'error');
  }
}

async function markNotifRead(notifId) {
  try {
    await db.collection('notifications').doc(notifId).update({ read: true });
  } catch (e) { /* silent */ }
}

async function markAllRead() {
  const user = auth.currentUser;
  if (!user) return;
  
  // Only target personal notifications (targetUid matches current user)
  const unreadMine = notifications.filter(n => !n.read && n.targetUid === user.uid);
  if (!unreadMine.length) { 
    showToast('Your personal notifications are all caught up! ✅', 'info'); 
    return; 
  }
  
  try {
    const batch = db.batch();
    unreadMine.forEach(n => {
      batch.update(db.collection('notifications').doc(n.id), { read: true });
    });
    await batch.commit();
    showToast('Marked all as read ✅', 'success');
  } catch (e) {
    console.error(e);
    showToast('Could not update notifications', 'error');
  }
}

async function clearAllNotifications() {
  const user = auth.currentUser;
  if (!user) return;
  
  // Only target personal notifications for deletion
  const mine = notifications.filter(n => n.targetUid === user.uid);
  if (!mine.length) {
    showToast('Your notification inbox is already empty ✨', 'info');
    return;
  }
  
  if (!confirm('Are you sure you want to permanently clear all your personal notifications? Global announcements will remain.')) return;
  
  try {
    const batch = db.batch();
    mine.forEach(n => {
      batch.delete(db.collection('notifications').doc(n.id));
    });
    await batch.commit();
    showToast('Personal notifications cleared 🗑️', 'info');
  } catch (e) {
    console.error(e);
    showToast('Error clearing notifications', 'error');
  }
}

async function deleteNotification(id) {
  try {
    await db.collection('notifications').doc(id).delete();
    // Notification will be removed automatically via the real-time listener (mergeAndRender)
  } catch (e) {
     console.error(e);
     showToast('Could not delete notification', 'error');
  }
}

// ===== PROFILE =====
async function loadProfile() {
  const user = window.currentUserData;
  if (!user) return;

  document.getElementById('profileName').textContent = user.displayName || (user.firstName + ' ' + user.lastName);
  document.getElementById('profileDeptYear').textContent = [user.department, user.year].filter(Boolean).join(' · ');
  document.getElementById('profileAvatar').textContent = getInitials(user.displayName || user.firstName || 'U');
  document.getElementById('profileUploads').textContent = user.uploads || 0;
  document.getElementById('profileDownloads').textContent = user.downloads || 0;
  document.getElementById('profileBookmarksCount').textContent = (user.bookmarks || []).length;

  // Set Profile Cover
  const coverEl = document.getElementById('profileCover');
  if (user.coverUrl) {
    coverEl.style.backgroundImage = `url('${user.coverUrl}')`;
    coverEl.style.backgroundBlendMode = 'overlay';
    coverEl.style.backgroundColor = 'rgba(0,0,0,0.3)';
  } else {
    coverEl.style.backgroundImage = '';
    coverEl.style.backgroundBlendMode = '';
    coverEl.style.backgroundColor = '';
  }

  document.getElementById('editFirst').value = user.firstName || '';
  document.getElementById('editLast').value = user.lastName || '';
  document.getElementById('editDept').value = user.department || '';
  document.getElementById('editYear').value = user.year || '';

  // My uploads
  const snap = await db.collection('notes').where('uploaderUid', '==', user.uid).orderBy('createdAt', 'desc').get().catch(() => null);
  const grid = document.getElementById('myUploadsGrid');
  if (snap && !snap.empty) {
    grid.innerHTML = snap.docs.map(d => renderNoteCardSmall({ id: d.id, ...d.data() })).join('');
  } else {
    grid.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted)">No uploads yet.</div>';
  }
}

async function uploadCover(input) {
  const file = input.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please select an image file', 'error');
    return;
  }

  const user = window.currentUserData;
  if (!user?.uid) return;

  // Use a more reliable way to find the button
  const btn = document.querySelector('button[onclick*="coverInput"]');
  const originalText = btn ? btn.innerHTML : 'Change Cover';
  if (btn) {
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
    btn.disabled = true;
  }

  try {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData
    });
    
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error?.message || 'Upload failed');
    }

    const data = await res.json();
    if (!data.secure_url) throw new Error('No image URL returned');

    // Save to Firestore (using .set with merge to avoid "document not found" errors)
    await db.collection('users').doc(user.uid).set({
      coverUrl: data.secure_url
    }, { merge: true });

    // Update local state
    window.currentUserData.coverUrl = data.secure_url;
    const coverEl = document.getElementById('profileCover');
    if (coverEl) {
      coverEl.style.backgroundImage = `url('${data.secure_url}')`;
      coverEl.style.backgroundBlendMode = 'overlay';
      coverEl.style.backgroundColor = 'rgba(0,0,0,0.3)';
    }

    showToast('Cover photo updated! 🖼️', 'success');
  } catch (e) {
    console.error('Cover upload error:', e);
    showToast('Upload failed: ' + e.message, 'error');
  } finally {
    if (btn) {
      btn.innerHTML = originalText;
      btn.disabled = false;
    }
    input.value = '';
  }
}

async function saveProfile() {
  const user = window.currentUserData;

  if (!user || !user.uid) {
    showToast('You are not logged in. Please login again.', 'error');
    return;
  }

  const firstName  = document.getElementById('editFirst').value.trim();
  const lastName   = document.getElementById('editLast').value.trim();
  const department = document.getElementById('editDept').value;
  const year       = document.getElementById('editYear').value;

  if (!firstName) {
    showToast('First name cannot be empty', 'error');
    return;
  }

  const displayName = (firstName + ' ' + lastName).trim();

  try {
    // ✅ .set() with merge:true — creates doc if missing, updates if exists
    await db.collection('users').doc(user.uid).set({
      uid: user.uid,
      firstName,
      lastName,
      displayName,
      department,
      year,
      email: firebase.auth().currentUser?.email || user.email || '',
      role:  user.role || 'student',
      uploads:   user.uploads   || 0,
      downloads: user.downloads || 0,
      bookmarks: user.bookmarks || [],
    }, { merge: true });

    // Update Firebase Auth display name
    try {
      const currentUser = firebase.auth().currentUser;
      if (currentUser) await currentUser.updateProfile({ displayName });
    } catch (authErr) {
      console.warn('Auth displayName update skipped:', authErr.message);
    }

    // Update local cache
    window.currentUserData = { ...user, firstName, lastName, displayName, department, year };
    setupSidebar();
    loadProfile();
    showToast('Profile updated! ✅', 'success');

  } catch (e) {
    console.error('saveProfile error:', e);
    showToast('Could not save profile: ' + (e.message || 'Unknown error'), 'error');
  }
}

// ===== HELPERS =====
function animateCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!target || target === 0) { el.textContent = 0; return; }
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 40));
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = current;
    if (current >= target) clearInterval(timer);
  }, 30);
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function updateDashboardHeader() {
  const hr = new Date().getHours();
  let greet = "Good night!";
  let emoji = "🌙";
  
  if (hr >= 5 && hr < 12)  { greet = "Good morning!";   emoji = "🌅"; }
  else if (hr >= 12 && hr < 17) { greet = "Good afternoon!"; emoji = "🌤️"; }
  else if (hr >= 17 && hr < 21) { greet = "Good evening!";   emoji = "🌆"; }
  else { greet = "Good night!"; emoji = "💤"; }
  
  const greetingTextEl = document.getElementById('greetingText');
  const greetingEmojiEl = document.getElementById('greetingEmoji');
  if (greetingTextEl) greetingTextEl.textContent = greet;
  if (greetingEmojiEl) greetingEmojiEl.textContent = emoji;
  
  const now = new Date();
  const day = now.toLocaleDateString('en-US', { weekday: 'long' });
  const date = now.toLocaleDateString('en-US', { day: 'numeric', month: 'long' });
  
  const headerDayEl = document.getElementById('headerDay');
  const headerDateEl = document.getElementById('headerDate');
  if (headerDayEl) headerDayEl.textContent = day;
  if (headerDateEl) headerDateEl.textContent = date;
}

// ===== FEEDBACK LOGIC =====
function setFeedbackRating(val) {
  document.getElementById('feedbackRatingVal').value = val;
  const stars = document.getElementById('feedbackRatingStars').children;
  for (let i = 0; i < stars.length; i++) {
    stars[i].style.color = (i < val) ? '#fbbf24' : 'rgba(255,255,255,0.1)';
  }
}

function hoverFeedbackRating(val) {
  const currentVal = parseInt(document.getElementById('feedbackRatingVal').value);
  const displayVal = val > 0 ? val : currentVal;
  const stars = document.getElementById('feedbackRatingStars').children;
  for (let i = 0; i < stars.length; i++) {
    stars[i].style.color = (i < displayVal) ? '#fbbf24' : 'rgba(255,255,255,0.1)';
  }
}

async function submitFeedback(e) {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return;

  const rating = parseInt(document.getElementById('feedbackRatingVal').value);
  const category = document.getElementById('feedbackCategory').value;
  const text = document.getElementById('feedbackText').value;

  if (rating === 0) {
    showToast('Please select a rating! ⭐', 'info');
    return;
  }

  const btn = document.getElementById('feedbackSubmitBtn');
  btn.disabled = true;
  btn.innerHTML = 'Sending... <i class="fas fa-spinner fa-spin"></i>';

  try {
    await db.collection('feedback').add({
      userId: user.uid,
      userName: window.currentUserData?.displayName || 'Student',
      userEmail: user.email,
      rating,
      category,
      text,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    showToast('Feedback submitted! Thank you ❤️', 'success');
    document.getElementById('feedbackForm').reset();
    setFeedbackRating(0);
    showPage('dashboard');
  } catch (err) {
    console.error(err);
    showToast('Could not send feedback.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Submit Feedback</span> <i class="fas fa-paper-plane"></i>';
  }
}

// ===== REPORTING LOGIC =====
function openReportModal(fromNote = false) {
  if (!fromNote) currentNoteId = null; // Clear if general
  document.getElementById('reportModal').classList.add('open');
}

function closeReportModal() {
  document.getElementById('reportModal').classList.remove('open');
}

async function submitGeneralReport() {
  const user = auth.currentUser;
  if (!user) { showToast('Please login to report', 'error'); return; }

  const reason = document.getElementById('reportReason').value;
  const details = document.getElementById('reportDetails').value.trim();
  
  const reportData = {
    reportedBy: user.uid,
    reportedByName: window.currentUserData?.displayName || 'Student',
    reason,
    details,
    status: 'pending',
    adminReply: '',
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  };

  // If reporting a specific note
  if (currentNoteId) {
    reportData.noteId = currentNoteId;
    reportData.noteTitle = document.getElementById('modalTitle').textContent;
  } else {
    reportData.noteTitle = 'General Platform Issue';
  }

  try {
    const reportRef = await db.collection('reports').add(reportData);
    
    showToast('Report submitted! Admins will check it. 🚩', 'info');
    closeReportModal();
    if (currentNoteId) closeNoteModal();
    
    // Reset
    document.getElementById('reportDetails').value = '';
    
    // Refresh if on reports page
    loadMyReports();
  } catch (err) {
    console.error('Report error:', err);
    showToast('Error submitting report.', 'error');
  }
}

async function loadMyReports() {
  const container = document.getElementById('myReportsList');
  if (!container) return;
  
  const user = auth.currentUser;
  if (!user) return;

  try {
    const snap = await db.collection('reports')
      .where('reportedBy', '==', user.uid)
      .get();
      
    if (snap.empty) {
      container.innerHTML = `
        <div style="padding:80px 48px; text-align:center; color:var(--text-muted)">
          <div style="font-size:48px; margin-bottom:16px; opacity:0.3">🎉</div>
          <h3>All Good!</h3>
          <p>You haven't reported any content yet.</p>
        </div>`;
      return;
    }
    
    // Manual sort by createdAt if needed (since it's a composite index issue sometimes)
    const reports = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Reported Note</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Admin Reply</th>
          </tr>
        </thead>
        <tbody>
          ${reports.map(r => {
            const isResolved = (r.status || 'pending') === 'resolved';
            const statusColor = isResolved ? '#34d399' : '#fbbf24';
            const statusBg = isResolved ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)';
            
            return `
              <tr>
                <td>
                  <div style="font-weight:700; color:#fff">${escHtml(r.noteTitle || 'Unknown Note')}</div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px">${formatDate(r.createdAt)}</div>
                </td>
                <td style="color:#f87171; font-weight:600">${escHtml(r.reason)}</td>
                <td><span class="status-badge" style="background:${statusBg}; color:${statusColor}">${r.status || 'pending'}</span></td>
                <td style="white-space:normal; min-width:300px; padding:12px 20px">
                  ${r.adminReply ? `
                    <div style="padding:14px; background:rgba(108,99,255,0.06); border-left:4px solid var(--purple); border-radius:8px; font-size:13.5px; line-height:1.6; color:var(--text-primary)">
                      <div style="font-size:10px; text-transform:uppercase; font-weight:800; color:var(--purple-light); margin-bottom:6px">Admin Response</div>
                      ${escHtml(r.adminReply)}
                    </div>` : '<span style="color:var(--text-muted); font-size:12px; font-style:italic">Pending review...</span>'}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    console.error('Load reports error:', err);
    container.innerHTML = '<div style="padding:40px; text-align:center; color:var(--red)">Failed to load your reports.</div>';
  }
}
