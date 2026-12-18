import { auth, db } from "./firebase-config.js";

export const signIn = (email, password) => auth.signInWithEmailAndPassword(email, password);
export const signOut = () => auth.signOut();
export const sendResetEmail = email => auth.sendPasswordResetEmail(email);
export const createAuthUser = (email, password) => auth.createUserWithEmailAndPassword(email, password);

export async function createManagedAuthUser(email, password) {
  const name = `managed-${Date.now()}`;
  const secondary = firebase.apps.find(app => app.name === name)
    ? firebase.app(name)
    : firebase.initializeApp(auth.app.options, name);
  const secondaryAuth = secondary.auth();
  try {
    const credential = await secondaryAuth.createUserWithEmailAndPassword(email, password);
    await secondaryAuth.signOut();
    return credential.user.uid;
  } finally {
    await secondary.delete();
  }
}

export function mapAuthError(error) {
  const messages = {
    "auth/invalid-email": "Enter a valid email address.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/user-not-found": "No account found with that email.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/email-already-in-use": "An account with this email already exists.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/network-request-failed": "Could not connect to Firebase. Check your network."
  };
  return messages[error?.code] || error?.message || "Authentication failed.";
}

export async function loadUserProfile(uid) {
  const snapshot = await db.collection("users").doc(uid).get();
  return snapshot.exists ? { id: snapshot.id, ...snapshot.data() } : null;
}
