# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Django 5.1 + DRF backend for a learning management system, with Django Channels (served by Daphne) for real-time messaging. PostgreSQL and Redis.

## Commands

The Compose service is `backend`. Use `run --rm` for one-off commands, or `exec` if the stack is already up.

```bash
docker compose up --build        # Postgres, Redis, Celery, Daphne on :8000 (migrates on start)

docker compose run --rm backend sh -c "python manage.py wait_for_db && pytest"
docker compose run --rm backend sh -c "pytest api/tests/apis/test_courses.py::test_owner_can_create_section"
docker compose run --rm backend sh -c "pytest -k enroll -v"

docker compose run --rm backend sh -c "black ."          # format
docker compose run --rm backend sh -c "black --check ."  # what CI runs

docker compose run --rm backend sh -c "python manage.py makemigrations"
docker compose run --rm backend sh -c "python manage.py seed_admin --email admin@example.com --password YourSecurePass1"

# After adding or changing a translated message: update api/locale/ar/LC_MESSAGES/django.po, fill in the
# new msgstr lines, then compile. Commit both django.po and django.mo (CI has no gettext tools).
docker compose run --rm backend sh -c "python manage.py makemessages -l ar --ignore='sandbox/*' --ignore='data seed/*' --ignore='api/tests/*' --no-obsolete"
docker compose run --rm backend sh -c "python manage.py compilemessages -l ar"
```

To run without Docker, `pip install -r requirements.txt` and drop the `docker compose ... sh -c` wrapper. Tests still need a reachable PostgreSQL (`DB_*` in `.env`, see `.env.example`) but not Redis. `REDIS_URL` defaults to host `redis`, so set it when running the server locally.

CI (`.github/workflows/checks.yml`) runs pytest and `black --check` on pushes that change `server/` (Markdown files excluded) or the workflow itself.

## Architecture

Everything domain-related lives in the single `api` app, split by layer:

- `apis/<domain>/` (`auth`, `admin`, `courses`, `messaging`, `notifications`, `payments`): views, serializers, URLs.
- `selectors/`: read queries. `services/`: writes, transactions, domain rules, broadcasts.
- `consumers/` + `routing.py`: WebSocket handlers, sitting on the same services and selectors.
- `models/`: one file per entity, re-exported from `models/__init__.py`. Import from `api.models`.

The layering is the intent but not uniform: many course views query the ORM and create objects (e.g. comments) directly. Put new business logic in services.

### Errors and permissions

- Services raise domain exception classes carrying a `message`; views translate them to HTTP status codes (see `_service_error_response` in `apis/messaging/views.py`). A new messaging exception must be added there or it falls through to 400.
- The DRF default permission is `IsAuthenticated`, so public endpoints must opt into `AllowAny`, usually per method via `get_permissions()`.
- Most views are `APIView`s, so object-level permissions from `permissions.py` do not run automatically. Call the local `_check_object_permission(self, request, PermissionClass, obj)` helper.
- Draft courses must stay hidden from everyone but the owning teacher and admins. Each read path checks this itself (`is_course_owner` / `get_course_for_view`).

### Languages

The website sends its language in `Accept-Language`, and `LocaleMiddleware` turns on English or Arabic for the request. Wrap every message a user can read in `gettext` as `_`. Use `gettext_lazy` for class attributes (permission and exception `message`s), which are created at import. Lazy texts are looked up when the response is rendered, so tests check `response.json()`, not `response.data`. Celery tasks run outside the request, so pass them `get_language()` and use `translation.override` (see `send_password_reset_email`).

### Auth

- Custom user model with email login and a `role` (student / teacher / admin). A `post_save` signal creates the matching `StudentProfile` or `TeacherProfile`.
- `VersionedJWTAuthentication` rejects tokens issued before `user.password_changed_at`. The WebSocket middleware (`consumers/middleware.py`) reuses it, taking the token from `?token=` or `Sec-WebSocket-Protocol`.
- The refresh token only travels in the HttpOnly `refresh_token` cookie, never in a response body. The frontend keeps the access token in memory.
- Every login path ends in `log_in` (`services/user.py`), which keeps blocked accounts out and turns self-deactivated ones back on.
- Google sign-in (`POST /api/auth/google/`) checks the ID token from Google's button with PyJWT and Google's published keys (`get_google_user`). It only creates an account when the sign-up page sends a role, accepts only Gmail and Workspace addresses, and refuses admins. Tests sign their own tokens and stub the key download.

### Uploaded files

`config/media.py` holds the default storage class and the `/media/` view. Any folder not listed in `PUBLIC` needs the signed link that `file.url` returns, so only put that URL in a response after checking access. With `DEBUG` off, Django only checks the link and nginx sends the file (`nginx/locations.conf`).

### Real-time messaging

- Messages are sent over REST, not WebSocket. The view calls the service, serializes the result, then calls `broadcast_message_event`. `send_message` itself does not broadcast.
- Channel-layer event types map to consumer methods by name (`chat.message.new` → `chat_message_new`). Every consumer in a group needs a handler for each event type sent to that group. `ChatConsumer` uses `conversation_{id}` and `TypingConsumer` uses `typing_{id}`, so neither gets the other's events.
- `ChatConsumer` and `PresenceConsumer` join their groups at connect time only, so conversations created later are picked up on reconnect.
- Presence is hybrid: a ref-counted connection count in Redis for online state, `UserPresence.last_seen` in PostgreSQL.

### Notifications

`services/notifications.py` decides who is told about what. Call its `notify_*` functions after saving something others should hear about. Once the save commits, each recipient's `user_{id}` group gets a `notification.new` event with no payload, which `ChatConsumer` passes on, and the website reloads its list.

### Background jobs

Celery tasks live in `api/tasks.py`, and `CELERY_BEAT_SCHEDULE` in the settings says when they run. The password reset email is also sent there (`send_password_reset_email`), so the forgot endpoint answers equally fast for unknown emails. The `worker` and `beat` services don't reload, so restart them after a change. `app.log` uses a `WatchedFileHandler` because `rotate_logs` renames it from another container.

### Test-mode switching

`config/settings.py` and `services/presence.py` check for `"pytest"` in `sys.argv` and swap Redis for an in-memory channel layer and presence store, and run Celery tasks at once (`CELERY_TASK_ALWAYS_EAGER`). `api/tests/conftest.py` resets that store and the throttle cache between tests. Test data comes from `api/tests/factories.py`. The consumer tests have their own `conftest.py` that closes DB connections opened by `database_sync_to_async` threads, so the test database can be dropped.

### Payments

`services/payment.py` opens a Stripe checkout, and the student pays on Stripe's page. The payment stays pending until Stripe's webhook says it was paid, and only the webhook enrolls the student. `confirm_payment` does that once, however often it runs. `start_checkout` also looks at the previous checkout, but only so nobody pays twice.

`enroll_student` doesn't check for a payment, so only call it for a free course or after one. Tests never reach Stripe: the `checkouts` fixture in `api/tests/conftest.py` stands in for it.

## Docs to keep in sync

`usage.md` is the full model, endpoint, and WebSocket reference. `postman/` holds the API collection. Update them along with `README.md` when the API changes. `progress/` and `.cursor/plans/` are historical phase notes, not current specification.
