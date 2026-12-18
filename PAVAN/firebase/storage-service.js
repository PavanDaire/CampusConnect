import { auth, storage } from "./firebase-config.js";

export async function uploadNoteFile(file) {
  if (!auth.currentUser) throw new Error("You must be signed in.");
  if (file.size > 3 * 1024 * 1024) throw new Error("File must be 3 MB or smaller.");
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const path = `notes/${auth.currentUser.uid}/${Date.now()}-${safeName}`;
  const ref = storage.ref().child(path);
  await ref.put(file, { contentType: file.type || "application/octet-stream" });
  return { name: file.name, type: file.type || "application/octet-stream", size: file.size, path, url: await ref.getDownloadURL() };
}
