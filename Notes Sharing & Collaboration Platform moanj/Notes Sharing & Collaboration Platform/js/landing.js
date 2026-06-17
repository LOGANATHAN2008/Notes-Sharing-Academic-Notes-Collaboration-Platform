// ===== LANDING PAGE SCRIPTS =====
// (Using db from firebase-config.js)

// Real-time stats listeners
let _unsubNotes = null;
let _unsubUsers = null;

function setupRealtimeStats() {
  if (_unsubNotes) _unsubNotes();
  if (_unsubUsers) _unsubUsers();

  // Listen for User Count
  _unsubUsers = db.collection('users').onSnapshot(snap => {
    const count = snap.size || 0;
    const el = document.getElementById('statUserCount');
    if (el) { el.dataset.target = count; animateCounter(el); }
    
    const heroEl = document.getElementById('heroStatStudents');
    if (heroEl) { heroEl.dataset.target = count; animateCounter(heroEl); }
  }, err => console.warn("Users sync error:", err));

  // Listen for Notes & Derivatives
  _unsubNotes = db.collection('notes').onSnapshot(snap => {
    const noteCount = snap.size || 0;
    let totalDownloads = 0;
    let totalRating = 0;
    let ratingCount = 0;
    const subjects = new Set();
    
    snap.forEach(doc => {
      const data = doc.data();
      totalDownloads += (data.downloads || 0);
      if (data.avgRating) {
        totalRating += data.avgRating;
        ratingCount++;
      }
      if (data.subject) subjects.add(data.subject);
    });
    
    const avgRating = ratingCount > 0 ? (totalRating / ratingCount) : 4.8;

    // Update Section Stats
    const elNotes = document.getElementById('statNoteCount');
    const elDown = document.getElementById('statDownloadCount');
    const elRate = document.getElementById('statAvgRating');
    
    if (elNotes) { elNotes.dataset.target = noteCount; animateCounter(elNotes); }
    if (elDown) { elDown.dataset.target = totalDownloads; animateCounter(elDown); }
    if (elRate) { elRate.dataset.target = avgRating.toFixed(1); animateCounter(elRate); }

    // Update Hero Stats
    const hNotes = document.getElementById('heroStatNotes');
    const hSubjs = document.getElementById('heroStatSubjects');
    if (hNotes) { hNotes.dataset.target = noteCount; animateCounter(hNotes); }
    if (hSubjs) { hSubjs.dataset.target = subjects.size || 5; animateCounter(hSubjs); }

    // Update Floating Cards (immediate text for these)
    if (document.getElementById('mcUploadsVal')) document.getElementById('mcUploadsVal').textContent = `${noteCount.toLocaleString()} Total Uploads`;
    if (document.getElementById('mcDownloadsVal')) document.getElementById('mcDownloadsVal').textContent = `${totalDownloads.toLocaleString()} Downloads`;
    if (document.getElementById('mcRatingVal')) document.getElementById('mcRatingVal').textContent = `${avgRating.toFixed(1)} Avg Rating`;
    
  }, err => console.warn("Notes sync error:", err));
}

// Start real-time sync
setupRealtimeStats();



// Navbar scroll effect
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar?.classList.toggle('scrolled', window.scrollY > 60);
});

// Hamburger menu
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('navLinks');
hamburger?.addEventListener('click', () => {
  navLinks?.classList.toggle('open');
});

// Animated counters
function animateCounter(el) {
  const target = parseFloat(el.dataset.target);
  if (isNaN(target)) return;
  const isDecimal = !!el.dataset.decimal;
  const duration = 2000;
  const step = 16;
  const increment = target / (duration / step);
  let current = 0;

  const timer = setInterval(() => {
    current += increment;
    if (current >= target) {
      current = target;
      clearInterval(timer);
    }
    el.textContent = isDecimal ? current.toFixed(1) : Math.floor(current).toLocaleString();
  }, step);
}

// Intersection Observer for the lower stats section
const statsObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const counters = entry.target.querySelectorAll('.stat-value[data-target]');
      counters.forEach(animateCounter);
      statsObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.stats-section').forEach(el => statsObserver.observe(el));

// Scroll reveal animations
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.feature-card, .step-card, .stat-card').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(30px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
  revealObserver.observe(el);
});

// Coming Soon Toast
function showComingSoon() {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 40px;
    left: 50%;
    transform: translateX(-50%) translateY(100px);
    background: rgba(108, 99, 255, 0.2);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #fff;
    padding: 16px 32px;
    border-radius: 50px;
    font-weight: 700;
    box-shadow: 0 20px 40px rgba(0,0,0,0.4);
    z-index: 9999;
    display: flex;
    align-items: center;
    gap: 12px;
    transition: all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    white-space: nowrap;
  `;
  toast.innerHTML = `<i class="fas fa-rocket" style="color:#fbbf24"></i> Browse Notes feature is Coming Soon! ✨`;
  document.body.appendChild(toast);

  // Trigger animation
  setTimeout(() => {
    toast.style.transform = 'translateX(-50%) translateY(0)';
  }, 100);

  // Remove after 3s
  setTimeout(() => {
    toast.style.transform = 'translateX(-50%) translateY(100px)';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 500);
  }, 3000);
}

// Smooth scroll for nav links
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      navLinks?.classList.remove('open');
    }
  });
});
