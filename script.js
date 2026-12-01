import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, updateProfile, onAuthStateChanged, signOut,
  setPersistence, browserLocalPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
$("current-year").textContent = new Date().getFullYear();

const configReady = Object.values(firebaseConfig).every(v =>
  typeof v === "string" && v.length > 0 && !v.startsWith("YOUR_")
);

let auth = null;
if (configReady) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
} else {
  showMessage("signin-message", "Add your Firebase web app settings in firebase-config.js before using authentication.", true);
}

function showMessage(id, message, isError = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.classList.toggle("success", !isError && Boolean(message));
}
function clearMessages() {
  ["signin-message", "signup-message", "dashboard-message"].forEach(id => showMessage(id, ""));
}
function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  button.dataset.originalText ||= button.textContent;
  button.textContent = busy ? "Please wait…" : button.dataset.originalText;
}
function friendlyError(error) {
  const messages = {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-disabled": "This account has been disabled. Contact support.",
    "auth/user-not-found": "No account was found with this email.",
    "auth/wrong-password": "Incorrect email or password.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account with this email already exists. Please sign in.",
    "auth/weak-password": "Choose a stronger password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase Console.",
    "auth/configuration-not-found": "Firebase Authentication is not configured for this project."
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}
function switchView(view) {
  clearMessages();
  $("signin-form").classList.toggle("hidden", view !== "signin");
  $("signup-form").classList.toggle("hidden", view !== "signup");
  $("signin-tab").classList.toggle("active", view === "signin");
  $("signup-tab").classList.toggle("active", view === "signup");
  $("signin-tab").setAttribute("aria-selected", String(view === "signin"));
  $("signup-tab").setAttribute("aria-selected", String(view === "signup"));
}
$("signin-tab").addEventListener("click", () => switchView("signin"));
$("signup-tab").addEventListener("click", () => switchView("signup"));
document.querySelectorAll("[data-switch]").forEach(btn =>
  btn.addEventListener("click", () => switchView(btn.dataset.switch))
);
document.querySelectorAll("[data-toggle]").forEach(btn => {
  btn.addEventListener("click", () => {
    const input = $(btn.dataset.toggle);
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    btn.textContent = reveal ? "Hide" : "Show";
  });
});

$("signup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!auth) return showMessage("signup-message", "Configure Firebase first.", true);
  const form = event.currentTarget;
  const name = $("signup-name").value.trim();
  const email = $("signup-email").value.trim();
  const password = $("signup-password").value;
  const confirm = $("signup-confirm").value;
  if (name.length < 2) return showMessage("signup-message", "Please enter your full name.", true);
  if (password !== confirm) return showMessage("signup-message", "Passwords do not match.", true);
  setBusy(form, true);
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    showMessage("signup-message", "Account created successfully.");
    form.reset();
  } catch (error) {
    showMessage("signup-message", friendlyError(error), true);
  } finally { setBusy(form, false); }
});

$("signin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!auth) return showMessage("signin-message", "Configure Firebase first.", true);
  const form = event.currentTarget;
  const email = $("signin-email").value.trim();
  const password = $("signin-password").value;
  setBusy(form, true);
  try {
    await setPersistence(auth, $("remember-me").checked ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, email, password);
    form.reset();
  } catch (error) {
    showMessage("signin-message", friendlyError(error), true);
  } finally { setBusy(form, false); }
});

$("forgot-button").addEventListener("click", async () => {
  if (!auth) return showMessage("signin-message", "Configure Firebase first.", true);
  const email = $("signin-email").value.trim();
  if (!email) return showMessage("signin-message", "Enter your email address first, then click Forgot password.", true);
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("signin-message", "If an account exists for this email, a password reset link has been sent.");
  } catch (error) {
    showMessage("signin-message", friendlyError(error), true);
  }
});

$("logout-button").addEventListener("click", async () => {
  if (!auth) return;
  try { await signOut(auth); }
  catch (error) { showMessage("dashboard-message", friendlyError(error), true); }
});

if (auth) onAuthStateChanged(auth, (user) => {
  const signedIn = Boolean(user);
  $("auth-card").classList.toggle("signed-in", signedIn);
  $("signin-form").classList.toggle("hidden", signedIn || $("signup-form").classList.contains("hidden") === false);
  $("signup-form").classList.toggle("hidden", signedIn || $("signup-form").classList.contains("hidden"));
  $("signin-tab").closest(".auth-tabs").classList.toggle("hidden", signedIn);
  $("dashboard").classList.toggle("hidden", !signedIn);
  if (signedIn) {
    $("dashboard-name").textContent = user.displayName || user.email?.split("@")[0] || "there";
    $("dashboard-email").textContent = user.email || "";
  } else {
    $("signin-tab").closest(".auth-tabs").classList.remove("hidden");
    switchView("signin");
  }
});
