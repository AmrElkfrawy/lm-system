# Learnloom

A learning platform built with Django and React. Students take courses, teachers build them, and both can message each other in real time.

| Folder      | What it is                                                                 | Docs                                                            |
| ----------- | -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `backend/`  | Django REST API and WebSockets, with PostgreSQL and Redis                  | [README](backend/README.md), [full reference](backend/usage.md) |
| `frontend/` | React, TypeScript and Vite app                                             | [README](frontend/README.md)                                    |
| `nginx/`    | Production only: serves the app and uploads, and passes the rest to Django |                                                                 |

## Architecture

### Production

Everything runs in Docker, and nginx is the only container open to the outside. 
The services are in [docker-compose.prod.yml](docker-compose.prod.yml).

```mermaid
flowchart TB
    browser([Browser])
    stripe([Stripe])
    email([Email server])
    google([Google])

    subgraph docker [Docker]
        web["<b>web</b><br/>nginx and the built React app"]
        backend["<b>backend</b><br/>Django on Daphne, port 8000"]
        worker["<b>worker</b><br/>Celery: runs background jobs"]
        beat["<b>beat</b><br/>Celery Beat: schedules the jobs"]
        redis[("<b>redis</b>")]
        db[("<b>db</b><br/>PostgreSQL")]
        files[/"<b>media</b> and <b>static</b> volumes<br/>uploads, admin CSS and scripts"/]
    end

    browser -->|"HTTP and WebSocket, port 8080"| web
    browser -->|"Continue with Google"| google
    stripe -->|"payment webhook"| web
    web -->|"/api /media /admin /ws"| backend
    web -->|"reads"| files
    backend -->|"writes"| files
    backend -->|"all data"| db
    backend -->|"live messages, who is online"| redis
    backend -->|"creates checkouts"| stripe
    backend -->|"password reset codes"| email
    backend -->|"its public keys, to check Google sign-ins"| google
    beat -->|"adds jobs"| redis
    redis -->|"hands out jobs"| worker
    worker -->|"deletes old notifications"| db
```

What nginx does with each address:

| Address                    | Answered by                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| `/api/`, `/admin/`, `/ws/` | Django                                                            |
| `/media/`                  | Django checks that the link is allowed, then nginx sends the file |
| `/static/`                 | nginx, from the files Django collected at startup                 |
| Everything else            | nginx, with the React app                                         |

### Development

There is no nginx. The Vite dev server runs on your computer and passes requests on to Django in Docker.
The services are in [backend/docker-compose.yml](backend/docker-compose.yml).

```mermaid
flowchart LR
    browser([Browser]) -->|"port 5173"| vite["<b>Vite</b><br/>React app"]
    browser -->|"/admin, port 8000"| backend

    subgraph docker [Docker]
        backend["<b>backend</b><br/>Django runserver"]
        worker["<b>worker</b> and <b>beat</b><br/>Celery"]
        redis[("<b>redis</b>")]
        db[("<b>db</b><br/>PostgreSQL")]
    end

    vite -->|"/api /media /ws"| backend
    backend --> db
    backend --> redis
    worker <--> redis
    worker --> db
```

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

To show "Continue with Google" on the log in and sign up pages, follow [Google sign-in](backend/README.md#google-sign-in).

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
