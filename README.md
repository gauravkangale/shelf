<div align="center">

<img src=".github/assets/readme-header.svg" alt="Main-street bookshop at dusk" width="100%" />

<br />

<h1>S H E L F</h1>

<p><strong>Browser Workspace</strong> — <em>A quiet home for books, bookmarks, notes, and focused reading sessions</em></p>

<p>
  <a href="https://shelf-books.web.app/#home"><img src="https://img.shields.io/badge/LIVE_DEMO_%E2%86%97-111111?style=flat-square" alt="Live Demo" /></a>
  <a href="#03-architecture"><img src="https://img.shields.io/badge/ARCHITECTURE_%E2%86%93-F4F4F5?style=flat-square&logoColor=111111" alt="Architecture" /></a>
  <a href="#04-installation"><img src="https://img.shields.io/badge/QUICK_START_%E2%86%93-F4F4F5?style=flat-square&logoColor=111111" alt="Quick Start" /></a>
  <a href="https://github.com/gauravkangale/shelf"><img src="https://img.shields.io/badge/GITHUB-@GAURAVKANGALE-111111?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-18181B?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-18181B?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Express-Backend-18181B?style=flat-square&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-18181B?style=flat-square&logo=postgresql&logoColor=white" alt="Neon PostgreSQL" />
  <img src="https://img.shields.io/badge/Auth-JWT-18181B?style=flat-square&logo=jsonwebtokens&logoColor=white" alt="JWT Auth" />
  <img src="https://img.shields.io/badge/Hosting-Firebase-18181B?style=flat-square&logo=firebase&logoColor=white" alt="Firebase Hosting" />
</p>

</div>

---

<table>
<tr>
<td width="46%" valign="top">

### `01` &nbsp; Overview

<img src="public/home.png" alt="Shelf reading workspace" width="100%" />

<p><em>A calm browser workspace unifying personal libraries, cloud-synced bookmarks, daily notes, and focused reading sessions.</em></p>

<table>
  <thead>
    <tr>
      <th align="left">Specification</th>
      <th align="left">Detail</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Author</strong></td>
      <td><a href="https://github.com/gauravkangale">@gauravkangale</a></td>
    </tr>
    <tr>
      <td><strong>Frontend</strong></td>
      <td><code>React 19</code> + <code>Vite 8</code></td>
    </tr>
    <tr>
      <td><strong>Backend</strong></td>
      <td><code>Node.js</code> + <code>Express</code></td>
    </tr>
    <tr>
      <td><strong>Database</strong></td>
      <td><code>PostgreSQL</code> (Neon serverless driver)</td>
    </tr>
    <tr>
      <td><strong>Styling</strong></td>
      <td>Vanilla CSS + Design Tokens</td>
    </tr>
    <tr>
      <td><strong>Deployment</strong></td>
      <td>Firebase Hosting</td>
    </tr>
  </tbody>
</table>

</td>
<td width="54%" valign="top">

### `02` &nbsp; Technical Overview & Features

Built on **React 19**, **Express**, and **Neon PostgreSQL**, Shelf brings books, bookmarks, daily notes, and a reading timer into one unified browser workspace. The backend uses Neon for database-backed features when configured; a local JSON-backed fallback is available for development without a database URL.

See the [user interface guide](docs/USER_INTERFACE.md) for supported inputs, outputs, local workflows, and limitations.

**Core Capabilities**

- **BookShelf** — Personal library at a glance with drag-and-drop reordering, custom cover images, A–Z sorting, and an expandable grid view (`BookShelf.jsx`).
- **Bookmarks** — Lightning-fast access to favorite websites presented as book-cover cards. Drag to the trash bin to delete; cloud-synced across sessions when logged in (`BookmarksSection.jsx`).
- **Reading Timer** — Pomodoro-style focus timer paired with live weather, crypto ticker, news widgets, and custom dashboard background uploads (`ReadingTimer.jsx`).
- **Daily Notes & Plans** — Date-aware sticky notes pinned to your calendar. Drag notes to the header trash to delete, backed by persistent per-user, per-day storage (`NotesSection.jsx`).
- **Notebook Scratchpad** — Multi-page rich-text editor supporting bold, italic, underline, strikethrough, headings, ordered/unordered lists, blockquotes, code blocks, tables, link/image embedding, Base64 shareable URLs, and file import/export (`NotebookScratchpad.jsx`).
- **Friends & Social** — Search friends by username, send and accept follow requests, browse public shelves, and chat in real time with image sharing (`FriendsSection.jsx`).
- **Theming & Appearance** — Multiple hand-crafted light and dark theme presets, custom color overrides with a live picker, and adjustable text tones persisted to `localStorage` and synced to the cloud (`themePresets.js`).
- **Authentication** — Stateless JWT login and signup with full profile management, multi-account switching, and avatar uploads.

</td>
</tr>
</table>

<br />

<img src="./public/home1.png" alt="Sage-toned reading corner" width="100%" />

