# Postman Collection

Import both files into Postman:

1. **`Django-LMS.postman_collection.json`** — all REST endpoints (~90 requests)
2. **`Django-LMS.postman_environment.json`** — local variables (`base_url`, tokens, IDs)

## Quick start

1. Select the **Django LMS — Local** environment
2. Run **Auth → Login** (edit email/password if needed)
3. The access token is saved to `access_token`, and Postman keeps the refresh token as a cookie
4. Run any other request — Bearer auth is applied at collection level

## Variables (auto-saved by test scripts)

| Variable | Set by |
|----------|--------|
| `access_token` | Login, Login with Google, Register, Refresh |
| `reset_token` | Verify Reset Code |
| `course_id` | Create Course |
| `section_id` | Create Section |
| `lesson_id` | Create Lesson |
| `review_id` | Create Review |
| `review_reply_id` | Reply to Review |
| `comment_id` | Create Comment |
| `chat_request_id` | Send Chat Request |
| `conversation_id` | Accept Chat Request |
| `message_id` | Send Message |
| `notification_id` | List Notifications (the newest one) |
| `category_id` | Create Category |
| `interest_id` | Create Interest |
| `skill_id` | Create Skill |

Requests that read a course, section, lesson, review or comment send the token, because the answer depends on who asks (drafts, locked lessons). To test them as a visitor, switch their **Authorization** tab to **No Auth**.

Update `receiver_id`, `user_id`, etc. manually in the environment as needed.

## Stripe callbacks

Stripe can't call `localhost`. Without a tunnel, send the callback of a test payment yourself:

1. Set `webhook_secret` in the environment to the `WEBHOOK_SECRET` in `backend/.env`.
2. Open **Payments → Stripe Callback**, and paste the callback from webhook.site as the body.
3. Send it. The answer is `200`, and the student is enrolled.

The request signs the body for you, because the server refuses callbacks without a valid signature. Copying the `Stripe-Signature` header from webhook.site only works for 5 minutes.

## WebSockets

Use Postman's **WebSocket** tab (or another client):

```
ws://localhost:8000/ws/chat/?token={{access_token}}
ws://localhost:8000/ws/typing/{{conversation_id}}/?token={{access_token}}
ws://localhost:8000/ws/presence/?token={{access_token}}
```

See the **WebSocket Reference** folder in the collection for event details.

## Suggested flow

1. **Admin** → Create Category  
2. **Auth** → Login as teacher  
3. **Courses** → Create Course → Create Section → Create Lesson → Update Course (publish)  
4. **Auth** → Login as student  
5. **Courses** → Enroll → Mark Complete → Create Review  
6. **Messaging** → Send Chat Request → (login as receiver) Accept → Send Message
