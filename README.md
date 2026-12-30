<div align="center">

<img src="client/public/favicon.svg" width="72" alt="">

# Learnloom

**An online learning platform where students take courses, teachers build them, and both talk in real time.**

[![Backend checks](https://github.com/AmrElkfrawy/lm-system/actions/workflows/checks.yml/badge.svg)](https://github.com/AmrElkfrawy/lm-system/actions/workflows/checks.yml)
[![Frontend checks](https://github.com/AmrElkfrawy/lm-system/actions/workflows/frontend.yml/badge.svg)](https://github.com/AmrElkfrawy/lm-system/actions/workflows/frontend.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0d6b4a.svg)](LICENSE)

[Features](#features) · [Architecture](#architecture) · [Getting started](#getting-started) · [Documentation](#documentation)

<img src="docs/home.webp" width="860" alt="The Learnloom home page: the title Learn something, Teach something, above a preview of a video lesson">

</div>

## Features

**For students**

- Browse and search courses, filter them by category and price, and open free preview lessons without an account
- Enroll for free, or pay by card on Stripe's checkout page
- Learn from video and PDF lessons, with progress tracking and a button to continue where you left off
- Review courses, comment on lessons, and message teachers

**For teachers**

- Build courses from sections and lessons, and keep them as drafts until they are ready
- Set a price, or offer the course for free
- Follow students and earnings on a dashboard, month by month
- Get notified about enrollments, reviews and comments

**For everyone**

- Real-time messaging with attachments, read receipts, typing indicators and online status
- Sign-in with email or Google, and password reset by email
- English and Arabic, with a full right-to-left layout
- Light and dark themes

Admins manage users, categories and payments in Django admin.

## Tech stack

| Layer           | Technology                                                               |
| --------------- | ------------------------------------------------------------------------ |
| Frontend        | React 19, TypeScript, Vite, React Router, TanStack Query, Redux Toolkit  |
| Backend         | Python 3.11, Django 5.1, Django REST Framework                           |
| Real time       | Django Channels on Daphne, Redis                                         |
| Background jobs | Celery, Celery Beat                                                      |
| Database        | PostgreSQL 17                                                            |
| Integrations    | Stripe Checkout, Google sign-in                                          |
| Infrastructure  | Docker Compose, nginx, GitHub Actions                                    |
| Tests           | pytest, Vitest, Testing Library                                          |

## Architecture

In production, everything runs in Docker, and nginx is the only container open to the outside. The services are defined in [docker-compose.prod.yml](docker-compose.prod.yml).

<img src="docs/architecture.svg" width="100%" alt="The browser and Stripe reach nginx, which passes requests to Django. Django uses PostgreSQL, Redis and the upload volumes, and talks to Stripe and Google. Celery Beat adds jobs to Redis, and the Celery worker runs them and sends password reset emails.">

nginx decides who answers each address:

| Address                    | Answered by                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| `/api/`, `/admin/`, `/ws/` | Django                                                            |
| `/media/`                  | Django checks that the link is allowed, then nginx sends the file |
| `/static/`                 | nginx, from the files Django collected at startup                 |
| Everything else            | nginx, with the React app                                         |

## Getting started

You need [Docker](https://docs.docker.com/get-docker/), and [Node.js](https://nodejs.org) 22 for the frontend.

### Development

1. Start the backend. The API runs at `http://localhost:8000/api/`.

   ```bash
   cd server
   cp .env.example .env    # then fill in the values
   docker compose up --build
   ```

2. In a second terminal, start the frontend at `http://localhost:5173`.

   ```bash
   cd client
   npm install
   npm run dev
   ```

3. Create an admin account, from the `server/` folder.

   ```bash
   docker compose exec backend python manage.py seed_admin \
     --email you@example.com --password YourSecurePass1
   ```

| Who      | Address                        |
| -------- | ------------------------------ |
| Students | `http://localhost:5173`        |
| Teachers | `http://localhost:5173/teach`  |
| Admins   | `http://localhost:8000/admin/` |

Payments and Google sign-in need their own keys. See [Payments](server/README.md#payments) and [Google sign-in](server/README.md#google-sign-in).

### Production

This runs the whole site the way a server would: nginx in front, the built app, and `DEBUG` off. Run it from the main folder.

```bash
cp .env.example .env    # then fill in the values
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec backend \
  python manage.py seed_admin --email you@example.com --password YourSecurePass1
```

The site is at `http://localhost:8080`, with Django admin at `/admin/`. Its database is separate from the development one.

## Tests

GitHub Actions runs these checks on every push that changes the code they cover.

```bash
# Backend, from server/
docker compose run --rm backend sh -c "python manage.py wait_for_db && pytest"
docker compose run --rm backend sh -c "black --check ."

# Frontend, from client/
npm run lint
npm test
npm run build
```

## Documentation

| Folder    | What it is                                                                 | Read more                                                                                           |
| --------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `server/` | Django REST API and WebSockets                                             | [Backend guide](server/README.md), [full reference](server/usage.md), [Postman](server/postman/README.md) |
| `client/` | React app                                                                  | [Frontend guide](client/README.md)                                                                  |
| `nginx/`  | Production only: serves the app and uploads, and passes the rest to Django |                                                                                                     |

## Roadmap

- [ ] Host the site on an AWS EC2 server
- [ ] Serve it over HTTPS on its own domain
- [ ] Store uploaded files in AWS S3 instead of on the server's disk

## License

Released under the [MIT License](LICENSE).
