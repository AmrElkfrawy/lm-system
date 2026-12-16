# Learnloom

A learning platform built with Django and React. Students take courses, teachers build them, and both can message each other in real time.

| Folder | What it is | Docs |
|--------|------------|------|
| `backend/` | Django REST API and WebSockets, with PostgreSQL and Redis | [README](backend/README.md), [full reference](backend/usage.md) |
| `frontend/` | React, TypeScript and Vite app | [README](frontend/README.md) |

## Run it locally

Backend, at `http://localhost:8000/api/`:

```bash
cd backend
cp .env.example .env    # then fill in the values
docker compose up --build
```

Frontend, at `http://localhost:5173`, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Students use `/`, teachers use `/teach`, and admins use Django admin at `http://localhost:8000/admin/`.
