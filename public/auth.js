
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import { auth } from "./firebase.js";

const authForm = document.getElementById("authForm");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const submitBtn = document.getElementById("submitBtn");
const message = document.getElementById("message");
const forgotPassword = document.getElementById("forgotPassword");

let isSignup = false;

// LOGIN TAB
loginTab.addEventListener("click", () => {
  isSignup = false;

  loginTab.classList.add("active");
  signupTab.classList.remove("active");

  submitBtn.textContent = "Login";
  document.getElementById("password").autocomplete =
    "current-password";

  message.textContent = "";
});

// SIGNUP TAB
signupTab.addEventListener("click", () => {
  isSignup = true;

  signupTab.classList.add("active");
  loginTab.classList.remove("active");

  submitBtn.textContent = "Create Account";
  document.getElementById("password").autocomplete =
    "new-password";

  message.textContent = "";
});

// LOGIN / SIGNUP
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  submitBtn.disabled = true;
  message.textContent = "Please wait...";

  try {
    if (isSignup) {
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      message.textContent = "Account created successfully!";
    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      message.textContent = "Login successful!";
    }

    window.location.href = "index.html";

  } catch (error) {
    console.error(error);

    const errorMessages = {
      "auth/email-already-in-use":
        "This email is already registered.",

      "auth/invalid-email":
        "Please enter a valid email.",

      "auth/weak-password":
        "Password must contain at least 6 characters.",

      "auth/invalid-credential":
        "Incorrect email or password.",

      "auth/network-request-failed":
        "Check your internet connection."
    };

    message.textContent =
      errorMessages[error.code] ||
      "Something went wrong. Please try again.";

  } finally {
    submitBtn.disabled = false;
  }
});

// FORGOT PASSWORD
if (forgotPassword) {
  forgotPassword.addEventListener("click", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();

    if (!email) {
      message.textContent = "Please enter your email first.";
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);

      message.textContent =
        "Password reset link sent! Check your email.";

    } catch (error) {
      console.error(error);

      message.textContent =
        "Unable to send reset email. Please try again.";
    }
  });
}
