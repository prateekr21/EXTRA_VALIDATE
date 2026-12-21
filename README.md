# Extra Validate

A responsive used-car marketplace with a React/TypeScript frontend and FastAPI backend. Marketplace listings, user accounts, login sessions, and account-owned vehicle profiles are stored in a relational database.

## Local development (Windows)

Install the Python dependencies once:

```powershell
& '.\.venv\Scripts\python.exe' -m pip install -r backend\requirements.txt
```

Start the API and frontend in separate terminals from the project root:

```powershell
npm run dev:api
```

```powershell
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). The backend API documentation is at `http://127.0.0.1:8000/docs`; its health check is at `/api/health`.

## Database configuration

The backend defaults to SQLite and creates `backend\extra_validate.db` with fictional demo listings on first startup. It creates database tables for accounts, sessions, and vehicles automatically. Passwords are stored as salted PBKDF2 hashes; browser sessions use HttpOnly cookies. Set `COOKIE_SECURE=true` when serving the API over HTTPS. Set `DATABASE_URL` to use another SQLAlchemy database URL. For PostgreSQL, install the included Psycopg driver and set:

```text
DATABASE_URL=postgresql+psycopg://username:password@localhost:5432/extra_validate
```

Set environment variables in the backend process environment; `.env.example` documents the supported URL formats. Do not commit credentials.

## Production build

```powershell
npm run build
```

## Accounts and vehicles

Create an account or sign in from the header. Signed-in users can add vehicles from the dashboard or the Insurance & History page; those vehicle profiles are private to the account that created them. Existing marketplace demo listings remain public. The listing creation API requires a signed-in session.

## Demo notice

Listings are sample data. Insurance and vehicle-history records are not independently verified, and account features are a prototype rather than a production identity system. Use HTTPS and set `COOKIE_SECURE=true` before deployment; do not expose the demo API publicly.
