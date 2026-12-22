# LMS Backend — Usage & Reference

Complete guide to models, architecture, flows, and every API endpoint.

---

## Table of contents

1. [Architecture](#architecture)
2. [File structure](#file-structure)
3. [Models](#models)
4. [User flows](#user-flows)
5. [REST API reference](#rest-api-reference)
6. [WebSocket API reference](#websocket-api-reference)
7. [Permissions cheat sheet](#permissions-cheat-sheet)
8. [Common patterns for clients](#common-patterns-for-clients)

---

## Architecture

The codebase follows a **layered Django pattern** so HTTP/WebSocket handlers stay thin and business rules live in one place.

```
Client (REST / WebSocket)
        │
        ▼
   api/apis/          ← Views, serializers, URL routing (transport layer)
        │
        ├── api/selectors/   ← Read-only queries (no side effects)
        └── api/services/    ← Writes, transactions, domain rules, broadcasts
                │
                ▼
           api/models/       ← Database schema
```

**Why this split?**

| Layer | Responsibility | Why separate |
|-------|----------------|--------------|
| **Models** | Tables, constraints, relations | Single source of truth for data shape |
| **Selectors** | Optimized reads, filtering, annotations | Reusable queries; views don't embed ORM |
| **Services** | Enroll, send message, reset password, etc. | Testable business logic; same rules for REST & WS |
| **APIs** | HTTP status codes, serialization, permissions | Swap transport without touching domain |

Real-time messaging adds **consumers** (`api/consumers/`) on top of services, using Redis channel layers to push events to connected clients.

---

## File structure

```
django-lms/
├── config/
│   ├── settings.py       # Django + DRF + JWT + Redis + email config
│   ├── urls.py           # Root URL includes: auth, admin, courses, messaging, notifications, payments
│   ├── celery.py         # Celery app for background jobs
│   ├── asgi.py           # HTTP + WebSocket (Channels + JWT middleware)
│   ├── media.py          # Signed links to private uploads, and the view that checks them
│   └── wsgi.py           # WSGI fallback (not used when running Daphne)
│
├── api/
│   ├── models/           # One file per domain entity (see Models section)
│   ├── migrations/       # Django schema migrations
│   │
│   ├── selectors/        # Read queries
│   │   ├── user.py       # get_user_by_email
│   │   ├── profile.py    # get_profile_for_user
│   │   ├── course.py     # get_published_courses, get_course_for_view, is_enrolled
│   │   ├── enrollment.py # get_enrolled_courses
│   │   ├── progress.py   # get_course_progress
│   │   └── messaging.py  # conversations, messages, unread counts, presence partners
│   │
│   ├── services/         # Business logic
│   │   ├── user.py       # Register, login tokens, OTP password reset
│   │   ├── profile.py    # Profile updates, avatar, teacher verification
│   │   ├── enrollment.py # enroll_student
│   │   ├── payment.py    # Stripe checkouts, and enrolling once they are paid
│   │   ├── progress.py   # mark_lesson_complete / incomplete
│   │   ├── messaging.py  # Chat requests, messages, receipts, broadcasts
│   │   ├── notifications.py # Who is told about what
│   │   └── presence.py   # Redis-backed online state + DB last_seen
│   │
│   ├── apis/             # REST endpoints grouped by domain
│   │   ├── auth/         # Register, login, me, password, avatar
│   │   ├── admin/        # Admin-only ViewSets
│   │   ├── courses/      # Catalog, enrollment, lessons, reviews, comments
│   │   ├── messaging/    # Chat, conversations, messages, presence REST
│   │   ├── notifications/ # Your own notifications
│   │   └── payments/     # Stripe webhook
│   │
│   ├── consumers/        # WebSocket
│   │   ├── chat.py       # ChatConsumer, TypingConsumer, PresenceConsumer
│   │   └── middleware.py # JWT auth from query string or subprotocol
│   │
│   ├── tasks.py          # Weekly jobs: rotate the logs, delete old notifications
│   ├── routing.py        # WebSocket URL patterns
│   ├── permissions.py    # IsStudent, IsCourseOwner, IsEnrolledOrPreview, etc.
│   ├── authentication.py # JWT invalidation after password change
│   ├── signals.py        # Auto-create StudentProfile / TeacherProfile on register
│   ├── admin.py          # Django admin registrations
│   └── tests/            # pytest (apis/, services/, models/, consumers/)
│
├── docker-compose.yml    # backend + celery worker and beat + postgres + redis
├── dockerfile
├── requirements.txt
├── pytest.ini
├── README.md             # Quick start
└── usage.md              # This file
```

**Why `apis/` sub-packages?** Each domain (auth, courses, messaging, admin) owns its views, serializers, and URLs. Adding a new feature means adding a folder instead of one giant `views.py`.

**Why `consumers/` separate from `apis/`?** WebSockets use async handlers and channel groups; keeping them apart avoids mixing sync REST with async WS code.

**Why `progress/` docs in repo?** Historical phase notes (`progress/phase_*.md`) — optional reading, not required to run the app.

---

## Models

### Auth & identity

#### `User`
Custom user model (email login, no username).

| Field | Purpose |
|-------|---------|
| `email` | Unique login identifier (login ignores capitals) |
| `first_name`, `last_name` | Display name |
| `role` | `student`, `teacher`, or `admin` |
| `password_changed_at` | Invalidates old JWTs after password change |
| `is_active` | Soft deactivation |
| `self_deactivated` | The user turned the account off themselves, so logging in turns it back on |

**Why:** LMS needs three distinct personas with different API capabilities. Email-as-username fits a modern SPA/mobile client.

#### `StudentProfile` / `TeacherProfile`
One-to-one extension tables created automatically via signals when a user registers.

| StudentProfile | TeacherProfile |
|----------------|----------------|
| bio, avatar, education_level, learning_goal | bio, avatar, headline, years_of_experience |
| M2M → `Interest` | M2M → `Skill` |
| | website, linkedin, `is_verified` |

**Why:** Profile fields differ by role. Split tables avoid nullable columns that only apply to one role.

#### `Interest` / `Skill`
Normalized tags for student interests and teacher skills. Managed by admin; referenced by profile M2M.

**Why:** Reusable catalog for filtering/recommendations later; admin controls vocabulary.

#### `PasswordResetCode`
Stores hashed OTP, attempt count, expiry, and one-time reset token after verification.

**Why:** Secure password recovery without exposing whether an email exists (forgot endpoint always returns 200).

#### `UserPresence`
Persists `last_seen` timestamp in PostgreSQL when a user goes fully offline.

**Why:** Online status lives in Redis (fast, ref-counted connections); last_seen is durable history for "last active" UI.

---

### Courses & content

#### `Category`
Course taxonomy (name, slug). Admin-managed.

**Why:** Catalog filtering and organization on the public course list.

#### `Course`
A teachable product owned by one teacher.

| Field | Purpose |
|-------|---------|
| `teacher` | Owning teacher |
| `title`, `description`, `thumbnail` | Marketing & catalog |
| `category` | Optional classification |
| `price` | `0` = free, otherwise `0.50` or more (Stripe's minimum) |
| `status` | `draft` or `published` |

**Why:** Draft lets teachers build content before students see it. Price on the course drives enrollment/payment flow.

#### `Section`
Chapter/module within a course. Ordered container for lessons.

Sections and lessons are sorted by `order`. Leave it out when creating one to put it last. If several share the same number, the last one modified comes first.

**Why:** Real courses aren't flat lists; sections group lessons logically.

#### `Lesson`
Atomic learning unit (video or PDF file).

| Field | Purpose |
|-------|---------|
| `content_type` | `video` or `pdf` |
| `video` / `pdf` | File storage |
| `duration_seconds` | UI progress bars |
| `order` | Sort within section |
| `is_free` | Preview without enrollment |

**Why:** Supports mixed media. Free preview lessons drive conversion before purchase.

---

### Enrollment & commerce

#### `Enrollment`
Links `student` + `course`. Unique together.

**Why:** Single source of truth for "can this student access paid content?"

#### `Payment`
Record of a course purchase (amount, status, provider, UUID reference, the Stripe checkout where it can be paid, and `paid_at`).

**Why:** It stays `pending` until Stripe's webhook says it was paid. Only then is the student enrolled, and only once, however often Stripe calls. Payments are kept for refunds and earnings, so a course or student with payments can't be deleted.

#### `LessonProgress`
Per-student, per-lesson completion flag and `completed_at`.

**Why:** Powers `/courses/{id}/progress/` percent-complete and resume UX.

---

### Social

#### `Review`
One review per student per course (rating 1–5, optional comment).

**Why:** Trust signal on catalog; `average_rating` annotated on course list.

#### `ReviewReply`
An answer under a review. Replies can be deleted, but not edited or answered.

**Why:** Lets the teacher thank a student or clear something up where everyone can read it.

#### `Comment`
Lesson discussion with optional `parent` for **one level** of replies.

**Why:** Q&A on lessons without infinite nesting complexity.

#### `Notification`
Tells a `recipient` what an `actor` did (`kind`) in a `course`, and in which `lesson` if there is one. [Who is notified](#7-notifications) lists every case.

**Why:** Teachers and students don't have to look through their courses for news.

---

### Messaging

#### `ChatRequest`
Student/teacher asks to chat with another user (`pending` → `accepted` / `rejected`).

**Why:** Users don't message strangers by default; consent gate before a conversation exists.

#### `Conversation`
Canonical 1:1 thread between two users (`user_a`, `user_b` with normalized pair ordering).

**Why:** Enforces exactly one thread per user pair; `last_message_at` sorts the inbox.

#### `ConversationParticipant`
Per-user read cursor (`last_read_message`, `last_read_at`) for unread counts.

**Why:** Sidebar badge counts messages after your last read pointer, excluding your own sends.

#### `Message`
Text and/or attachment (image, PDF, Word), optional `reply_to`, soft delete & edit flags.

**Why:** Full chat UX with media; soft delete preserves thread integrity.

#### `MessageReceipt`
Per-recipient `delivered_at` and `seen_at`.

**Why:** WhatsApp-style ticks; sender knows when message was delivered/read.

---

## User flows

### 1. Registration & login

```mermaid
sequenceDiagram
    participant C as Client
    participant API as /api/auth/

    C->>API: POST /register/ {email, password, role}
    API-->>C: 201 {tokens, user}
    Note over C: Keep the access token in memory. The refresh token is an HttpOnly cookie.

    C->>API: GET /me/ (Bearer access)
    API-->>C: {user with profile}

    C->>API: POST /token/refresh/ (cookie)
    API-->>C: {tokens}
```

**Google sign-in:** `POST /google/ {credential, role?}` answers like `/login/`. See the example below.

**Password reset (OTP):**

1. `POST /password/forgot/` → email with 6-digit code, sent by the Celery worker (always 200)
2. `POST /password/verify-code/` → `{reset_token}`
3. `POST /password/reset/` → password updated; old JWTs invalid

### 2. Teacher creates a course

```mermaid
flowchart LR
    A[POST /courses/] --> B[Draft course created]
    B --> C[POST /courses/id/sections/]
    C --> D[POST /sections/id/lessons/]
    D --> E[Upload video or PDF]
    E --> F[PATCH course status=published]
```

Only **published** courses appear in the public catalog. Draft courses are visible to the owner and admins.

### 3. Student enrolls & learns

```mermaid
flowchart TD
    A[Browse GET /courses/] --> B{Free or paid?}
    B -->|Free| C[POST /courses/id/enroll/]
    B -->|Paid| D[POST /courses/id/purchase/]
    C --> E[Enrollment created]
    D --> F[Student pays on the Stripe page]
    F -->|Stripe calls the webhook| E
    E --> G[GET /lessons/id/ - content if enrolled or free preview]
    G --> H[POST /lessons/id/complete/]
    H --> I[GET /courses/id/progress/]
```

**Access rules for lesson content:**

- Free preview lesson → anyone (even anonymous for content URL on some fields)
- Paid lesson → enrolled student, course owner, or admin
- Locked lessons return `is_locked: true` without `content_url`

### 4. Reviews & comments

1. Student completes enrollment → `POST /courses/{id}/reviews/` (once)
2. Anyone can **read** reviews and lesson comments (public GET)
3. Only enrolled students (or teacher/admin) can **post** comments
4. Author edits own comment; author or course teacher deletes
5. The same people can reply to a review; author or course teacher deletes the reply

### 5. Messaging (chat request → conversation)

```mermaid
sequenceDiagram
    participant A as User A
    participant API as REST API
    participant WS as WebSocket

    A->>API: POST /chat-requests/ {receiver_id}
    Note over API: Receiver sees pending list
    API->>API: POST /chat-requests/id/accept/
    Note over API: Conversation + 2 participants created

    A->>WS: Connect ws/chat/?token=...
    A->>API: POST /conversations/id/messages/
    API-->>WS: message.new to conversation group

    Note over API: POST /messages/id/seen/ or /conversations/id/read/
```

**Chat rules:**

- Cannot message yourself or someone you already have a conversation with
- Pending duplicate requests blocked; can re-send only after rejection
- Accepting resolves opposite-direction pending requests too

### 6. Presence

1. Connect `ws/presence/?token=...` → user marked online (Redis ref-count)
2. Partners in shared conversations receive `presence.update`
3. Disconnect → offline + `last_seen` saved to DB
4. REST fallback: `GET /presence/online/`, `GET /presence/users/{id}/last-seen/`

### 7. Notifications

| What happens | Who is notified | `kind` |
|--------------|-----------------|--------|
| A student enrolls in a course, free or paid | The teacher | `enrollment` |
| A student posts a review | The teacher | `review` |
| Someone comments on a lesson, or replies to a comment or review | The teacher | `comment` |
| Someone replies to a comment | Its author | `comment_reply` |
| Someone replies to a review | Its author | `review_reply` |

- Nobody is notified about what they did themselves. A reply to the teacher's own comment is only a `comment_reply`.
- Students don't see notifications about a course while it is a draft.
- Each new one sends [`notification.new`](#wschat) on `ws/chat/` to its recipient once it is saved. The event carries nothing, so reload `GET /notifications/`. The website does that, and also reloads when its socket reconnects.
- A job deletes the ones stored for more than 7 days, read or not. It runs on Sunday at 04:00 UTC, so one can stay for up to two weeks.

---

## REST API reference

Base URL: `/api/`  
Auth header (unless noted): `Authorization: Bearer <access_token>`  
Language: send `Accept-Language: ar` for messages in Arabic, including the password reset email. Anything else gets English.

### Auth — `/api/auth/`

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| POST | `/register/` | Public | Anyone | Create account (student or teacher) |
| POST | `/login/` | Public | Anyone | Get an access token + user info, and the `refresh_token` cookie |
| POST | `/google/` | Public | Students, teachers | Like `/login/`, with the token from Google's button. With a `role`, creates a missing account |
| POST | `/token/refresh/` | Public | Anyone | New access token, using the `refresh_token` cookie |
| POST | `/logout/` | Public | Anyone | Stop the refresh token from working, copies included, and delete the `refresh_token` cookie |
| GET | `/me/` | Required | Any | Current user + profile |
| PATCH | `/me/` | Required | Student/Teacher | Update profile fields |
| POST | `/me/avatar/` | Required | Student/Teacher | Upload avatar (multipart, max 5 MB) |
| DELETE | `/me/avatar/` | Required | Student/Teacher | Reset to default avatar |
| GET | `/interests/` | Required | Any | Interests a student can pick |
| GET | `/skills/` | Required | Any | Skills a teacher can pick |
| POST | `/password/change/` | Required | Any | Change password (revokes old tokens) |
| POST | `/password/forgot/` | Public | Anyone | Send OTP email, in the request's language (rate limited 5/h) |
| POST | `/password/verify-code/` | Public | Anyone | Verify OTP → reset_token (10/h) |
| POST | `/password/reset/` | Public | Anyone | Set new password with reset_token |
| POST | `/deactivate/` | Required | Any | Deactivate own account. Logging in again turns it back on |

**Register example:**

```http
POST /api/auth/register/
Content-Type: application/json

{
  "email": "student@example.com",
  "password": "SecurePass123",
  "confirm_password": "SecurePass123",
  "first_name": "Sam",
  "last_name": "Student",
  "role": "student"
}
```

**Response:**

```json
{
  "tokens": { "access": "..." },
  "user": {
    "id": 1,
    "email": "student@example.com",
    "first_name": "Sam",
    "last_name": "Student",
    "role": "student",
    "profile": { "bio": "", "avatar": "/media/default_avatar.png", ... }
  }
}
```

**Google sign-in example:**

```http
POST /api/auth/google/
Content-Type: application/json

{
  "credential": "<the token Google's button gives the page>",
  "role": "teacher"
}
```

The answer is the same as from `/login/`. Rules:

- `role` (`student` or `teacher`) is only used to create a missing account. Without it, an email with no account gets `400 {"error": "No account uses this Google email yet. Create one first."}`.
- Only Gmail and Google Workspace addresses are accepted, and admin accounts are refused.
- A new account has no password until its owner sets one with the password reset.
- Blocked and self-deactivated accounts are handled as in `/login/`.

---

### Admin — `/api/admin/`

All endpoints require **admin** role.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/users/` | List users. Add one in Django admin |
| GET/PATCH | `/users/{id}/` | View / update user |
| POST | `/users/{id}/activate/` | Re-enable account |
| POST | `/users/{id}/deactivate/` | Disable account. The user can't undo this by logging in |
| POST | `/users/{id}/verify/` | Mark teacher as verified |
| CRUD | `/categories/` | Course categories |
| CRUD | `/interests/` | Student interest tags |
| CRUD | `/skills/` | Teacher skill tags |

**Why:** Platform operators manage taxonomy and users without Django admin UI.

**List users with filters:**

```http
GET /api/admin/users/?role=teacher&is_active=true&search=tara
```

---

### Courses — `/api/courses/`, `/api/sections/`, `/api/lessons/`

#### Catalog & course CRUD

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/categories/` | Public | Anyone | All categories, for catalog filters |
| GET | `/courses/` | Public | Anyone | Published catalog (filter, search, paginate) |
| POST | `/courses/` | Required | Teacher/Admin | Create course (starts as draft) |
| GET | `/courses/{id}/` | Public* | Anyone | Course detail + sections preview |
| PATCH | `/courses/{id}/` | Required | Owner/Admin | Update course |
| DELETE | `/courses/{id}/` | Required | Owner/Admin | Delete course. 409 once anyone has paid or started paying for it: make it a draft instead |
| GET | `/me/courses/` | Required | Student | Enrolled courses, with `total_lessons`, `completed_lessons` and `next_lesson_id`, the first lesson not completed yet (null when none is left) |
| GET | `/me/teaching/` | Required | Teacher | Own courses, drafts included |
| GET | `/me/teaching/stats/` | Required | Teacher | `students` and `earnings` from own courses, in all and for each of the last 12 `months` |
| GET | `/users/{id}/` | Public† | Anyone | Someone's name, role, avatar, bio and published `courses`: taught by a teacher, enrolled in by a student |

\*Draft courses return 404 unless requester is owner or admin.

†Only teacher profiles are public. Other profiles return 401 unless you are logged in. Deactivated users return 404.

Every course these return carries `average_rating`, `reviews_count` and `students_count`, the number of students enrolled.

Teaching stats return `{"students": 3, "earnings": 35.0, "months": [{"month": "2026-12-01", "students": 2, "earnings": 20.0}, ...]}`, oldest month first. `students` counts enrollments, so a student in two courses counts twice. `earnings` adds up completed payments, before Stripe's fee, by the date they were paid.

**Catalog query params:**

- `?category=1` — filter by category
- `?is_free=true` — free vs paid
- `?search=python` — title/description search
- `?title__icontains=pyth` — part of the title only (search suggestions)
- `?ordering=-average_rating` — sort
- `?page=2&page_size=12` — pagination

**Create course (teacher):**

```http
POST /api/courses/
Authorization: Bearer ...
Content-Type: multipart/form-data

title=Intro to Python
description=Learn basics
price=49.99
category=1
thumbnail=<file>
```

#### Enrollment & purchase

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| POST | `/courses/{id}/enroll/` | Required | Student | Enroll in a free course |
| POST | `/courses/{id}/purchase/` | Required | Student | Open a Stripe checkout for a paid course |

**Why two endpoints?** Clear intent: free enroll vs paid purchase. Each returns 400 for the other kind of course, and 409 if the student already has it or has paid for it.

Enroll returns `{enrollment}`. Purchase returns `{"checkout_url": "https://checkout.stripe.com/..."}`. Send the browser there. After the payment, Stripe sends it back to `/courses/{id}?paid=1` on the website, and calls the webhook, which enrolls the student. Until then, the page says that the payment is being confirmed. Calling it again closes the previous checkout, so nobody can pay twice. It returns 503 when Stripe can't be reached or the keys are wrong.

#### Progress

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/courses/{id}/progress/` | Required | Enrolled student or owner | Completion stats |

**Response:**

```json
{
  "total_lessons": 10,
  "completed_lessons": 3,
  "percent_complete": 30.0,
  "completed_lesson_ids": [1, 2, 5]
}
```

#### Sections (nested under course)

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/courses/{id}/sections/` | Public* | Anyone | List sections + lessons |
| POST | `/courses/{id}/sections/` | Required | Owner/Admin | Add section |
| GET | `/sections/{id}/` | Public* | Anyone | Section detail |
| PATCH/DELETE | `/sections/{id}/` | Required | Owner/Admin | Update / delete |

#### Lessons

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/sections/{id}/lessons/` | Public* | Anyone | List lessons in section |
| POST | `/sections/{id}/lessons/` | Required | Owner/Admin | Create lesson |
| GET | `/lessons/{id}/` | Public* | Anyone | Lesson detail (content if allowed) |
| PATCH/DELETE | `/lessons/{id}/` | Required | Owner/Admin | Update / delete |
| POST | `/lessons/{id}/complete/` | Required | Student | Mark complete |
| POST | `/lessons/{id}/incomplete/` | Required | Student | Undo complete |

**Create lesson:**

```http
POST /api/sections/3/lessons/
Content-Type: multipart/form-data

title=Variables
content_type=video
video=<file>
duration_seconds=600
is_free=false
order=1
```

#### Reviews

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/courses/{id}/reviews/` | Public* | Anyone | List reviews, with each `student`'s name and `avatar`, and the `replies` |
| POST | `/courses/{id}/reviews/` | Required | Enrolled student | Submit review (once) |
| GET/PATCH/DELETE | `/reviews/{id}/` | Public* / Author | Author for write | Detail CRUD |
| POST | `/reviews/{id}/replies/` | Required | Enrolled / teacher / admin | Reply to a review `{body}` |
| DELETE | `/review-replies/{id}/` | Required | Author or moderator | Delete a reply |

**Submit review:**

```json
POST /api/courses/5/reviews/
{ "rating": 5, "comment": "Excellent course!" }
```

#### Comments

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| GET | `/lessons/{id}/comments/` | Public* | Anyone who can open the lesson | Thread list with replies |
| POST | `/lessons/{id}/comments/` | Required | Enrolled / teacher / admin | Add comment or reply |
| GET/PATCH/DELETE | `/comments/{id}/` | Public* / Author | Same readers as the lesson; author or moderator delete | Detail CRUD |

**Reply (one level only):**

```json
POST /api/lessons/12/comments/
{ "body": "Thanks!", "parent": 45 }
```

---

### Messaging — `/api/chat-requests/`, `/api/conversations/`, `/api/messages/`, `/api/presence/`

#### Chat requests

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/chat-requests/` | Required | Ask to chat `{receiver_id}` |
| GET | `/chat-requests/pending/` | Required | Incoming pending requests |
| POST | `/chat-requests/{id}/accept/` | Receiver | Accept → creates conversation |
| POST | `/chat-requests/{id}/reject/` | Receiver | Decline request |

**Why:** Prevents unsolicited DMs. Receiver must accept before messaging.

#### Conversations

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/conversations/` | Required | Inbox list (latest message, unread) |
| GET | `/conversations/unread-count/` | Required | Count of conversations with unread |
| GET | `/conversations/{id}/` | Participant | Conversation detail |
| POST | `/conversations/{id}/read/` | Participant | Mark all messages read |
| GET | `/conversations/{id}/messages/` | Participant | Paginated message history, newest first |
| POST | `/conversations/{id}/messages/` | Participant | Send message |

**Send message:**

```http
POST /api/conversations/2/messages/
Content-Type: application/json

{ "text": "Hello!", "reply_to": null }
```

With attachment (multipart):

```http
POST /api/conversations/2/messages/
Content-Type: multipart/form-data

text=See attached
attachment=<file>
```

Supported attachments: images (≤5 MB), PDF (≤10 MB), Word doc/docx (≤10 MB).

#### Messages (flat)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/messages/{id}/seen/` | Participant | Mark single message seen |
| PATCH | `/messages/{id}/` | Sender | Edit text |
| DELETE | `/messages/{id}/` | Sender | Soft delete |

#### Presence (REST)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/presence/online/` | Required | Online conversation partners |
| GET | `/presence/users/{id}/last-seen/` | Required | Last seen (must share conversation) |

---

### Notifications — `/api/notifications/`

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/notifications/` | Required | Your newest 50, newest first |
| DELETE | `/notifications/` | Required | Delete all of yours |
| POST | `/notifications/{id}/read/` | Required | Mark this one and all your older ones as read |

**Response:**

```json
{
  "results": [
    {
      "id": 31,
      "kind": "comment_reply",
      "actor": { "id": 2, "first_name": "Tara", "last_name": "Teacher" },
      "course": 5,
      "course_title": "Intro to Python",
      "lesson": 12,
      "lesson_title": "Variables",
      "is_read": false,
      "created_at": "2026-12-17T10:00:00Z"
    }
  ]
}
```

`lesson` and `lesson_title` are `null` unless it happened under a lesson. To mark everything as read, send the id of the newest one you have shown: one that arrives in the meantime stays unread.

### Payments — `/api/payments/`

Stripe calls this, not your client. See [README.md](README.md#payments) for the setup, also on your own computer.

| Method | Path | Auth | Who | Purpose |
|--------|------|------|-----|---------|
| POST | `/webhook/` | `Stripe-Signature` header | Stripe | Enroll the student after `checkout.session.completed` or `payment_intent.succeeded` |

---

## WebSocket API reference

Connect with JWT: `?token=<access_token>` or pass token as `Sec-WebSocket-Protocol`.

| URL | Purpose |
|-----|---------|
| `ws://host/ws/chat/` | Message events, delivery acks |
| `ws://host/ws/typing/{conversation_id}/` | Typing indicators |
| `ws://host/ws/presence/` | Live online/offline for partners |

### `ws/chat/`

**On connect:** Joins `user_{your_id}` and every `conversation_{id}` you belong to.

**Client → server:**

```json
{ "action": "delivered", "message_id": 42 }
```

**Server → client events:**

| Event | When | Payload |
|-------|------|---------|
| `message.new` | Someone sends in open conversation | `{ "message": { ... }, "conversation_id" }` |
| `message.edited` | Message edited | `{ "message": { ... }, "conversation_id" }` |
| `message.deleted` | Message soft-deleted | `{ "message_id", "conversation_id" }` |
| `notification.new` | A notification for you was saved | Nothing |

**Why WebSocket + REST?** REST persists messages; WS pushes to clients already connected so UI updates without polling.

### `ws/typing/{conversation_id}/`

**Client → server:**

```json
{ "action": "typing.start" }
{ "action": "typing.stop" }
```

**Server → others in conversation:**

```json
{
  "event": "typing.start",
  "conversation_id": 2,
  "user_id": 5,
  "first_name": "Tara",
  "last_name": "Teacher"
}
```

Sender does not receive their own typing event.

### `ws/presence/`

**On connect:** Marks you online; subscribes to partners' presence groups.

**Server → client:**

```json
{
  "event": "presence.update",
  "user_id": 5,
  "is_online": true,
  "last_seen": "2026-07-18T22:00:00+00:00"
}
```

---

## Permissions cheat sheet

| Permission | Rule |
|------------|------|
| `IsStudent` | Role is student |
| `IsTeacher` | Role is teacher |
| `IsAdmin` | Role is admin |
| `IsTeacherOrAdmin` | Teacher or admin |
| `IsCourseOwner` | Teacher owns course (or admin) |
| `IsEnrolledOrPreview` | Free lesson, enrolled, owner, or admin |
| `IsReviewAuthor` | Own review (or admin) |
| `IsCommentAuthor` | Own comment (or admin) |
| `IsCommentAuthorOrModerator` | Author, course teacher, or admin (delete a comment or review reply) |
| `IsChatRequestReceiver` | Receiver of chat request |
| `IsConversationParticipant` | Member of conversation |
| `IsMessageSender` | Sent the message (or admin) |

---

## Common patterns for clients

### 1. Auth header on every request

```javascript
headers: { Authorization: `Bearer ${accessToken}` }
```

On 401, call `POST /api/auth/token/refresh/` (the browser sends the cookie), then retry once.

### 2. Student journey

1. Register → browse `/courses/` → enroll, or purchase and open the `checkout_url`
2. `/me/courses/` for dashboard
3. `/courses/{id}/sections/` → `/lessons/{id}/` for content
4. Mark complete → check `/courses/{id}/progress/`
5. Leave review; comment on lessons

### 3. Teacher journey

1. Register as `teacher`
2. `/me/teaching/` for own courses and drafts, `/me/teaching/stats/` for students and earnings
3. Create course → add sections → upload lessons
4. Publish (`status: published`)
5. Monitor reviews; moderate comments on own courses

### 4. Messaging client

1. `POST /chat-requests/` → wait for accept
2. Open `ws/chat/?token=...`
3. Load history: `GET /conversations/{id}/messages/?page=1`
4. Send via REST POST; listen for `message.new` on WS
5. On open chat: `POST /conversations/{id}/read/`
6. Optional: `ws/typing/{id}/` while composing

### 5. File uploads

Use `multipart/form-data` for:

- Avatar, course thumbnail
- Lesson video/PDF
- Message attachments

### 6. Error responses

Most errors return:

```json
{ "detail": "Human-readable message." }
```

Validation errors:

```json
{ "field_name": ["Error message."] }
```

Common status codes: `400` validation, `401` auth, `403` forbidden, `404` not found, `409` conflict (duplicate enroll/review/chat request), `503` payments unavailable.

---

## HTTP status & business errors (messaging)

| Situation | Status |
|-----------|--------|
| Chat with self | 400 |
| Duplicate pending chat request | 409 |
| Conversation already exists | 409 |
| Not conversation participant | 404 |
| Edit/delete someone else's message | 403 |
| Empty message (no text or attachment) | 400 |

---

## Testing endpoints locally

```bash
# Login and save token
curl -X POST http://localhost:8000/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"student@example.com","password":"securepass"}'

# List courses (public)
curl http://localhost:8000/api/courses/

# Authenticated inbox
curl http://localhost:8000/api/conversations/ \
  -H "Authorization: Bearer <access>"
```

Run full suite: `pytest`

---

## Related docs

- [README.md](README.md) — Quick start, env vars, stack overview
- `progress/phase_*.md` — Build-phase notes (optional)
