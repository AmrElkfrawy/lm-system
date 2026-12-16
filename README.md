# Learnloom

A learning platform built with Django and React. Students take courses, teachers build them, and both can message each other in real time.

| Folder      | What it is                                                                 | Docs                                                            |
| ----------- | -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `backend/`  | Django REST API and WebSockets, with PostgreSQL and Redis                  | [README](backend/README.md), [full reference](backend/usage.md) |
| `frontend/` | React, TypeScript and Vite app                                             | [README](frontend/README.md)                                    |
| `nginx/`    | Production only: serves the app and uploads, and passes the rest to Django |                                                                 |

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

## Try the production setup

This runs the whole site in Docker the way a server would: nginx in front, the built app, and `DEBUG` off.

```bash
cp .env.example .env    # then fill in the values
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec backend \
  python manage.py seed_admin --email you@example.com --password YourSecurePass1
```

The site is at `http://localhost:8080`, with Django admin at `/admin/`. Its database is separate from the development one.

Run the second command again to update after changing the code.

Save a copy of the database regularly. Uploaded files are in the `learnloom_media` Docker volume, so copy that too.

```bash
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U postgres lmsdb > backup.sql
```
