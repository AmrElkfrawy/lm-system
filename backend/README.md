# Learnloom backend

A Django REST Framework backend for an online learning platform with role-based auth, course catalog, enrollment, progress tracking, reviews, comments, and real-time messaging.

## Features

- **Auth & profiles** — JWT login, student/teacher/admin roles, profiles, avatars, OTP password reset
- **Courses** — Draft/publish workflow, sections & lessons (video/PDF), categories, thumbnails
- **Enrollment & payments** — Free enroll or mock paid purchase, progress tracking, lesson completion
- **Social** — Course reviews and lesson comments, both with replies
- **Notifications** — Teachers hear about enrollments, reviews and comments; students about replies
- **Messaging** — Chat requests, 1:1 conversations, attachments, read receipts, typing & presence (WebSocket)
- **Admin** — User management, categories, interests, skills, teacher verification

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Django 5.1, DRF 3.15 |
| Auth | Simple JWT (access 15 min, refresh 7 days) |
| Database | PostgreSQL |
| Real-time | Django Channels, Daphne, Redis |
| Background jobs | Celery, Celery Beat |
| Testing | pytest, factory-boy |

## Quick start (Docker)

```bash
# 1. Copy env and configure
cp .env.example .env
# Edit .env: DB_*, SECRET_KEY, optional EMAIL_* for password reset

# 2. Start services (Postgres, Redis, Daphne, Celery)
docker compose up --build

# 3. Seed an admin (inside the backend container)
docker compose exec backend python manage.py seed_admin \
  --email admin@example.com --password YourSecurePass1
```

API base URL: `http://localhost:8000/api/`

Media files (avatars, course thumbnails, lesson uploads): `http://localhost:8000/media/`. Lesson files and message attachments only open with the signed links the API returns, which last one to two days.

## Quick start (local)

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Ensure PostgreSQL and Redis are running; set .env vars
python manage.py migrate
python manage.py seed_admin --email admin@example.com --password YourSecurePass1
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

## Authentication

All protected REST endpoints require:

```
Authorization: Bearer <access_token>
```

Obtain tokens via `POST /api/auth/register/` or `POST /api/auth/login/`. Both return the access token and set the refresh token as an HttpOnly cookie. `POST /api/auth/token/refresh/` uses that cookie to give you a new access token, and `POST /api/auth/logout/` deletes it.

WebSocket connections authenticate with JWT:

```
ws://localhost:8000/ws/chat/?token=<access_token>
```

## Project layout (summary)

```
api/
├── models/          # Database schema
├── selectors/       # Read/query logic
├── services/        # Business logic & writes
├── apis/            # REST views, serializers, URLs
├── consumers/       # WebSocket handlers
├── permissions.py   # Role & object-level gates
└── tests/           # pytest suite
config/              # Django settings, ASGI/WSGI, root URLs
```

See **[usage.md](usage.md)** for full documentation: every model, file structure rationale, user flows, and complete API reference.

## API overview

| Prefix | Purpose |
|--------|---------|
| `/api/auth/` | Register, login, profile, password reset |
| `/api/admin/` | Admin CRUD (users, categories, interests, skills) |
| `/api/categories/` | Public category list |
| `/api/courses/` | Catalog, enrollment, lessons, progress, reviews |
| `/api/chat-requests/` | Start a conversation with another user |
| `/api/conversations/` | Messaging threads & messages |
| `/api/presence/` | Online status & last seen |
| `/api/notifications/` | Your notifications, and marking them as read |
| `ws/chat/` | Real-time messages & delivery acks |
| `ws/typing/{id}/` | Typing indicators |
| `ws/presence/` | Live online/offline updates |

## Common commands

The backend service in `docker-compose.yml` is named `backend`. Run one-off commands with
`docker compose run --rm backend sh -c "..."` (no lingering container) or, if the stack is already
up, `docker compose exec backend sh -c "..."`. Local (venv) equivalents are listed alongside.

### Linting & formatting (black)

```bash
# Format all code
docker compose run --rm backend sh -c "black ."

# Check only, no changes (useful in CI)
docker compose run --rm backend sh -c "black --check ."

# Local
black .
black --check .
```

### Testing (pytest)

```bash
# Full suite
docker compose run --rm backend sh -c "pytest"

# Verbose
docker compose run --rm backend sh -c "pytest -v"

# A single file or test
docker compose run --rm backend sh -c "pytest api/tests/apis/test_auth.py -v"
docker compose run --rm backend sh -c "pytest api/tests/apis/test_courses.py::test_list_courses"

# Local
pytest
pytest api/tests/apis/test_auth.py api/tests/apis/test_courses.py -v
```

### Migrations

```bash
# Create migrations after changing models
docker compose run --rm backend sh -c "python manage.py makemigrations"

# Apply migrations
docker compose run --rm backend sh -c "python manage.py migrate"

# Local
python manage.py makemigrations
python manage.py migrate
```

> The `backend` service already runs `migrate` on startup (see `docker-compose.yml`), so you mainly
> need `makemigrations` after editing models, then restart or run `migrate`.

### Seeding an admin

```bash
docker compose run --rm backend sh -c "python manage.py seed_admin \
  --email admin@example.com --password YourSecurePass1"

# Local
python manage.py seed_admin --email admin@example.com --password YourSecurePass1
```

### Background jobs

The `worker` service runs the jobs in `api/tasks.py`, and `beat` starts them on the schedule in
`CELERY_BEAT_SCHEDULE`.

| Job | When | What |
|-----|------|------|
| `rotate_logs` | Sunday 03:00 UTC | Renames `logs/app.log` with the date and keeps the newest 8 |
| `delete_old_notifications` | Sunday 04:00 UTC | Deletes the notifications stored for more than 7 days |

```bash
# Run a job now
docker compose exec worker celery -A config call api.tasks.rotate_logs
```

Restart `worker` and `beat` after changing a job. They don't reload by themselves.

### Other useful commands

```bash
# Wait for the database to be ready (used in container startup)
docker compose run --rm backend sh -c "python manage.py wait_for_db"

# Django shell
docker compose run --rm backend sh -c "python manage.py shell"

# Create a full Django superuser (interactive)
docker compose exec backend python manage.py createsuperuser

# Collect static files
docker compose run --rm backend sh -c "python manage.py collectstatic --noinput"
```

## Environment variables

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | Django secret key |
| `DEBUG` | `True` / `False` |
| `ALLOWED_HOSTS` | Comma-separated hosts (default `*`) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL |
| `REDIS_URL` | Redis for Channels (default `redis://redis:6379/0`) |
| `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_PORT` | SMTP for OTP emails |
| `EMAIL_BACKEND` | Override mail backend (optional) |
| `DEFAULT_FROM_EMAIL` | From address for system emails |

## Roles

| Role | Capabilities |
|------|--------------|
| **Student** | Enroll, track progress, review courses, comment, chat |
| **Teacher** | Create/manage own courses, moderate lesson comments |
| **Admin** | Full admin API, bypass most ownership checks |

## Documentation

- **[usage.md](usage.md)** — Models, architecture, flows, and complete API reference
- **[postman/](postman/)** — Postman collection + local environment (import and run **Auth → Login** first)

## License

Private / project use — adjust as needed.
