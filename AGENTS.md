# AGENTS.md — PaginaNodeJs (Login + Task Manager)

## Stack
- Express 4.16 + EJS + SQLite3 (`sqlite3`) + JWT (`jsonwebtoken`) + cookies (`cookie-parser`)
- Generated with `express-generator`; no build step, no TS, no linter, no tests

## Quick start
```bash
npm install         # installs deps (sqlite3 is a native module, needs build tools)
npm start           # node ./bin/www → http://localhost:4000
```

Port defaults to `4000`; override with `PORT` env.

## No `.env` required
JWT secret is hardcoded in `app.js`. User authentication is fully handled via SQLite. No env vars needed.

## Active routes (all in `app.js`)
| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/` | GET | No | Login page (supports `?registered=ok`) |
| `/login` | POST | No | Authenticate (fields: `email`, `contrasena`) |
| `/register` | GET/POST | No | User registration (fields: `nombre`, `apellido`, `email`, `contrasena`) |
| `/logout` | GET | No | Clear cookie → redirect `/` |
| `/dashboard` | GET | JWT cookie | Task list |
| `/tasks/add` | POST | JWT cookie | Create task |
| `/tasks/edit/:id` | GET/POST | JWT cookie | Edit task |
| `/tasks/toggle/:id` | GET | JWT cookie | Toggle completion |
| `/tasks/delete/:id` | GET | JWT cookie | Delete task |

Login form POSTs `email` + **`contrasena`** (not `password`).

## Authentication
- Uses **SQLite** (`database/conection.js`) for user storage. Passwords hashed with `crypto.scryptSync` (salt:hash format).
- Registration: `POST /register` returns `SQLITE_CONSTRAINT` error if email already exists.

## Architectural notes
- **Tasks stored in cookies** (`tasks`), **not** in SQLite. Only user accounts use the DB.
- **Dead code**: `routes/index.js`, `routes/users.js` — not mounted. All routes inline in `app.js`.
- **Missing view**: `app.js:134` renders `edit-task.ejs`, but no such file exists in `views/`.
- The app exports `module.exports = app` — HTTP server is started by `bin/www`, not `app.js`.

## Model: `TaskManager` (`models/TaskManager.js`)
- CRUD methods: `add(title, description)`, `edit(id, title, description)`, `delete(id)`, `toggle(id)`, `getTasks()`
- ID comparison uses `==` (type-coercing), not `===`
- Constructor hydrates plain objects from cookies into `Task` instances

## Security
- Cookies are `httpOnly` but `secure: false` (set for localhost). JWT expires in 1h.
- No CSRF protection, no input sanitization, no Helmet.
