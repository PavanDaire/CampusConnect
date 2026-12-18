import { db } from "./firebase-config.js";

export async function createDocument(collectionName, id, data) {
  const payload = { ...data, id, createdAt: firebase.firestore.FieldValue.serverTimestamp(), updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
  await db.collection(collectionName).doc(id).set(payload);
  return payload;
}

export async function setDocument(collectionName, id, data) {
  await db.collection(collectionName).doc(id).set({ ...data, id, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
}

export function updateDocument(collectionName, id, data) {
  return db.collection(collectionName).doc(id).update({ ...data, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
}

export function deleteDocument(collectionName, id) {
  return db.collection(collectionName).doc(id).delete();
}

export function subscribeCollection(collectionName, onData, onError) {
  return db.collection(collectionName).onSnapshot(
    snapshot => onData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
    onError
  );
}

export function subscribeAll(onData, onError) {
  const names = ["colleges", "users", "classes", "subjects", "departments", "notices", "events", "complaints", "suggestions", "notes", "timetable", "notifs"];
  const results = Object.fromEntries(names.map(name => [name, []]));
  const unsubs = names.map(name => subscribeCollection(name, rows => {
    results[name] = rows;
    onData(results);
  }, onError));
  return () => unsubs.forEach(unsub => unsub());
}
