# Learnloom backend

A Django REST Framework backend for an online learning platform with role-based auth, course catalog, enrollment, progress tracking, reviews, comments, and real-time messaging.

## Features

- **Auth & profiles** — JWT login, Google sign-in, student/teacher/admin roles, profiles, avatars, OTP password reset
- **Courses** — Draft/publish workflow, sections & lessons (video/PDF), categories, thumbnails
- **Enrollment & payments** — Free enroll or card payment with Stripe, progress tracking, lesson completion
- **Social** — Course reviews and lesson comments, both with replies
- **Notifications** — Teachers hear about enrollments, reviews and comments; students about replies
- **Messaging** — Chat requests, 1:1 conversations, attachments, read receipts, typing & presence (WebSocket)
- **Admin** — User management, categories, interests, skills, teacher verification
- **Languages** — Error messages and the password reset email in English or Arabic, chosen by `Accept-Language`

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Django 5.1, DRF 3.15 |
| Auth | Simple JWT (access 15 min, refresh 7 days) |
| Database | PostgreSQL |
| Real-time | Django Channels, Daphne, Redis |
| Background jobs | Celery, Celery Beat |
| Payments | Stripe Checkout |
| Testing | pytest, factory-boy |

## Quick start (Docker)

```bash
# 1. Copy env and configure
cp .env.example .env
# Edit .env: DB_*, SECRET_KEY, optional EMAIL_* for password reset, the Stripe keys to sell courses,
# and GOOGLE_CLIENT_ID for Google sign-in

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

Obtain tokens via `POST /api/auth/register/`, `POST /api/auth/login/` or [`POST /api/auth/google/`](#google-sign-in). All three return the access token and set the refresh token as an HttpOnly cookie. `POST /api/auth/token/refresh/` uses that cookie to give you a new access token, and `POST /api/auth/logout/` stops it from working and deletes it.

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

See **[usage.md](usage.md#rest-api-reference)** for full documentation: every model, file structure rationale, user flows, and complete API reference.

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
| `/api/notifications/` | Your notifications: list, mark as read, delete |
| `/api/payments/` | The webhook that Stripe calls after a payment |
| `ws/chat/` | Real-time messages & delivery acks |
| `ws/typing/{id}/` | Typing indicators |
| `ws/presence/` | Live online/offline updates |

## Payments

Students pay by card on Stripe's own page, so card details never reach this server. After a payment, Stripe calls `POST /api/payments/webhook/`, and only that call enrolls the student.

Set `STRIPE_SECRET_KEY` and `WEBHOOK_SECRET` in `.env`, then restart the backend. While the key starts with `sk_test_`, nobody is charged, and you pay with the card `4242 4242 4242 4242`, any future date and any security code.

### On your own computer

Stripe can't call `localhost`. To use payments locally, set up a tunnel with [ngrok](https://ngrok.com), which gives your computer a public address:

1. Create a free ngrok account, install ngrok, and save your token with `ngrok config add-authtoken <your token>`.
2. Run `ngrok http 8000`, and keep it running. It shows an address such as `https://your-name.ngrok-free.dev`.
3. In the Stripe dashboard, add a webhook for `checkout.session.completed` and `payment_intent.succeeded`. Its address is the one from ngrok plus `/api/payments/webhook/`, with the slash at the end.
4. Set `WEBHOOK_SECRET` to the signing secret of that webhook, and restart the backend.

The ngrok address stays the same, so next time you only need step 2.

