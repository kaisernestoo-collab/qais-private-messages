# ERNESTO CHAT

Private, realtime one-to-one messaging. Built with Next.js (App Router), TypeScript, Tailwind CSS, Firebase Authentication and Cloud Firestore. Runs on Vercel with no server of its own.

**What it does:** register and log in, get a permanent numeric UID (e.g. `76587`), find people by UID, start private conversations, send realtime messages with unread counts and read ticks, manage contacts, edit your profile and photo, see who is online.

---

## Part 1: Set up Firebase (about 10 minutes)

### 1. Create a Firebase account
Go to https://console.firebase.google.com and sign in with a Google account.

### 2. Create a project
1. Click **Create a project** and give it a name (for example `ernesto-chat`).
2. Google Analytics is optional. You can turn it off.
3. Click **Create project**, then **Continue**.

### 3. Register a web app
1. On the project home page click the **`</>` (Web)** icon.
2. Give the app a nickname (for example `ernesto-chat-web`). Do **not** tick "Firebase Hosting".
3. Click **Register app**. You will see a block of code called `firebaseConfig`. **Keep this page open**, you need those values in step 8.

### 4. Turn on Email/Password sign-in
1. Left menu: **Build → Authentication → Get started**.
2. Tab **Sign-in method → Email/Password → Enable → Save**.

### 5. Create the Firestore database
1. Left menu: **Build → Firestore Database → Create database**.
2. Pick a location close to your users. Choose **Production mode** and click **Create**.

### 6. Publish the security rules (important!)
The app will not work until this is done.
1. In Firestore, open the **Rules** tab.
2. Delete everything in the editor and paste the full contents of the file **`firestore.rules`** from this project.
3. Click **Publish**.

No indexes are needed (`firestore.indexes.json` is intentionally empty), because conversations are sorted in the app.

### 7. Profile photos (Storage is optional)
By default **you do not need Firebase Storage**. Photos are resized to 256 px and saved in your free Firestore database.

> Firebase Storage now requires the paid **Blaze** plan. If you do not want that, skip this step.

If you *do* want Storage:
1. **Build → Storage → Get started**, upgrade to Blaze when asked.
2. Open the **Rules** tab, paste the contents of **`storage.rules`**, click **Publish**.
3. In `.env.local` set `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` and `NEXT_PUBLIC_USE_FIREBASE_STORAGE=true`.

### 8. Find your Firebase configuration
Project settings (gear icon) → **General** → scroll to **Your apps** → your web app → **SDK setup and configuration → Config**. You need: `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`.

### 9. Create `.env.local`
Copy `.env.example` to a new file called `.env.local` in the project folder and paste your values:

```
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
NEXT_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef
```
These keys identify your project; they are not secrets. Your data is protected by the security rules from step 6.

---

## Part 2: Run it on your computer

Install Node.js 20 or newer from https://nodejs.org, then in the project folder:

```bash
npm install
npm run dev
```

Open http://localhost:3000, create two accounts (use a normal window and a private window), and message between them using each other's UID.

Check the production build with `npm run build`.

---

## Part 3: Put it online

### 10. Upload to GitHub
1. Create an account at https://github.com and click **New repository** (leave it empty).
2. In the project folder:
```bash
git init
git add .
git commit -m "ERNESTO CHAT"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/ernesto-chat.git
git push -u origin main
```
`.env.local` is in `.gitignore`, so your values are not uploaded.

### 11. Deploy on Vercel
1. Sign in at https://vercel.com with GitHub.
2. **Add New → Project**, pick your repository, **Import**.
3. Framework is detected as Next.js. Do not change build settings.

### 12. Add environment variables in Vercel
Before clicking Deploy, open **Environment Variables** and add every `NEXT_PUBLIC_FIREBASE_...` name and value from your `.env.local`. Then click **Deploy**.

### 13. Allow your Vercel domain in Firebase
Firebase Console → **Authentication → Settings → Authorized domains → Add domain**. Add your Vercel address (for example `ernesto-chat.vercel.app`). Without this, login fails on the live site.

### 14. Redeploy after changes
Commit and push to GitHub. Vercel redeploys automatically. If you only changed environment variables, go to **Deployments → ⋯ → Redeploy**.
If you edit `firestore.rules`, paste the new version into the Firebase console and click **Publish** again.

---

## How it works

| Collection | Purpose |
|---|---|
| `users/{authUid}` | Public profile: numeric `uid`, display name, username, bio, photo, online heartbeat. **No email, no password.** |
| `users/{authUid}/contacts/{contactAuthUid}` | Your private contact list. |
| `uids/{numericUid}` | Reserves each numeric UID. Created inside the same transaction as the profile; Firestore refuses to create an existing document, so UIDs cannot collide. |
| `usernames/{username}` | Reserves each username (lowercase), same technique. |
| `conversations/{id}` | One per pair of people. The id is the two Firebase uids sorted and joined by `_`, so duplicates are impossible. Holds participants, last message, per-user unread counts and last-read times. |
| `conversations/{id}/messages/{id}` | Messages: `senderId`, `text`, `createdAt`. Immutable. |

**Numeric UID:** random 5-digit number (grows to 6 digits if 5-digit space is crowded), retried on collision, never editable (the rules do not allow `uid` to change).

**Realtime:** Firestore `onSnapshot` listeners for conversations, messages, contacts and profiles.

**Online status:** with no server, presence is a heartbeat. While the tab is visible the app writes `lastSeen` every 60 seconds; hiding the tab or closing the page writes "offline". Everyone else treats a user as online only if `online` is true **and** `lastSeen` is under 150 seconds old, so a crashed browser stops showing as online. It is approximate by design. The heartbeat costs about 120 Firestore writes per hour per open tab, which matters on the free quota (20,000 writes/day).

**Security (enforced in `firestore.rules`):** only signed-in users can read profiles, one at a time (no listing of all users); you can only edit your own profile and never `uid`; usernames and UIDs are reserved atomically; only the two participants can read or write a conversation and its messages; messages must be sent as yourself and cannot be edited; contacts are readable only by their owner; everything else is denied.

## Known limits
- Messages are protected by access rules but are **not end-to-end encrypted** (the project owner can read them in the Firebase console).
- Unread/read markers are plain fields that either participant can write. Someone could falsify their own read state, but nothing else.
- Desktop notifications work only while the app is open in a tab. Push notifications when the app is closed would need Firebase Cloud Messaging and a server function.
- The last 300 messages of a conversation are loaded; there is no "load older" button yet.
