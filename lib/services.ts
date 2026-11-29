import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { auth, db, getFirebaseStorage, useStorageForAvatars } from "@/lib/firebase";
import { toProfile } from "@/lib/mappers";
import { NUMERIC_UID_RE, USERNAME_RE, conversationIdFor } from "@/lib/utils";
import type { UserProfile } from "@/types";

export class AppError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/** Turns Firebase / app errors into short, actionable messages. */
export function friendlyError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (e instanceof AppError) return e.message;
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 8 characters).";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
    case "unavailable":
      return "Network problem. Check your connection and try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in your Firebase project yet.";
    case "permission-denied":
    case "firestore/permission-denied":
      return "Permission denied by Firestore. Make sure you published firestore.rules in your Firebase project.";
    case "storage/unauthorized":
      return "Permission denied by Firebase Storage. Publish storage.rules or turn Storage mode off.";
    default:
      return e instanceof Error && e.message ? e.message : "Something went wrong. Try again.";
  }
}

/* ------------------------------------------------------------------ */
/* Auth + registration                                                 */
/* ------------------------------------------------------------------ */

export async function login(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function logout(authUid?: string) {
  if (authUid) await setPresence(authUid, false);
  await signOut(auth);
}

export async function requestPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email);
}

function randomUid(digits: number) {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits - 1;
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
}

/**
 * Reserves a unique numeric UID + unique username and creates the profile document,
 * all in ONE transaction. If the UID already exists we retry with a new random number.
 */
async function createProfile(authUid: string, displayName: string, username: string): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt++) {
    const digits = attempt < 15 ? 5 : 6; // grow to 6 digits if the 5-digit space gets crowded
    const uid = randomUid(digits);
    try {
      await runTransaction(db, async (tx) => {
        const uidRef = doc(db, "uids", uid);
        const nameRef = doc(db, "usernames", username);
        const [uidSnap, nameSnap] = await Promise.all([tx.get(uidRef), tx.get(nameRef)]);
        if (nameSnap.exists()) throw new AppError("username-taken", "That username is already taken.");
        if (uidSnap.exists()) throw new AppError("uid-collision", "uid collision");
        tx.set(uidRef, { authUid });
        tx.set(nameRef, { authUid });
        tx.set(doc(db, "users", authUid), {
          uid,
          displayName,
          username,
          bio: "",
          photoURL: "",
          createdAt: serverTimestamp(),
          online: true,
          lastSeen: serverTimestamp(),
        });
      });
      return uid;
    } catch (e) {
      if (e instanceof AppError && e.code === "uid-collision") continue;
      throw e;
    }
  }
  throw new AppError("uid-exhausted", "Couldn't allocate a UID. Please try again.");
}

export function validateUsername(username: string) {
  if (!USERNAME_RE.test(username)) {
    return "Username must be 3–20 characters: lowercase letters, numbers and underscores.";
  }
  return null;
}

