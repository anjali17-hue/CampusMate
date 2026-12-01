
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyCETaaRruoJ5uFyE-Q9eUJRAfqIqzy4qhM",
  authDomain: "campusmate-aeb6e.firebaseapp.com",
  projectId: "campusmate-aeb6e",
  storageBucket: "campusmate-aeb6e.firebasestorage.app",
  messagingSenderId: "1039505875877",
  appId: "1:1039505875877:web:7742db33473adac0a7fe4c",
  measurementId: "G-6KL5B0MT07"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore Database
const db = getFirestore(app);

// Initialize Firebase Authentication
const auth = getAuth(app);

// Connection message
console.log("CampusMate Firebase Connected Successfully!");

console.log("Firestore Database Initialized!");

console.log("Firebase Authentication Initialized!");

// Export Firebase services
export { app, db, auth };
