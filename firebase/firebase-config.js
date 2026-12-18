export const firebaseConfig = {
  apiKey: "AIzaSyAuEKnUhhcc_6i-fEM2LvcCJGgs1X66u_o",
  authDomain: "campus-connect-ffd92.firebaseapp.com",
  projectId: "campus-connect-ffd92",
  storageBucket: "campus-connect-ffd92.firebasestorage.app",
  messagingSenderId: "1097138830352",
  appId: "1:1097138830352:web:e163dee5e108e20eb75e95",
  measurementId: "G-JP4BW48K1K"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();
export const storage = firebase.storage();
