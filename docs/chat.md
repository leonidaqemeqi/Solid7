# Chat in the platform (donors, volunteers ↔ coordination)

Each donor and each volunteer has **one conversation** with the coordination team. Any coordinator can answer it.

## How it works

1. The member writes from **Scrivici** (`/donor/messaggi` or `/volunteer/messaggi`).
2. **The chat keeps the text as written.** It is a conversation between known people: a member may give a phone number on purpose so a coordinator can call. Only the member and coordinators can read it (`chat.write` / `chat.manage`).
3. **The AI never reads that text.** An anonymized copy (names, phone numbers, e-mails, addresses, tax codes and IBANs replaced by `[…_OSCURATO]`, as in [ai-messaggi.md](ai-messaggi.md)) goes to the **AI review** (*Messaggi e AI*) **only when the message is about the work**. The extractor decides: if the intent is not `ALTRO` (an offer, a cancellation, a shift, a delay…), the copy goes to the review.
   - A donor's message is filed as a donor e-mail (`email_donatori`, linked to `id_donatore`).
   - A volunteer's message is filed as a volunteer message (`messaggi_volontari`, channel `chat`).
   - Small talk ("ciao", "grazie", "ok") stays in the chat only.
   - Under a message that stayed out, a coordinator can press **Analizza con AI** to send it by hand (once only).

   The AI proposal stays `DA_VALIDARE` until a coordinator decides. **Nothing is applied automatically.**
4. Coordinators receive:
   - an **in-app notification** (bell) with a link to the conversation;
   - an **e-mail alert** if SMTP is configured. The e-mail leaves the platform, so it carries the **anonymized** text, and the full text stays in the platform.
5. The coordinator answers from **Chat** (`/coordinator/chat`) and the member gets a notification.
6. Open pages check for new messages every 5 seconds, and only while the page is visible.

**Why it works this way:** task 20 asks that personal data never reach the AI. It does not ask to hide that data from the coordinator, who needs it to contact the person. Sending only useful messages keeps *Messaggi e AI* free of "ciao" and "grazie".

## Coordinator screen

The screen has three columns:
- **Conversations:** search, All / Unread filter, unread counters, and a coloured dot for the role (yellow = donor, green = volunteer).
- **Thread:** under each member message, a tag shows the AI intent and its review state, with a link to *Messaggi e AI*.
- **Details:** profile, alerts (in-app; e-mail on or off), the conversation's AI analyses, and information about the conversation.

On a narrow screen only one column is shown at a time, and the details panel opens over the thread.

## E-mail alert (optional)

Set these in the `.env` file (see `.env.example`). Docker Compose passes them to the API, and a local run reads the same file:

| Variable | Example |
|---|---|
| `SOLID7_SMTP_HOST` | `smtp.gmail.com` |
| `SOLID7_SMTP_PORT` | `587` (STARTTLS) or `465` (SSL) |
| `SOLID7_SMTP_USER` / `SOLID7_SMTP_PASSWORD` | the sending account; for Gmail, an "app password" |
| `SOLID7_ALERT_TO` | addresses that receive the alerts, separated by commas |
| `SOLID7_PUBLIC_URL` | site address used in the alert links |

Without `SOLID7_SMTP_HOST` or `SOLID7_ALERT_TO`, the chat still works and nothing is sent. The mail goes out in the background after saving, so a slow or broken SMTP server never blocks a message.

## Data (migration 19)

- `chat_conversazioni`: one row per member. Each side keeps the id of the last message it has read (`letto_utente`, `letto_coordinamento`).
- `chat_messaggi`: the messages, with side (`UTENTE` / `COORDINAMENTO`), the count of masked data, and the link to the AI analysis (`ai_tipo`, `ai_id`).
- Permissions: `chat.write` for donors and volunteers, `chat.manage` for coordinators.
- `audit_logs`: `chat.send` and `chat.answer`.

## API (`/api/v1/chat`)

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `?dopo` | member | own conversation (only messages after `dopo` when polling) |
| POST | `/messaggi` | member | send a message (anonymized, analysed, coordinators notified) |
| POST | `/letti` | member | mark the answers as read |
| GET | `/conversazioni?q` | coordinator | conversation list with unread counts |
| GET | `/conversazioni/{id}?dopo` | coordinator | thread with the AI analysis of each member message |
| POST | `/conversazioni/{id}/messaggi` | coordinator | answer |
| POST | `/conversazioni/{id}/messaggi/{mid}/analizza` | coordinator (`ai.review`) | send a member message to the AI by hand (anonymized copy; 409 if already sent, 422 for a coordinator message) |
| POST | `/conversazioni/{id}/letti` | coordinator | mark as read |

Tests: `backend/tests/test_chat.py` (full text in chat, anonymized copy for the AI, small talk kept out, manual send, AI link, notifications, unread counts, polling, permissions, e-mail alert) and `frontend/src/app/features/chat/data-access/chat.logic.spec.ts`.

## UI library: PrimeNG license

The chat uses only standard PrimeNG components: Avatar, Badge, IconField, InputText, SelectButton, Tabs, Tag, ToggleSwitch, Textarea, Tooltip and Skeleton. It uses no paid template or block.

From version 22, **PrimeNG is distributed under the PrimeUI License and needs a key**; without a key it shows the "Invalid PrimeUI License" banner. The **Community License is free** for students, non-profits and organisations with fewer than 5 developers and under $1M revenue. It has to be requested at https://primeui.dev/licenses/community and renewed every year. The key then goes into `providePrimeNG({ …, license: '<key>' })`.
