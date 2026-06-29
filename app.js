// UI Elements
const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const authForm = document.getElementById('auth-form');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const signupFields = document.getElementById('signup-fields');
const authName = document.getElementById('auth-name');
const authAge = document.getElementById('auth-age');
const authYear = document.getElementById('auth-year');
const authCourse = document.getElementById('auth-course');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const logoutBtn = document.getElementById('logout-btn');
const userAvatar = document.getElementById('user-avatar');
const userName = document.getElementById('user-name');
const dataForm = document.getElementById('data-form');
const noteInput = document.getElementById('note-input');
const notesList = document.getElementById('notes-list');
const loadingIndicator = document.getElementById('loading-indicator');

// App State
let app = null;
let auth = null;
let db = null;
let currentUser = null;
let unsubscribeNotes = null;
let isSignupMode = false;

const firebaseConfig = {
  apiKey: "AIzaSyDGzKacvx5nuRxN3YabPU5aud42NVaWG0U",
  authDomain: "log-in-log-out-774c7.firebaseapp.com",
  projectId: "log-in-log-out-774c7",
  storageBucket: "log-in-log-out-774c7.firebasestorage.app",
  messagingSenderId: "227109117392",
  appId: "1:227109117392:web:358ab77d4d2463e9cf2dd5",
  measurementId: "G-JZW6055ERQ"
};

// Initialize Firebase
function initFirebase() {
    try {
        app = firebase.initializeApp(firebaseConfig);
        auth = firebase.auth();
        db = firebase.firestore();
        
        setupAuthListeners();
    } catch (error) {
        console.error("Error initializing Firebase:", error);
        alert("Failed to initialize Firebase.");
    }
}

// Auth Listeners
function setupAuthListeners() {
    auth.onAuthStateChanged((user) => {
        if (user) {
            currentUser = user;
            showDashboard(user);
        } else {
            currentUser = null;
            showLogin();
        }
    });
}

// Auth Toggle Logic
tabLogin.addEventListener('click', () => {
    isSignupMode = false;
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    signupFields.classList.add('hidden');
    authSubmitBtn.textContent = 'Sign In';
    authError.classList.add('hidden');
});

tabSignup.addEventListener('click', () => {
    isSignupMode = true;
    tabSignup.classList.add('active');
    tabLogin.classList.remove('active');
    signupFields.classList.remove('hidden');
    authSubmitBtn.textContent = 'Create Account';
    authError.classList.add('hidden');
});

// Auth Form Submit (Login & Signup)
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!auth) return;
    
    authError.classList.add('hidden');
    const email = authEmail.value;
    const password = authPassword.value;
    
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = 'Processing...';

    try {
        if (isSignupMode) {
            if (!authName.value || !authAge.value || !authYear.value || !authCourse.value) {
                throw new Error("Please fill out all profile fields.");
            }
            
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            await db.collection('users').doc(user.uid).set({
                name: authName.value,
                age: authAge.value,
                year: authYear.value,
                course: authCourse.value,
                email: email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            await auth.signInWithEmailAndPassword(email, password);
        }
    } catch (error) {
        console.error("Auth Error", error);
        
        // If profile save failed after account creation, sign them back out so they can see the error
        if (isSignupMode && auth.currentUser) {
            await signOut(auth);
            showLogin();
        }
        
        let msg = error.message;
        if (error.code === 'auth/operation-not-allowed') {
            msg = "Email/Password sign-in is not enabled. Please enable it in Firebase Console -> Authentication.";
        } else if (error.code === 'permission-denied' || (error.message && error.message.includes('permission'))) {
            msg = "Firestore Permission Denied. Please update your Security Rules to allow reading/writing to the 'users' collection.";
        }
        
        authError.textContent = msg;
        authError.classList.remove('hidden');
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = isSignupMode ? 'Create Account' : 'Sign In';
    }
});

// Logout
logoutBtn.addEventListener('click', async () => {
    if (!auth) return;
    try {
        await auth.signOut();
    } catch (error) {
        console.error("Logout Error", error);
    }
});

// UI Transitions
function showLogin() {
    dashboardView.classList.remove('active');
    dashboardView.classList.add('hidden');
    loginView.classList.remove('hidden');
    loginView.classList.add('active');
    
    if (unsubscribeNotes) {
        unsubscribeNotes();
        unsubscribeNotes = null;
    }
}

async function showDashboard(user) {
    loginView.classList.remove('active');
    loginView.classList.add('hidden');
    dashboardView.classList.remove('hidden');
    dashboardView.classList.add('active');
    
    let display_name = user.displayName || user.email;
    
    try {
        if (db) {
            const userDoc = await db.collection('users').doc(user.uid).get();
            if (userDoc.exists && userDoc.data().name) {
                display_name = userDoc.data().name;
            }
        }
    } catch (err) {
        console.error("Error fetching user profile", err);
    }
    
    userName.textContent = display_name;
    userAvatar.src = user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(display_name)}&background=random`;
    
    loadUserNotes(user.uid);
}

// Firestore Operations
dataForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!db || !currentUser) return;
    
    const text = noteInput.value.trim();
    if (!text) return;
    
    const submitBtn = dataForm.querySelector('button');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';
    
    try {
        await db.collection(`users/${currentUser.uid}/notes`).add({
            text: text,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        noteInput.value = '';
    } catch (error) {
        console.error("Error adding document: ", error);
        alert(`Failed to save note: ${error.message}`);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Note';
    }
});

function loadUserNotes(userId) {
    loadingIndicator.classList.remove('hidden');
    notesList.innerHTML = '';
    
    unsubscribeNotes = db.collection(`users/${userId}/notes`)
        .orderBy('createdAt', 'desc')
        .onSnapshot((snapshot) => {
        loadingIndicator.classList.add('hidden');
        notesList.innerHTML = '';
        
        if (snapshot.empty) {
            notesList.innerHTML = '<li class="note-item"><span class="note-text text-secondary">No notes yet. Create one above!</span></li>';
            return;
        }
        
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const li = document.createElement('li');
            li.className = 'note-item';
            
            const timeString = data.createdAt ? 
                new Date(data.createdAt.toDate()).toLocaleString() : 
                'Just now';
            
            li.innerHTML = `
                <div>
                    <div class="note-text">${escapeHtml(data.text)}</div>
                    <div class="note-time">${timeString}</div>
                </div>
                <button class="delete-btn" data-id="${docSnap.id}" title="Delete Note">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                </button>
            `;
            
            // Delete listener
            const deleteBtn = li.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', () => deleteNote(docSnap.id));
            
            notesList.appendChild(li);
        });
    }, (error) => {
        console.error("Error listening to notes:", error);
        loadingIndicator.classList.add('hidden');
        if (error.code === 'permission-denied') {
            notesList.innerHTML = '<li class="note-item"><span class="note-text" style="color:var(--danger-color)">Permission Denied. Please ensure Firestore Security Rules allow read/write access for authenticated users.</span></li>';
        }
    });
}

async function deleteNote(noteId) {
    if (!db || !currentUser) return;
    
    if (confirm("Are you sure you want to delete this note?")) {
        try {
            await db.collection(`users/${currentUser.uid}/notes`).doc(noteId).delete();
        } catch (error) {
            console.error("Error deleting document: ", error);
            alert("Failed to delete note.");
        }
    }
}

// Utility to prevent XSS
function escapeHtml(unsafe) {
    return (unsafe || "")
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

// Boot up
document.addEventListener('DOMContentLoaded', initFirebase);
