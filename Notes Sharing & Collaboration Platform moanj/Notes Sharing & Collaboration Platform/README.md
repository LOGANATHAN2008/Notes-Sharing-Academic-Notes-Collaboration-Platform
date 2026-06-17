# Notes Sharing  – Notes Sharing & Collaboration Platform 📚

A full-featured academic notes sharing platform built with **HTML, CSS, JavaScript** and **Firebase**.

---

## 🚀 Features

| Feature | Status |
|---|---|
| User Registration & Login | ✅ |
| Student Profile (name, dept, year) | ✅ |
| Upload Notes (PDF, DOC, PPT) | ✅ |
| Subject, Semester, Tags | ✅ |
| Download Notes + Counter | ✅ |
| Search & Filter | ✅ |
| Star Rating (1–5) + Reviews | ✅ |
| Comment Section + Reply | ✅ |
| Group Sharing | ✅ |
| Bookmarks / Favorites | ✅ |
| Notifications | ✅ |
| Admin Panel | ✅ |
| Dashboard Stats | ✅ |
| Mobile Friendly UI | ✅ |
| PDF Preview | ✅ |
| Auth Guards (protected routes) | ✅ |

---

## 🛠️ Setup Instructions

### Step 1: Create Firebase Project

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/)
2. Click **"Add Project"** → Enter project name (e.g., `Notes Sharing `)
3. Disable Google Analytics (optional) → Click **Create Project**

### Step 2: Enable Authentication

1. In Firebase Console → **Authentication** → **Get Started**
2. Click **Sign-in method** tab
3. Enable **Email/Password** → Save

### Step 3: Create Firestore Database

1. In Firebase Console → **Firestore Database** → **Create database**
2. Choose **Production mode** → Select your region → Done
3. Go to **Rules** tab → Replace with contents of `firestore.rules` → Publish

### Step 4: Enable Firebase Storage

1. In Firebase Console → **Storage** → **Get Started**
2. Choose **Production mode** → Done
3. Go to **Rules** tab → Replace with contents of `storage.rules` → Publish

### Step 5: Get Your Firebase Config

1. In Firebase Console → **Project Settings** (gear icon)
2. Under **"Your apps"** → Click **Web app** `</>`
3. Register app → Copy the `firebaseConfig` object

### Step 6: Update Config File

Open `firebase-config.js` and replace with your actual values:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123...:web:abc..."
};
```

### Step 7: Create Admin Account

1. Open the app → **Register** a new account
2. In **Firestore Console** → `users` collection → find your user document
3. Edit the `role` field → change `student` to `admin`
4. Now login → you'll be redirected to the **Admin Panel**

### Step 8: Open the App

Simply open `index.html` in your browser — or use **VS Code Live Server** for best results.

---

## 📁 Project Structure

```
Notes Sharing /
├── index.html              ← Landing page
├── firebase-config.js      ← 🔧 Firebase config (UPDATE THIS)
├── firestore.rules         ← Firestore security rules
├── storage.rules           ← Storage security rules
├── pages/
│   ├── login.html          ← Student login
│   ├── register.html       ← Student registration
│   ├── dashboard.html      ← Main student app
│   └── admin.html          ← Admin panel
├── css/
│   ├── global.css          ← Shared design system
│   ├── landing.css         ← Landing page styles
│   ├── auth.css            ← Login/Register styles
│   └── dashboard.css       ← App layout styles
└── js/
    ├── utils.js            ← Shared utilities
    ├── auth.js             ← Auth guard
    ├── landing.js          ← Landing page animations
    ├── dashboard.js        ← Student dashboard logic
    └── admin.js            ← Admin panel logic
```

---

## 🔐 Firestore Collections

| Collection | Purpose |
|---|---|
| `users` | User profiles (name, dept, year, role, bookmarks) |
| `notes` | Uploaded notes with metadata |
| `notes/{id}/comments` | Comments on each note |
| `groups` | Study groups |
| `notifications` | Platform notifications |

---

## 💡 Tips

- Use **VS Code + Live Server** extension to avoid CORS issues with Firebase
- The admin panel is at `pages/admin.html` (requires `role: 'admin'` in Firestore)
- You can change `status: 'approved'` to `status: 'pending'` in `dashboard.js → uploadNote()` if you want admin approval before notes go live
- All files are stored in Firebase Storage under `/notes/{userId}/`
