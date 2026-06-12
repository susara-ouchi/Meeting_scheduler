# Scheduling Poll App (Supabase + GitHub Pages)

A lightweight, Doodle-style scheduling poll app. Static frontend, Supabase backend, real-time results.

## 📁 Folder structure

```
poll-app/
├── index.html          # Landing page
├── create.html         # Create a new poll
├── create.js
├── poll.html           # Vote + live results (poll.html?id=...)
├── poll.js
├── styles.css           # Shared styles
├── supabase-config.js  # Your Supabase URL + anon key
└── schema.sql          # Database schema + RLS policies
```

## 🗄️ 1. Set up Supabase

1. Create a free project at https://supabase.com.
2. Go to **SQL Editor** and run the contents of `schema.sql`. This creates:
   - `polls`, `options`, `responses` tables
   - Row Level Security policies allowing public read/insert (no login needed)
   - Adds `responses` to the realtime publication
3. Confirm Realtime is enabled: **Database → Replication** → `responses` table should be toggled on (the SQL script does this automatically, but double-check).
4. Go to **Settings → API** and copy:
   - **Project URL**
   - **anon public key**

## ⚙️ 2. Configure the app

Edit `supabase-config.js`:

```js
export const SUPABASE_URL = "https://YOUR-PROJECT-REF.supabase.co";
export const SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";
```

> The anon key is safe to expose in frontend code — it only allows what your RLS policies permit (public read/insert on these three tables).

## 🚀 3. Deploy to GitHub Pages

1. Push this folder to a GitHub repo (root, or a `/docs` folder).
2. In the repo: **Settings → Pages**
   - Source: `Deploy from a branch`
   - Branch: `main` (or whichever), folder `/ (root)` or `/docs`
3. Save. GitHub gives you a URL like `https://yourname.github.io/poll-app/`.
4. Open `index.html` at that URL — done. No build step required.

## 🧪 4. Local testing

Because the app uses ES module imports (`type="module"`), open it via a local server rather than `file://`:

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## 🧭 How it works

- **Create a poll** (`create.html`): host enters a title and adds date/time options (date pickers or free text). This inserts one row into `polls` and one row per option into `options`, then redirects to `poll.html?id=<poll_id>`.
- **Vote** (`poll.html`): each participant enters their name, checks all time slots that work, and submits. Each selected option inserts one row into `responses` (`poll_id`, `name`, `option_id`).
- **Live results**: the page subscribes to Postgres changes on `responses` filtered by `poll_id`. Any insert (from any user, anywhere) triggers a re-fetch and re-render — no page refresh needed.
- **Most popular slot** is highlighted automatically (green border + "Most popular" badge).
- **Anonymous mode**: a checkbox lets a participant submit as "Anonymous" instead of their name.
- **Export CSV**: downloads a CSV of option → participant name mappings.
- **Share**: the poll page shows its own URL with a one-click copy button.

## 🔒 Security notes

- No authentication — anyone with the link can vote or view results, by design.
- RLS policies allow public `select`/`insert` on all three tables but **no `update`/`delete`**, so existing responses can't be tampered with via the anon key.
- Don't use this for sensitive data — it's intended for low-stakes scheduling coordination.

## 🛠️ Customization ideas

- Add a `deadline` column to `polls` and hide the vote form after it passes.
- Add an `update`/`delete` policy scoped by a per-browser token if you want users to edit their own responses.
- Add a host-only "delete poll" feature using a secret stored at poll-creation time.
