// ===== FIREBASE CONFIGURATION =====
const firebaseConfig = {
  apiKey: "AIzaSyDNk-OZno-f5G9CtggfqjTx9TghsgkXqLw",
  authDomain: "notes-sharing-platform-bcf55.firebaseapp.com",
  projectId: "notes-sharing-platform-bcf55",
  storageBucket: "notes-sharing-platform-bcf55.firebasestorage.app",
  messagingSenderId: "447514213748",
  appId: "1:447514213748:web:480c4c0ac757e2f428c021",
  measurementId: "G-0H6ZLXBX78"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Firebase Services (Storage removed — using Cloudinary instead)
const auth = firebase.auth();
const db   = firebase.firestore();

// ===== CLOUDINARY CONFIGURATION =====
// 🔧 Step 1: Replace with your Cloudinary Cloud Name
// 🔧 Step 2: Replace with your unsigned Upload Preset name
const CLOUDINARY_CLOUD_NAME    = 'divztdzct';         // ✅ Set!
const CLOUDINARY_UPLOAD_PRESET = 'Notes Sharing _unsigned';  // ⬅️ Change this after creating preset

// Standard Cloudinary upload endpoint
const CLOUDINARY_UPLOAD_URL =
  `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/upload`;

// ===== AUTH STATE OBSERVER =====
auth.onAuthStateChanged((user) => {
  if (user) {
    window.currentUser = user;
    db.collection('users').doc(user.uid).get().then((doc) => {
      if (doc.exists) {
        window.currentUserData = { uid: user.uid, ...doc.data() };
      }
    });
  } else {
    window.currentUser     = null;
    window.currentUserData = null;
  }
});