---

<a id="03-architecture"></a>

### `03` &nbsp; Architecture & File Structure

<img src="./public/home2.png" alt="Warm-toned bookshelf detail" width="100%" />

<br />

<img src="./public/file.png" alt="Shelf project directory and file structure" width="100%" />

---

<a id="04-installation"></a>

### `04` &nbsp; Installation

<details open>
<summary><strong>Local Development Setup</strong> &nbsp;·&nbsp; <sub>Prerequisites: Node.js 24 LTS (recommended) or 22.13+ within the 22.x series · npm</sub></summary>

<br />

<table>
  <thead>
    <tr>
      <th align="left">Step</th>
      <th align="left">Action</th>
      <th align="left">Command</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>01</code></td>
      <td><strong>Clone repository</strong></td>
      <td><code>git clone https://github.com/gauravkangale/shelf.git &amp;&amp; cd shelf</code></td>
    </tr>
    <tr>
      <td><code>02</code></td>
      <td><strong>Install dependencies</strong></td>
      <td><code>npm ci &amp;&amp; npm ci --prefix server</code></td>
    </tr>
    <tr>
      <td><code>03</code></td>
      <td><strong>Configure root <code>.env</code></strong></td>
      <td><code>echo "VITE_API_BASE_URL=http://localhost:3001" &gt; .env</code></td>
    </tr>
    <tr>
      <td><code>04</code></td>
      <td><strong>Configure <code>server/.env</code></strong></td>
      <td><code>printf "PORT=3001\nJWT_SECRET=%s\n" "$(node -p 'require(&quot;crypto&quot;).randomBytes(32).toString(&quot;hex&quot;)')" &gt; server/.env</code></td>
    </tr>
    <tr>
      <td><code>05</code></td>
      <td><strong>Run in development</strong></td>
      <td><code>npm run dev</code></td>
    </tr>
    <tr>
      <td><code>06</code></td>
      <td><strong>Verify changes</strong></td>
      <td><code>npm test &amp;&amp; npm run build</code></td>
    </tr>
  </tbody>
</table>



**Environment configuration**

Create the two environment files on a fresh checkout only; preserve existing values in your own installation.

- Root `.env`: `VITE_API_BASE_URL=http://localhost:3001` points the frontend at the local backend. Vite exposes `VITE_*` variables to the browser, so never store secrets there.
- `server/.env`: use a randomly generated `JWT_SECRET` (at least 32 bytes; the setup command generates 32 random bytes encoded as hex) and the local `PORT=3001`. The server refuses to start without a configured secret of sufficient length. Never commit this file or use the development secret in production; rotating the secret invalidates previously signed sessions.
- Optional backend integrations: `DATABASE_URL` (Neon PostgreSQL), `RESEND_API_KEY` and `FROM_EMAIL` (email delivery), and `GOOGLE_CLIENT_ID` (Google sign-in). Without these, the local fallback does not provide the full hosted experience. Email OTP delivery requires a configured Resend client; unavailable delivery returns an error rather than displaying verification codes in server logs. SMS delivery is not implemented. Use disposable test data.
- A production Firebase build requires a separately deployed backend and the correct production API URL. A localhost configuration is not suitable for public hosting.

Open the Vite URL printed by `npm run dev` (normally http://localhost:5173). The backend starts on port 3001.

</details>

<details>
<summary><strong>Available Scripts</strong></summary>

<br />

<table>
  <thead>
    <tr>
      <th align="left">Script</th>
      <th align="left">Description</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>npm run dev</code></td>
      <td>Run frontend and backend concurrently</td>
    </tr>
    <tr>
      <td><code>npm run dev:frontend</code></td>
      <td>Start Vite dev server only (port <code>5173</code>)</td>
    </tr>
    <tr>
      <td><code>npm run dev:server</code></td>
      <td>Start Node server with watch auto-reload</td>
    </tr>
    <tr>
      <td><code>npm run build</code></td>
      <td>Build production bundle to <code>dist/</code></td>
    </tr>
    <tr>
      <td><code>npm run preview</code></td>
      <td>Preview production build locally</td>
    </tr>
    <tr>
      <td><code>npm test</code></td>
      <td>Run storage and utility regression tests</td>
    </tr>
    <tr>
      <td><code>npm run lint</code></td>
      <td>Run ESLint across the codebase</td>
    </tr>
  </tbody>
</table>

</details>

---

### `05` &nbsp; Theming & Design Tokens

Shelf ships with a CSS custom property theme engine. Every color, font, and surface is controlled through design tokens—switchable in real time from the **Settings** page via the `applyTheme()` utility.

```css
--bg-color:       #f5f4ee;
--accent-color:   #e85d56;
--text-primary:   #1e2022;
--border-color:   #e4e3da;
--card-bg:        #ffffff;


## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution, review and verification guidance, and [SECURITY.md](SECURITY.md) for private vulnerability reporting.