export async function registerUser(input: {
  displayName: string;
  username: string;
  email: string;
  password: string;
}) {
  const username = input.username.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
  try {
    await createProfile(cred.user.uid, input.displayName.trim(), username);
  } catch (e) {
    // Keep Auth and Firestore consistent: no profile means no account.
    await deleteUser(cred.user).catch(() => undefined);
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* Lookup + conversations                                              */
/* ------------------------------------------------------------------ */

export async function findUserByNumericUid(uid: string): Promise<UserProfile | null> {
  if (!NUMERIC_UID_RE.test(uid)) throw new AppError("bad-uid", "Enter a valid UID (5 or 6 digits).");
  const uidSnap = await getDoc(doc(db, "uids", uid));
  if (!uidSnap.exists()) return null;
  const authUid = uidSnap.data().authUid as string;
  const userSnap = await getDoc(doc(db, "users", authUid));
  return userSnap.exists() ? toProfile(userSnap.id, userSnap.data()) : null;
}

/** Finds the one conversation between two people or creates it. Returns its id. */
export async function getOrCreateConversation(meId: string, otherId: string): Promise<string> {
  if (meId === otherId) throw new AppError("self", "You can't start a conversation with yourself.");
  const id = conversationIdFor(meId, otherId);
  const ref = doc(db, "conversations", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    const [a, b] = [meId, otherId].sort();
    await setDoc(ref, {
      participants: [a, b],
      createdAt: serverTimestamp(),
      lastMessage: null,
      lastMessageAt: serverTimestamp(),
      unread: { [a]: 0, [b]: 0 },
      lastRead: {},
    });
  }
  return id;
}

export async function sendMessage(conversationId: string, meId: string, otherId: string, text: string) {
  const clean = text.trim();
  if (!clean) return;
  const batch = writeBatch(db);
  const msgRef = doc(collection(db, "conversations", conversationId, "messages"));
  batch.set(msgRef, { senderId: meId, text: clean, createdAt: serverTimestamp() });
  batch.update(doc(db, "conversations", conversationId), {
    lastMessage: { text: clean.slice(0, 200), senderId: meId },
    lastMessageAt: serverTimestamp(),
    [`unread.${otherId}`]: increment(1),
    [`unread.${meId}`]: 0,
    [`lastRead.${meId}`]: serverTimestamp(),
  });
  await batch.commit();
}

export async function markRead(conversationId: string, meId: string) {
  await updateDoc(doc(db, "conversations", conversationId), {
    [`unread.${meId}`]: 0,
    [`lastRead.${meId}`]: serverTimestamp(),
  });
}

/* ------------------------------------------------------------------ */
/* Contacts                                                            */
/* ------------------------------------------------------------------ */

export async function addContact(meId: string, other: UserProfile) {
  if (meId === other.id) throw new AppError("self", "You can't add yourself as a contact.");
  const ref = doc(db, "users", meId, "contacts", other.id);
  if ((await getDoc(ref)).exists()) throw new AppError("duplicate", "This person is already in your contacts.");
  await setDoc(ref, { uid: other.uid, addedAt: serverTimestamp() });
}

export async function removeContact(meId: string, contactId: string) {
  await deleteDoc(doc(db, "users", meId, "contacts", contactId));
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function updateMyProfile(
  me: UserProfile,
  input: { displayName: string; username: string; bio: string }
) {
  const displayName = input.displayName.trim();
  const username = input.username.trim().toLowerCase();
  const bio = input.bio.trim();
  if (displayName.length < 1 || displayName.length > 50) {
    throw new AppError("bad-name", "Display name must be 1–50 characters.");
  }
  if (bio.length > 200) throw new AppError("bad-bio", "Bio can be at most 200 characters.");
  const nameError = validateUsername(username);
  if (nameError) throw new AppError("bad-username", nameError);

  const userRef = doc(db, "users", me.id);
  if (username === me.username) {
    await updateDoc(userRef, { displayName, bio });
    return;
  }
  await runTransaction(db, async (tx) => {
    const newRef = doc(db, "usernames", username);
    const oldRef = doc(db, "usernames", me.username);
    const snap = await tx.get(newRef);
    if (snap.exists()) throw new AppError("username-taken", "That username is already taken.");
    tx.set(newRef, { authUid: me.id });
    tx.delete(oldRef);
    tx.update(userRef, { displayName, bio, username });
  });
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_INPUT_BYTES = 5 * 1024 * 1024;

async function squareJpeg(file: File, size: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AppError("canvas", "Your browser can't process images.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new AppError("canvas", "Couldn't process image."))), "image/jpeg", quality)
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new AppError("read", "Couldn't read the image."));
    r.readAsDataURL(blob);
  });
}

export async function saveAvatar(me: UserProfile, file: File) {
  if (!IMAGE_TYPES.includes(file.type)) throw new AppError("bad-type", "Use a JPG, PNG, WebP or GIF image.");
  if (file.size > MAX_INPUT_BYTES) throw new AppError("too-big", "Image is too large. Maximum size is 5 MB.");
  const userRef = doc(db, "users", me.id);

  if (useStorageForAvatars) {
    const blob = await squareJpeg(file, 512, 0.85);
    const r = storageRef(getFirebaseStorage(), `avatars/${me.id}/avatar.jpg`);
    await uploadBytes(r, blob, { contentType: "image/jpeg" });
    const url = `${await getDownloadURL(r)}&v=${Date.now()}`;
    await updateDoc(userRef, { photoURL: url });
  } else {
    // Free default: a 256px JPEG (~20–40 KB) stored as a data URL in the profile document.
    const blob = await squareJpeg(file, 256, 0.8);
    const dataUrl = await blobToDataUrl(blob);
    if (dataUrl.length > 90000) throw new AppError("too-big", "That image is too detailed. Try a simpler one.");
    await updateDoc(userRef, { photoURL: dataUrl });
  }
}

export async function removeAvatar(me: UserProfile) {
  await updateDoc(doc(db, "users", me.id), { photoURL: "" });
}

/* ------------------------------------------------------------------ */
/* Presence (heartbeat; see README)                                    */
/* ------------------------------------------------------------------ */

export async function setPresence(authUid: string, online: boolean) {
  try {
    await updateDoc(doc(db, "users", authUid), { online, lastSeen: serverTimestamp() });
  } catch {
    /* presence is best-effort */
  }
}