Without a tunnel, you can [send the callback yourself](postman/README.md#stripe-callbacks) with Postman.

### On a real server

1. Put the site behind HTTPS. Whatever sits in front of nginx must send `X-Forwarded-Proto: https` (ngrok does), so Django admin accepts logins and the links Django builds start with `https://`.
2. Set `STRIPE_SECRET_KEY` to the live key.
3. In the Stripe dashboard, add a webhook for the same two events. Its address is `https://<your domain>/api/payments/webhook/`. Set `WEBHOOK_SECRET` to its signing secret.

If the webhook doesn't answer, Stripe tries again for up to three days. You can also open the event in the Stripe dashboard and click **Resend**. Until it arrives, the student isn't enrolled, and can't pay again by mistake.

Refunds are made in the Stripe dashboard. The student keeps the course until you delete their enrollment in Django admin.

## Google sign-in

The log in and sign up pages show Google's "Continue with Google" button. Google gives the page a signed token, the page sends it to `POST /api/auth/google/`, and the backend checks it with Google's public keys. The answer is the same as from `/api/auth/login/`.

- Accounts are only created from the sign up page, with the role picked there. On the log in page, Google only logs in accounts that already exist.
- Only Gmail and Google Workspace addresses are accepted. For other addresses, Google doesn't vouch that the person still owns them.
- Admin accounts can't use it.
- An account made this way has no password. Its owner can set one with "Forgot your password?", which they need before changing the password or deactivating the account.

To set it up:

1. In [Google Cloud Console](https://console.cloud.google.com), open **Google Auth Platform**. Fill in **Branding**, and under **Audience** add yourself as a test user.
2. Under **Clients**, create a **Web application** client. Its **Authorized JavaScript origins** are the addresses the site runs at: `http://localhost` and `http://localhost:5173` for development, `http://localhost:8080` for the production setup, and later `https://<your domain>`. It needs no redirect URIs, and the site doesn't use its client secret.
3. Put the client ID in `GOOGLE_CLIENT_ID` in `server/.env`, and in `VITE_GOOGLE_CLIENT_ID` in `client/.env.local`. For the production setup, it goes in `GOOGLE_CLIENT_ID` in the `.env` next to `docker-compose.prod.yml`.
4. Restart the backend and `npm run dev`.

While the app is in testing, only its test users can sign in. To let everyone in, click **Publish app** under **Audience**. Google doesn't review apps that only ask for the name and email address.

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
`CELERY_BEAT_SCHEDULE`. The password reset email is also sent by the worker, so reset emails
only go out while `worker` is running.

| Job | When | What |
|-----|------|------|
| `send_password_reset_email` | Someone asks for a reset code | Creates the code and emails it, trying again up to 3 times if the mail server fails |
| `rotate_logs` | Sunday 03:00 UTC | Renames `logs/app.log` with the date and keeps the newest 8 |
| `delete_old_notifications` | Sunday 04:00 UTC | Deletes the notifications stored for more than 7 days |
| `delete_expired_tokens` | Sunday 05:00 UTC | Deletes the stored refresh tokens that have expired |

```bash
# Run a job now
docker compose exec worker celery -A config call api.tasks.rotate_logs
```

Restart `worker` and `beat` after changing a job. They don't reload by themselves.

### Translations

The Arabic texts are in `api/locale/ar/LC_MESSAGES/`. After adding or changing a message wrapped in `gettext`, update `django.po`, fill in the new `msgstr` lines, then compile it. Commit both `django.po` and `django.mo`.

```bash
docker compose run --rm backend sh -c "python manage.py makemessages -l ar --ignore='sandbox/*' --ignore='data seed/*' --ignore='api/tests/*' --no-obsolete"
docker compose run --rm backend sh -c "python manage.py compilemessages -l ar"
```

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
| `STRIPE_SECRET_KEY` | Stripe's secret key, `sk_test_...` or `sk_live_...` |
| `WEBHOOK_SECRET` | Signing secret of the Stripe webhook, `whsec_...` |
| `GOOGLE_CLIENT_ID` | Client ID for Google sign-in, `....apps.googleusercontent.com` |

## Roles

| Role | Capabilities |
|------|--------------|
| **Student** | Enroll, track progress, review courses, comment, chat |
| **Teacher** | Create/manage own courses, moderate lesson comments |
| **Admin** | Full admin API, bypass most ownership checks |

## Documentation

- **[usage.md](usage.md#rest-api-reference)** — Models, architecture, flows, and complete API reference
- **[postman/](postman/)** — Postman collection + local environment (import and run **Auth → Login** first)

## License

Private / project use — adjust as needed.
