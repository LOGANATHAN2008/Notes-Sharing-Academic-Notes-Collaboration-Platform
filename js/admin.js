// ===== ADMIN PANEL LOGIC =====

function initPage() {
  const user = window.currentUserData;
  if (!user || user.role !== 'admin') {
    window.location.href = 'dashboard.html';
    return;
  }
  document.getElementById('adminName').textContent = user.displayName || 'Admin';
  loadAdminOverview();
}

// ===== TAB NAVIGATION =====
function showAdminTab(tab) {
  ['overview','uploads','users','reports','feedback','groups'].forEach(t => {
    const el = document.getElementById(`admin-${t}`);
    if (el) el.style.display = t === tab ? '' : 'none';
  });
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
  
  // Highlighting correct nav link
  const navIdMap = {
    overview: null, // Sidebar overview is default
    reports: 'nav-reports',
    feedback: 'nav-feedback',
    groups: 'nav-groups'
  };

  if (tab === 'overview') loadAdminOverview();
  if (tab === 'reports') loadAdminReports();
  if (tab === 'uploads') loadAdminUploads('all');
  if (tab === 'users') loadAdminUsers();
  if (tab === 'feedback') loadAdminFeedback();
  if (tab === 'groups') loadAdminGroups();
}

// ===== OVERVIEW =====
async function loadAdminOverview() {
  try {
    const [usersSnap, notesSnap, pendingSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('notes').get(),
      db.collection('notes').where('status', '==', 'pending').get()
    ]);

    document.getElementById('totalUsers').textContent = usersSnap.size;
    document.getElementById('totalNotes').textContent = notesSnap.size;
    document.getElementById('pendingNotes').textContent = pendingSnap.size;

    const totalDownloads = notesSnap.docs.reduce((sum, d) => sum + (d.data().downloads || 0), 0);
    document.getElementById('totalDownloads').textContent = totalDownloads.toLocaleString();

    // Pending list
    renderAdminPendingList(pendingSnap.docs.map(d => ({ id: d.id, ...d.data() })));

    // Recent users
    const recentUsers = usersSnap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0))
      .slice(0,5);
    renderAdminRecentUsers(recentUsers);
  } catch (e) {
    console.error('Admin overview error:', e);
  }
}

function renderAdminPendingList(notes) {
  const container = document.getElementById('adminPendingList');
  if (!container) return;
  if (!notes.length) {
    container.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted)">✅ No pending uploads!</div>';
    return;
  }
  container.innerHTML = notes.slice(0,5).map(n => `
    <div style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(n.title)}</div>
        <div style="font-size:11px;color:var(--text-muted)">${escHtml(n.uploaderName || '')} · ${formatDate(n.createdAt)}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0">
        <button class="btn btn-sm" style="background:rgba(16,185,129,0.15);color:#34d399;border:1px solid rgba(16,185,129,0.25)" onclick="approveNote('${n.id}')">✓ Approve</button>
        <button class="btn btn-sm" style="background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.25)" onclick="rejectNote('${n.id}')">✗ Reject</button>
      </div>
    </div>`).join('');
}

function renderAdminRecentUsers(users) {
  const container = document.getElementById('adminRecentUsers');
  if (!container) return;
  container.innerHTML = users.map(u => `
    <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px">
      <div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#6c63ff,#a78bfa);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;flex-shrink:0">${getInitials(u.displayName || u.firstName || 'U')}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600">${escHtml(u.displayName || (u.firstName + ' ' + u.lastName) || 'Unknown')}</div>
        <div style="font-size:11px;color:var(--text-muted)">${escHtml(u.department || '')} · ${formatDate(u.createdAt)}</div>
      </div>
    </div>`).join('');
}

// ===== MANAGE UPLOADS =====
let allAdminNotes = [];

async function loadAdminUploads(statusFilter = 'all') {
  try {
    let query = db.collection('notes').orderBy('createdAt', 'desc');
    if (statusFilter !== 'all') query = query.where('status', '==', statusFilter);
    const snap = await query.get();
    allAdminNotes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderUploadsTable(allAdminNotes);
  } catch (e) {
    console.error('Load uploads error:', e);
  }
}

