<div align="center">

# 🧭 PeopleOS Project Guide

### A practical map of the backend, frontend, and how they talk to each other

New to Python, `uv`, or FastAPI? Start here. This guide follows the project from
the first backend file to the running React application.

</div>

---

## 🗺️ Contents

- [The big picture](#-the-big-picture)
- [Backend: build it in this order](#-backend-build-it-in-this-order)
- [Frontend: how it was put together](#-frontend-how-it-was-put-together)
- [Connect the frontend to the API](#-connect-the-frontend-to-the-api)
- [Run both apps on Windows](#-run-both-apps-on-windows)
- [Useful `uv` commands](#-useful-uv-commands)
- [API and data notes](#-api-and-data-notes)
- [Before adding features or deploying](#-before-adding-features-or-deploying)
- [A beginner-friendly way to make your next change](#-a-beginner-friendly-way-to-make-your-next-change)

## 🌐 The big picture

PeopleOS has two programs that run separately during development:

| Program | What it does | Local address |
|:--|:--|:--|
| FastAPI backend | Validates requests, performs employee CRUD, and talks to the database | `http://127.0.0.1:8080` |
| React + Vite frontend | Renders the dashboard and sends API requests | `http://localhost:5173` |
| SQLite database | Persists employee records locally | `employees.db` |

```mermaid
sequenceDiagram
    actor Person as You
    participant UI as React app :5173
    participant Proxy as Vite /api proxy
    participant API as FastAPI :8080
    participant DB as SQLModel + SQLite

    Person->>UI: Add or update an employee
    UI->>Proxy: POST /api/employees/
    Proxy->>API: POST /employees/
    API->>API: Validate input and apply rate limit
    API->>DB: Open request-scoped session and save
    DB-->>API: Saved employee
    API-->>Proxy: JSON response
    Proxy-->>UI: JSON response
    UI-->>Person: Update the directory and show a message
```

The Vite proxy is for local development. It does **not** make the API part of
the frontend or replace the backend process—you need both running.

## 🐍 Backend: build it in this order

The following is a good implementation order. Some files already exist; the
sequence explains how their responsibilities fit together.

### 0. Define the feature and API contract

Before writing routes, decide:

- Which data is an employee? Which fields are required?
- Which operations are needed? This project has list, create, read-one, update,
  and delete operations.
- What should clients receive for success and failure? For example, `404` for a
  missing employee and `409` for a duplicate email.
- Which rules must be enforced by the API, not just by the web form?

Writing down the contract first helps keep the backend and frontend in sync.

### 1. Project settings and dependencies — `pyproject.toml`

[`pyproject.toml`](../pyproject.toml) describes the Python package, supported
Python version, dependencies, and FastAPI entrypoint. This project requires
Python `>=3.14`, and its `.python-version` file selects Python `3.14` for `uv`.

The important dependencies include FastAPI, Pydantic Settings, SQLModel, and
SlowAPI. When adding or removing a Python dependency, use `uv add` or `uv remove`
so the project manifest and lockfile stay together.

### 2. Configuration — `config.py`

[`config.py`](../src/python_fastapi_crud/config.py) defines the application name
and database URL. `pydantic-settings` reads environment variables and the
repository-root `.env` file.

Example local settings:

```dotenv
APP_NAME="Employee Management API"
DATABASE_URL="sqlite:///./employees.db"
```

Keep machine-specific values and credentials out of source control. The checked
in Python project configuration is `pyproject.toml`; local Python dependency
versions are recorded in `uv.lock`.

### 3. Database engine and sessions — `database.py`

[`database.py`](../src/python_fastapi_crud/database.py):

1. Creates the SQLModel/SQLAlchemy engine from `DATABASE_URL`.
2. Uses SQLite's `check_same_thread=False` option for FastAPI's request handling.
3. Creates tables from the SQLModel metadata at startup.
4. Provides `get_session()`, a dependency that opens a session for a request and
   closes it when the request is finished.

Routes receive the session with `SessionDep`. This avoids manually creating and
forgetting to close a database session inside every endpoint.

### 4. Data and validation models — `models.py`

[`models.py`](../src/python_fastapi_crud/models.py) separates several jobs:

| Model | Responsibility |
|:--|:--|
| `EmployeeBase` | Shared fields and create-time constraints |
| `Employee` | SQLModel table stored in the database; includes its primary-key ID |
| `EmployeeCreate` | Validates a new employee request |
| `EmployeeUpdate` | Holds optional fields for a partial update |
| `EmployeePublic` | Defines the employee object returned by the API |

For example, `EmployeeCreate` requires a valid email, a positive salary, a name
of 5–50 characters, a department of 4–50 characters, and a role of 5–50
characters. `EmployeePublic` deliberately does not inherit those create-time
length constraints, so older stored records can still be returned.

**Important extension point:** `EmployeeUpdate` currently makes its fields
optional, but does not repeat all the create-time length and salary constraints.
If updates must obey the same rules as creates, add validation to the update
model (or share field definitions) and test both API paths.

### 5. Employee endpoints — `routers/employees.py`

[`routers/employees.py`](../src/python_fastapi_crud/routers/employees.py) groups
the routes under `/employees` and uses:

- `SessionDep` for database access;
- `EmployeeCreate`, `EmployeeUpdate`, and `EmployeePublic` for request and
  response validation;
- `HTTPException` for expected client errors;
- database rollback when a create/update hits a uniqueness conflict.

Keep HTTP concerns here (status codes, request/response shapes). As business
logic grows, move reusable rules into a service layer rather than making one
route module responsible for everything.

### 6. Cross-cutting behavior

These features apply around or across endpoint handlers:

- [`logging.py`](../src/python_fastapi_crud/logging.py) configures Python
  standard-library logging.
- [`middleware.py`](../src/python_fastapi_crud/middleware.py) logs each HTTP
  request's method, path, status, and elapsed time. Its exception middleware
  logs unhandled exceptions and returns a generic `500` message instead of
  exposing internal details.
- [`rate_limiting.py`](../src/python_fastapi_crud/rate_limiting.py) creates the
  SlowAPI limiter keyed by client IP. The employee routes share a limit of
  **5 requests per minute**.

Expected HTTP errors such as `404` are handled by FastAPI and keep their normal
responses; the generic exception middleware is for unexpected failures.

### 7. Assemble the application — `main.py`

[`main.py`](../src/python_fastapi_crud/main.py) is the composition root. It:

1. Configures logging and creates the FastAPI app.
2. Creates database tables in the application lifespan.
3. Attaches the limiter and its `429` handler.
4. Adds exception, request-logging, and CORS middleware.
5. Includes the employee router.

The FastAPI entrypoint in `pyproject.toml` points to
`python_fastapi_crud.main:app`, which is why `uv run fastapi dev` can find the
application.

## ⚛️ Frontend: how it was put together

The frontend is a Vite React TypeScript app. It was scaffolded with:

```powershell
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install lucide-react
```

The main files have distinct responsibilities:

| File | What it does |
|:--|:--|
| [`frontend/package.json`](../frontend/package.json) | React dependencies and `dev`, `build`, and `lint` commands |
| [`frontend/index.html`](../frontend/index.html) | Browser document title, viewport, and app mount element |
| [`frontend/src/main.tsx`](../frontend/src/main.tsx) | Mounts the React app into the page |
| [`frontend/src/App.tsx`](../frontend/src/App.tsx) | Employee types, API calls, page state, search/filters, summary cards, and forms |
| [`frontend/src/index.css`](../frontend/src/index.css) | Global typography and base styles |
| [`frontend/src/App.css`](../frontend/src/App.css) | Dashboard layout, responsive rules, dialogs, field errors, and notifications |
| [`frontend/vite.config.ts`](../frontend/vite.config.ts) | Vite development server and `/api` proxy |

`App.tsx` keeps the employee list in React state. Searching, department/status
filters, and name sorting run locally against that list. Create, update, delete,
and refresh operations make HTTP requests to the backend. On success, the
component updates its local state and shows a notification; API errors remain
visible so a failed save is not presented as successful.

The employee form uses custom validation and inline messages. Its `noValidate`
attribute prevents the browser's default validation popup; validation rules
mirror the create model instead. Deleting asks for confirmation in an app-styled
dialog rather than a browser `confirm()` box.

## 🔌 Connect the frontend to the API

### Default: same-origin Vite proxy (recommended for local development)

The API client in `App.tsx` defaults to this base:

```ts
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
```

With no `VITE_API_URL`, a request such as `/employees/` becomes
`/api/employees/` in the browser. The Vite configuration then:

1. Matches the `/api` prefix.
2. Forwards the request to `http://127.0.0.1:8080` by default.
3. Removes `/api` from the forwarded path, so FastAPI receives
   `/employees/`.

Configure another development backend in `frontend/.env`:

```dotenv
VITE_API_PROXY_TARGET=http://127.0.0.1:8080
```

After changing Vite environment or proxy settings, **restart the Vite dev
server**. Vite reads its configuration when it starts.

### Optional: call the backend directly

To bypass Vite's proxy, set this in `frontend/.env`:

```dotenv
VITE_API_URL=http://127.0.0.1:8080
```

The client will request `http://127.0.0.1:8080/employees/` directly. This is a
cross-origin browser request, so the backend's CORS allowlist must include the
frontend's exact origin. The current allowlist includes
`http://localhost:5173` and `http://127.0.0.1:5173`.

Prefer the proxy during local development: it avoids most CORS setup while
keeping the browser's API path relative.

> **Never put secrets in `VITE_*` variables.** Frontend environment variables
> are delivered to the browser and must be treated as public.

## 🪟 Run both apps on Windows

Open **two PowerShell terminals** in the project folder.

### Terminal 1 — backend

```powershell
uv sync
uv run fastapi dev --host 127.0.0.1 --port 8080
```

Check the API directly:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/employees/
```

Open [the interactive API docs](http://127.0.0.1:8080/docs) to try endpoints
without the frontend.

### Terminal 2 — frontend

```powershell
Set-Location .\frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`.
Confirm the header says **API connected**.

### If something does not connect

1. Confirm the API responds at `http://127.0.0.1:8080/docs`.
2. Confirm Vite is running and open the exact URL it printed.
3. Check `frontend/.env`: `VITE_API_PROXY_TARGET` should point to the running
   backend. If `VITE_API_URL` is set, it takes precedence and bypasses the
   proxy.
4. Restart Vite after editing its `.env` or `vite.config.ts`.
5. Inspect the browser developer tools **Network** tab. A request to
   `/api/employees/` should return JSON; a `404` may mean a path mismatch, and a
   connection error usually means the API is stopped or the target port is
   wrong.
6. When connecting directly from the browser, check the exact CORS origin in
   `main.py`.

## 🧰 Useful `uv` commands

`uv` manages the Python project environment and dependencies. Commands below
should be run from the repository root.

| Command | Purpose |
|:--|:--|
| `uv sync` | Create/update the project environment from `pyproject.toml` and `uv.lock` |
| `uv run fastapi dev --port 8080` | Run the development API without manually activating `.venv` |
| `uv add PACKAGE` | Add a runtime dependency and update the lockfile |
| `uv add --dev PACKAGE` | Add a development-only dependency |
| `uv remove PACKAGE` | Remove a dependency and update the lockfile |
| `uv lock --check` | Verify that the lockfile matches the project manifest |
| `uv python list` | See Python versions available to `uv` |
| `uv python pin 3.14` | Set the project's Python version pin |

### A few terms

- **`pyproject.toml`** is the human-edited project manifest: package metadata,
  Python compatibility, dependencies, and tool configuration.
- **`uv.lock`** records exact resolved dependency versions for repeatable
  installs. Commit it with dependency changes.
- **`.venv`** is the local virtual environment. It contains installed packages
  and should not be committed.
- **`uv run ...`** runs a command inside the project's environment. It avoids
  confusion about which global Python installation or `pip` is active.
- **`.python-version`** tells `uv` which Python version to use for this project.

Use `uv add` instead of installing an application dependency with bare `pip`;
otherwise the manifest and lockfile can drift away from what is installed.

## 📚 API and data notes

| Method | Path | Purpose |
|:--|:--|:--|
| `GET` | `/employees/` | List employees |
| `POST` | `/employees/` | Create an employee |
| `GET` | `/employees/{employee_id}` | Read one employee |
| `PATCH` | `/employees/{employee_id}` | Partially update an employee |
| `DELETE` | `/employees/{employee_id}` | Delete an employee |

Common statuses:

- `200` — successful read or update;
- `201` — employee created;
- `204` — employee deleted, with no response body;
- `404` — employee ID was not found;
- `409` — email address already exists;
- `422` — request data failed validation;
- `429` — shared per-IP rate limit exceeded;
- `500` — unexpected server failure; inspect backend logs for the details.

For manual tests, try the routes in `/docs`. The shared limit is only five
requests per minute per IP across employee endpoints, so repeated refreshes and
CRUD tests can temporarily result in `429`.

## 🛡️ Before adding features or deploying

This project is a learning/development app. Before putting real employee data
or exposing the service publicly, plan for:

1. **Authentication and authorization.** The current API has no login or
   permission checks. CORS does not protect an API from non-browser clients.
2. **Secret and data handling.** Do not commit credentials, real employee data,
   or private database files. Keep production secrets in the hosting platform's
   secret manager.
3. **Database migrations.** `SQLModel.metadata.create_all()` is convenient for
   learning and local startup, but it does not evolve existing schemas safely.
   Introduce Alembic migrations before making production schema changes.
4. **Shared rate-limit storage.** The current SlowAPI configuration uses its
   default local storage. Multiple API workers/instances need shared storage
   (commonly Redis) for a consistent global limit.
5. **SQL logging.** `database.py` currently enables SQLAlchemy `echo=True`.
   Useful while learning, but noisy and potentially revealing; disable or
   configure it appropriately before production.
6. **Validation parity.** Keep client-side validation friendly, but always
   enforce important rules in the API. Review `EmployeeUpdate` constraints
   before expanding update behavior.
7. **Automated tests.** There is no backend test suite in the project yet.
   Add focused tests for create/list/read/update/delete, validation failures,
   duplicate emails, and rate-limit behavior as the API grows.
8. **Salary meaning.** The form collects an annual salary, while the dashboard
   currently labels the sum as “Monthly payroll.” Decide whether to convert
   annual values to monthly amounts or change the dashboard label before using
   that figure.
9. **Feature placeholders.** The current navigation shows Overview,
   Departments, Reports, Help, and Sign out as disabled placeholders; there is
   no authentication or separate departments/report feature behind them yet.
10. **Pagination and sorting at scale.** The current API returns all employee
    records; pagination and server-side filtering become important as the
    dataset grows.

## ✅ A beginner-friendly way to make your next change

1. Write down what the user should be able to do.
2. Decide the API request/response shape and expected status codes.
3. Update the SQLModel/Pydantic models and database migration plan if data
   changes.
4. Implement and manually try the endpoint in `/docs`.
5. Connect the frontend form or view to the endpoint and show loading, success,
   empty, and error states.
6. Run the frontend checks:

   ```powershell
   Set-Location .\frontend
   npm run build
   npm run lint
   ```

7. Test both a successful path and a failure path. Confirm the browser Network
   tab shows the intended request, status, and response.

> **Rule of thumb:** the frontend helps the person; the backend protects the
> data. Never rely on frontend validation alone.

---

<div align="center">

**One small, understood change at a time. You’ve got this.** 💜

</div>