function filterAdminNotes(status) {
  document.querySelectorAll('.admin-nav-tab').forEach(el => el.classList.remove('active'));
  event?.currentTarget?.classList.add('active');
  
  const filtered = status === 'all' ? allAdminNotes : allAdminNotes.filter(n => n.status === status);
  renderUploadsTable(filtered);
}

function renderUploadsTable(notes) {
  const tbody = document.getElementById('uploadsTableBody');
  if (!tbody) return;
  if (!notes.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No notes found.</td></tr>';
    return;
  }
  tbody.innerHTML = notes.map(n => `
    <tr>
      <td>
        <div style="font-weight:600;font-size:13px">${escHtml(n.title)}</div>
        <div style="font-size:11px;color:var(--text-muted)">${escHtml(n.subject || '')}</div>
      </td>
      <td style="font-size:13px">${escHtml(n.uploaderName || 'Unknown')}</td>
      <td style="font-size:13px">${escHtml(n.subject || '—')}</td>
      <td style="font-size:12px;color:var(--text-muted)">${formatDate(n.createdAt)}</td>
      <td style="font-size:13px">${n.downloads || 0}</td>
      <td>
        <span class="status-badge status-${n.status || 'pending'}">${n.status || 'pending'}</span>
      </td>
      <td>
        <div style="display:flex;gap:6px">
          ${n.status !== 'approved' ? `<button class="btn btn-sm" style="background:rgba(16,185,129,0.15);color:#34d399;border:1px solid rgba(16,185,129,0.25)" onclick="approveNote('${n.id}')">Approve</button>` : ''}
          ${n.status !== 'rejected' ? `<button class="btn btn-sm" style="background:rgba(245,158,11,0.15);color:#fbbf24;border:1px solid rgba(245,158,11,0.25)" onclick="rejectNote('${n.id}')">Reject</button>` : ''}
          <button class="btn btn-sm" style="background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.25)" onclick="deleteNote('${n.id}')">Delete</button>
        </div>
      </td>
    </tr>`).join('');
}

async function approveNote(noteId) {
  try {
    await db.collection('notes').doc(noteId).update({ status: 'approved' });
    const idx = allAdminNotes.findIndex(n => n.id === noteId);
    if (idx !== -1) allAdminNotes[idx].status = 'approved';
    showToast('Note approved ✅', 'success');
    renderUploadsTable(allAdminNotes);
    loadAdminOverview();
  } catch { showToast('Could not approve note', 'error'); }
}

async function rejectNote(noteId) {
  try {
    await db.collection('notes').doc(noteId).update({ status: 'rejected' });
    const idx = allAdminNotes.findIndex(n => n.id === noteId);
    if (idx !== -1) allAdminNotes[idx].status = 'rejected';
    showToast('Note rejected', 'info');
    renderUploadsTable(allAdminNotes);
    loadAdminOverview();
  } catch { showToast('Could not reject note', 'error'); }
}

async function deleteNote(noteId) {
  if (!confirm('Are you sure you want to permanently delete this note?')) return;
  try {
    await db.collection('notes').doc(noteId).delete();
    allAdminNotes = allAdminNotes.filter(n => n.id !== noteId);
    showToast('Note deleted', 'info');
    renderUploadsTable(allAdminNotes);
    loadAdminOverview();
  } catch { showToast('Could not delete note', 'error'); }
}

// ===== MANAGE USERS =====
async function loadAdminUsers() {
  try {
    const snap = await db.collection('users').orderBy('createdAt', 'desc').get();
    const users = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderUsersTable(users);
  } catch (e) {
    console.error('Load users error:', e);
  }
}

function renderUsersTable(users) {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted)">No users found.</td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:12px;white-space:nowrap;">
          <div style="width:36px;height:36px;border-radius:12px;background:linear-gradient(135deg,#6c63ff,#a78bfa);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff;flex-shrink:0;box-shadow:0 4px 10px rgba(108,99,255,0.2)">${getInitials(u.displayName || u.firstName || 'U')}</div>
          <span style="font-weight:700;font-size:14px;color:#fff;white-space:nowrap">${escHtml(u.displayName || (u.firstName + ' ' + u.lastName) || 'Unknown')}</span>
        </div>
      </td>
      <td style="font-size:13px;color:rgba(255,255,255,0.6)">${escHtml(u.email || '')}</td>
      <td style="font-size:13px;font-weight:500">${escHtml(u.department || '—')}</td>
      <td style="font-size:13px;font-weight:500">${escHtml(u.year || '—')}</td>
      <td style="font-size:13px;text-align:center">${u.uploads || 0}</td>
      <td style="font-size:12px;color:var(--text-muted)">${formatDate(u.createdAt)}</td>
      <td style="min-width:180px">
        ${u.role !== 'admin' ? `
          <div style="display:flex;gap:8px;white-space:nowrap">
            <button class="btn btn-sm" style="background:rgba(108,99,255,0.1);color:#a78bfa;border:1px solid rgba(108,99,255,0.2);padding:6px 12px" onclick="makeAdmin('${u.id}')">Make Admin</button>
            <button class="btn btn-sm" style="background:rgba(239,68,68,0.1);color:#f87171;border:1px solid rgba(239,68,68,0.2);padding:6px 12px" onclick="banUser('${u.id}')">Ban</button>
          </div>` : `<span class="badge" style="background:rgba(108,99,255,0.2);color:#a78bfa;border:1px solid rgba(108,99,255,0.3);padding:4px 12px">ADMIN</span>`}
      </td>
    </tr>`).join('');
}

async function makeAdmin(uid) {
  if (!confirm('Make this user an admin?')) return;
  try {
    await db.collection('users').doc(uid).update({ role: 'admin' });
    showToast('User is now an admin ✅', 'success');
    loadAdminUsers();
  } catch { showToast('Could not update user role', 'error'); }
}

async function banUser(uid) {
  if (!confirm('Are you sure you want to ban this user? Their notes will remain.')) return;
  try {
    await db.collection('users').doc(uid).update({ banned: true });
    showToast('User banned', 'info');
    loadAdminUsers();
  } catch { showToast('Could not ban user', 'error'); }
}

// Helpers
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0,2);
}

// ===== FEEDBACK =====
async function loadAdminFeedback() {
  const container = document.getElementById('feedbackTableBody');
  if (!container) return;
  container.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted)">Loading feedback...</td></tr>';
  
  try {
    const snap = await db.collection('feedback').orderBy('createdAt', 'desc').get();
    if (snap.empty) {
      container.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted)">No feedback received yet.</td></tr>';
      return;
    }
    
    container.innerHTML = snap.docs.map(doc => {
      const f = doc.data();
      let starHtml = '';
      for (let i = 0; i < 5; i++) {
        starHtml += `<i class="fas fa-star" style="color:${i < (f.rating || 0) ? '#fbbf24' : 'rgba(255,255,255,0.1)'};font-size:12px;margin-right:2px"></i>`;
      }
      
      return `
        <tr>
          <td style="white-space:nowrap">
            <div style="font-weight:600;font-size:13px">${escHtml(f.userName || 'Student')}</div>
            <div style="font-size:11px;color:var(--text-muted)">${escHtml(f.userEmail || '')}</div>
          </td>
          <td><span class="status-badge" style="background:rgba(108,99,255,0.12);color:#a78bfa;font-size:10px">${escHtml(f.category)}</span></td>
          <td style="white-space:nowrap">${starHtml}</td>
          <td style="white-space:normal;min-width:300px;line-height:1.6;font-size:13px;padding:16px 24px">${escHtml(f.text)}</td>
          <td style="font-size:11px;color:var(--text-muted)">${formatDate(f.createdAt)}</td>
          <td>
            <button class="btn btn-sm" onclick="deleteFeedback('${doc.id}')" style="background:rgba(239,68,68,0.1);color:#f87171;border:1px solid rgba(239,68,68,0.2)">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    console.error('Load feedback error:', e);
    container.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:32px;color:#f87171">Error loading feedback.</td></tr>';
  }
}

// ===== REPORTS =====
let currentReplyingReportId = null;

async function loadAdminReports() {
  const container = document.getElementById('reportsTableBody');
  if (!container) return;
  container.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted)">Loading reports...</td></tr>';
  
  try {
    const snap = await db.collection('reports').orderBy('createdAt', 'desc').get();
    if (snap.empty) {
      container.innerHTML = '<tr><td colspan="5" style="padding:48px;text-align:center;color:var(--text-muted)"><h3>No reports yet! 🎉</h3></td></tr>';
      return;
    }
    
    container.innerHTML = snap.docs.map(doc => {
      const r = doc.data();
      const statusClass = (r.status || 'pending') === 'pending' ? 'status-pending' : 'status-approved';
      return `
        <tr>
          <td>
            <div style="font-weight:600;font-size:13px">${escHtml(r.noteTitle || 'Unknown Note')}</div>
            <div style="font-size:11px;color:var(--text-muted)">ID: ${doc.id}</div>
          </td>
          <td>
            <span style="font-size:12px;font-weight:600;color:#f87171">${escHtml(r.reason)}</span>
            <div style="font-size:11px;color:var(--text-muted);white-space:normal;max-width:200px">${escHtml(r.details || '')}</div>
          </td>
          <td>
            <div style="font-weight:600;font-size:13px">${escHtml(r.reportedByName || 'Student')}</div>
            <div style="font-size:11px;color:var(--text-muted)">${formatDate(r.createdAt)}</div>
          </td>
          <td><span class="status-badge ${statusClass}">${r.status || 'pending'}</span></td>
          <td>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" onclick="openReplyModal('${doc.id}', '${escHtml(r.reportedByName || 'Student')}', '${escHtml(r.reason)}')" style="background:rgba(108,99,255,0.1);color:#a78bfa;border:1px solid rgba(108,99,255,0.2)">
                <i class="fas fa-reply"></i> Reply
              </button>
              <button class="btn btn-sm" onclick="deleteReport('${doc.id}')" style="background:rgba(239,68,68,0.1);color:#f87171;border:1px solid rgba(239,68,68,0.2)">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    console.error('Load reports error:', e);
  }
}

function openReplyModal(reportId, name, reason) {
  currentReplyingReportId = reportId;
  document.getElementById('replyToInfo').innerHTML = `<strong>Replying to:</strong> ${name}<br><strong>Reason:</strong> ${reason}`;
  document.getElementById('reportReplyModal').classList.add('open');
}

function closeReplyModal() {
  document.getElementById('reportReplyModal').classList.remove('open');
  document.getElementById('adminReplyText').value = '';
}

async function sendReportReply() {
  const reply = document.getElementById('adminReplyText').value.trim();
  if (!reply || !currentReplyingReportId) return;

  const btn = document.getElementById('sendReplyBtn');
  btn.disabled = true;
  btn.textContent = 'Sending...';

  try {
    const reportRef = db.collection('reports').doc(currentReplyingReportId);
    await reportRef.update({
      adminReply: reply,
      status: 'resolved',
      repliedAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    showToast('Reply sent and report resolved! ✅', 'success');
    closeReplyModal();
    loadAdminReports();
  } catch (e) {
    console.error('Reply error:', e);
    showToast('Error sending reply.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send Reply';
  }
}

async function deleteReport(id) {
  if (!confirm('Permanently delete this report record?')) return;
  try {
    await db.collection('reports').doc(id).delete();
    showToast('Report deleted', 'info');
    loadAdminReports();
  } catch (e) { console.error(e); }
}

async function deleteFeedback(id) {
  if (!confirm('Permanently delete this feedback?')) return;
  try {
    await db.collection('feedback').doc(id).delete();
    showToast('Feedback deleted', 'info');
    loadAdminFeedback();
  } catch (e) { console.error(e); }
}

// ===== STUDENT ENROLLMENT =====
function openAddUserModal() { document.getElementById('addUserModal').classList.add('open'); }
function closeAddUserModal() { document.getElementById('addUserModal').classList.remove('open'); document.getElementById('manualUserForm').reset(); }
function openBulkUploadModal() { document.getElementById('bulkUploadModal').classList.add('open'); }
function closeBulkUploadModal() { document.getElementById('bulkUploadModal').classList.remove('open'); document.getElementById('selectedFileName').textContent = ''; document.getElementById('bulkUploadBtn').disabled = true;}

async function handleManualAdd(e) {
  e.preventDefault();
  const firstName = document.getElementById('addFirstName').value.trim();
  const lastName = document.getElementById('addLastName').value.trim();
  const email = document.getElementById('addEmail').value.trim();
  const dept = document.getElementById('addDept').value;
  const year = document.getElementById('addYear').value;
  const password = document.getElementById('addPassword').value;

  const btn = document.getElementById('manualAddBtn');
  btn.disabled = true;
  btn.textContent = 'Enrolling Student...';

  try {
    // 1. Initialize secondary app to avoid logging out admin
    const secondaryApp = firebase.initializeApp(firebaseConfig, "EnrollApp");
    const secondaryAuth = secondaryApp.auth();
    
    // 2. Create Auth User
    const userCredential = await secondaryAuth.createUserWithEmailAndPassword(email, password);
    const uid = userCredential.user.uid;
    
    // 3. Create Firestore Document
    await db.collection('users').doc(uid).set({
      firstName,
      lastName,
      displayName: firstName + ' ' + lastName,
      email,
      department: dept,
      year: year,
      role: 'student',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      uploads: 0
    });

    await secondaryAuth.signOut();
    await secondaryApp.delete();

    showToast(`Success! ${firstName} has been enrolled. 🎉`, 'success');
    closeAddUserModal();
    loadAdminUsers();
  } catch (err) {
    console.error(err);
    showToast('Enrollment failed: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Student Account';
  }
}

let bulkData = [];
function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  document.getElementById('selectedFileName').textContent = 'Selected: ' + file.name;
  
  const reader = new FileReader();
  reader.onload = (event) => {
    const text = event.target.result;
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length < 2) return;

    // header: first_name, last_name, department, year, email, password
    const headers = lines[0].toLowerCase().split(',').map(h => h.trim());
    
    bulkData = lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.trim());
      const obj = {};
      headers.forEach((h, i) => obj[h] = values[i]);
      return obj;
    });

    const uploadBtn = document.getElementById('bulkUploadBtn');
    uploadBtn.disabled = bulkData.length === 0;
    uploadBtn.textContent = `Upload ${bulkData.length} Students`;
  };
  reader.readAsText(file);
}

async function processBulkUpload() {
  const btn = document.getElementById('bulkUploadBtn');
  btn.disabled = true;
  btn.textContent = 'Processing Cohort...';

  let success = 0;
  let fail = 0;

  // For security and session maintenance, we use a distinct app instance
  const bulkApp = firebase.initializeApp(firebaseConfig, "BulkEnrollApp");
  const bulkAuth = bulkApp.auth();

  for (const user of bulkData) {
    try {
      if (!user.email || !user.password) continue;
      
      const cred = await bulkAuth.createUserWithEmailAndPassword(user.email, user.password);
      const uid = cred.user.uid;
      
      await db.collection('users').doc(uid).set({
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        displayName: (user.first_name || '') + ' ' + (user.last_name || ''),
        email: user.email,
        department: user.department || 'General',
        year: user.year || '1st Year',
        role: 'student',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        uploads: 0
      });
      
      await bulkAuth.signOut();
      success++;
    } catch (e) {
      console.error('Bulk individual fail:', e);
      fail++;
    }
  }

  await bulkApp.delete();
  showToast(`Bulk upload complete! Success: ${success}, Failed: ${fail}`, success > 0 ? 'success' : 'error');
  closeBulkUploadModal();
  loadAdminUsers();
}

function downloadSampleCSV() {
  const csvContent = "first_name,last_name,department,year,email,password\nNimal,Rajan,CSE,2nd Year,nimal@example.com,Nimal@123\nSiva,Kumar,ECE,3rd Year,siva@example.com,Siva@123\nPriya,Dharshini,IT,1st Year,priya@example.com,Priya@123";
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", "Notes Sharing _Students_Template.csv");
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ===== GROUPS MONITORING =====
async function loadAdminGroups() {
  const container = document.getElementById('adminGroupsGrid');
  if (!container) return;
  
  try {
    const snap = await db.collection('groups').get();
    if (snap.empty) {
      container.innerHTML = '<div style="padding:100px 48px; text-align:center; color:var(--text-muted); grid-column:1/-1;">No study groups found.</div>';
      return;
    }
    
    container.innerHTML = snap.docs.map(doc => {
      const g = doc.data();
      return `
        <div class="glass-card group-card" style="padding:28px; display:flex; flex-direction:column; gap:16px; border:1px solid rgba(255,255,255,0.06);">
          <div style="display:flex; align-items:center; gap:20px;">
            <div style="width:56px; height:56px; border-radius:16px; background:linear-gradient(135deg,var(--purple),#8b5cf6); display:flex; align-items:center; justify-content:center; font-size:28px; box-shadow:0 10px 20px rgba(108,99,255,0.2)">📚</div>
            <div style="flex:1">
              <h3 style="margin:0; font-size:18px; color:#fff; font-weight:800; letter-spacing:-0.5px">${escHtml(g.name)}</h3>
              <p style="margin:0; font-size:12px; color:var(--text-muted); font-weight:600">${g.members?.length || 0} Members · ${g.isPublic ? 'Public' : 'Private'}</p>
            </div>
          </div>
          <div style="font-size:13.5px; color:#cbd5e1; line-height:1.6; height:44px; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;">${escHtml(g.description || 'No description provided.')}</div>
          <div style="margin-top:auto; padding-top:16px; border-top:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center;">
             <span style="font-size:11px; color:var(--text-muted); font-weight:500">Created ${formatDate(g.createdAt)}</span>
             <button class="btn btn-purple btn-sm" onclick="monitorGroup('${doc.id}', '${escHtml(g.name)}')">
               <i class="fas fa-eye"></i> Monitor Chat
             </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    console.error(e);
    container.innerHTML = '<p style="color:var(--red); padding:40px; text-align:center;">Error loading groups.</p>';
  }
}

let _monitorUnsub = null;
function monitorGroup(id, name) {
  document.getElementById('monitorChatName').textContent = name;
  document.getElementById('monitorChatModal').classList.add('open');
  const container = document.getElementById('monitorChatMessages');
  container.innerHTML = '<div style="text-align:center; padding:60px; color:var(--text-muted)"><div class="spinner" style="margin:0 auto 16px"></div>Syncing with group history...</div>';
  
  if (_monitorUnsub) _monitorUnsub();
  
  _monitorUnsub = db.collection('groups').doc(id).collection('messages')
    .orderBy('createdAt', 'asc')
    .onSnapshot(snap => {
      if (snap.empty) {
        container.innerHTML = '<div style="text-align:center; padding:80px; color:var(--text-muted)"><div style="font-size:48px; margin-bottom:16px; opacity:0.3">🙊</div><h3>Silence...</h3><p>No messages have been sent in this group yet.</p></div>';
        return;
      }
      container.innerHTML = snap.docs.map(doc => {
        const m = doc.data();
        return `
          <div style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center; padding:0 4px">
               <span style="font-size:11.5px; font-weight:800; color:var(--purple-light); letter-spacing:0.2px">${escHtml(m.senderName)}</span>
               <span style="font-size:10px; color:var(--text-muted); font-weight:500">${formatDate(m.createdAt)}</span>
            </div>
            <div style="padding:12px 18px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.06); border-radius:4px 16px 16px 16px; font-size:14px; color:var(--text-primary); max-width:92%; line-height:1.5">
               ${escHtml(m.text)}
            </div>
          </div>
        `;
      }).join('');
      container.scrollTop = container.scrollHeight;
    });
}

function closeMonitorChat() {
  document.getElementById('monitorChatModal').classList.remove('open');
  if (_monitorUnsub) _monitorUnsub();
  _monitorUnsub = null;
}
