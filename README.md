# ReachInbox — Email Scheduler

ReachInbox is a full-stack email scheduling application that allows users to compose, schedule, and manage emails through a dashboard. It uses BullMQ and Redis for background job processing, PostgreSQL for persistent storage, and Elasticsearch for email search.

## Features

- Google OAuth authentication.
- Email composition and scheduling.
- Email records stored in PostgreSQL.
- Background email processing using BullMQ and Redis.
- Delayed jobs for scheduled email delivery.
- Configurable worker concurrency.
- Hourly email rate limiting.
- SMTP integration using Ethereal Email for development testing.
- Slack notifications for rate-limit events.
- Elasticsearch-powered email search and filtering.
- Dashboard for viewing email activity and statuses.
- Refresh functionality for retrieving updated email records.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Queue | BullMQ |
| Queue Storage | Redis |
| Email | Nodemailer, SMTP / Ethereal Email |
| Authentication | Google OAuth, JWT |
| Search | Elasticsearch |
| Notifications | Slack Webhook |
| HTTP Client | Axios |

## Project Structure

```text
Reach_Inbox_Scheduler/
├── client/
│   ├── src/
│   ├── public/
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── prisma/
│   ├── src/
│   │   ├── config/
│   │   ├── queues/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   └── workers/
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

## Prerequisites

Install or configure:

- Node.js and npm
- PostgreSQL
- Redis
- Google OAuth credentials
- SMTP credentials (Ethereal Email recommended for development)
- Elasticsearch endpoint and API key

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/meezan03/Reach_Inbox_Scheduler.git
cd Reach_Inbox_Scheduler
```

### 2. Backend setup

```bash
cd server
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Configure the backend environment variables in `server/.env`.

### 3. Database setup

Configure your PostgreSQL connection using `DATABASE_URL`.

Generate the Prisma client and apply the database migrations:

```bash
npx prisma generate --config prisma7.config.ts
npx prisma migrate dev --config prisma7.config.ts
```

Run the migration command according to the project's existing Prisma migration configuration.

### 4. Redis setup

Make sure Redis is running and accessible using the configured:

- `REDIS_HOST`
- `REDIS_PORT`
- `REDIS_PASSWORD`

### 5. Elasticsearch setup

Configure your Elasticsearch deployment and add:

```env
ELASTICSEARCH_URL=
ELASTICSEARCH_API_KEY=
```

The application uses the `reachinbox_emails` index for email search.

### 6. Start the backend

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

### 7. Frontend setup

Open another terminal:

```bash
cd client
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

Configure:

```env
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=
```

Start the frontend:

```bash
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

## Environment Variables

### Backend

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port |
| `CLIENT_URL` | Frontend origin for CORS |
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_HOST` | Redis host |
| `REDIS_PORT` | Redis port |
| `REDIS_PASSWORD` | Redis password, if required |
| `SMTP_HOST` | SMTP server |
| `SMTP_PORT` | SMTP port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `SMTP_FROM` | Sender address |
| `EMAIL_SEND_DELAY_MS` | Email processing delay |
| `WORKER_CONCURRENCY` | Worker concurrency |
| `GLOBAL_HOURLY_LIMIT` | Global hourly email limit |
| `SENDER_HOURLY_LIMIT` | Per-sender hourly email limit |
| `HOURLY_WINDOW_MS` | Rate-limit time window |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | JWT expiration |
| `SLACK_WEBHOOK_URL` | Slack notification webhook |
| `ELASTICSEARCH_URL` | Elasticsearch endpoint |
| `ELASTICSEARCH_API_KEY` | Elasticsearch API key |

Additional Slack and development-user variables are documented in `server/.env.example`.

### Frontend

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API URL |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID |

## How Email Scheduling Works

1. The user composes an email and selects a future delivery time.
2. The backend validates the submitted email details.
3. The email record is saved in PostgreSQL with its scheduled status.
4. BullMQ creates a delayed job in Redis.
5. The worker processes the job when its scheduled time arrives.
6. Rate limiting is checked before sending.
7. The email is delivered through the configured SMTP service.
8. The database email status is updated based on the processing result.

## Background Processing and Reliability

- BullMQ manages email jobs through Redis.
- Delayed jobs support scheduled email delivery.
- Worker concurrency is configurable.
- Rate limits help control email sending volume.
- PostgreSQL stores email records and their delivery statuses.
- Redis/BullMQ maintains queued jobs separately from the database.
- Elasticsearch indexes email records for searching and filtering.

## Rate Limiting and Notifications

The application supports configurable global and sender-level hourly limits.

When a rate limit prevents an email from being sent, the job can be delayed for later processing. Slack notifications provide visibility into rate-limit events.

## Elasticsearch Search

Email records are indexed in Elasticsearch using the `reachinbox_emails` index.

Search supports matching against:

- Recipient email address
- Subject
- Email body

Results can also be filtered by email status.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | API welcome response |
| `GET` | `/api/health` | Health route |
| `GET` | `/api/emails` | Fetch email records |
| `POST` | `/api/emails` | Schedule an email |
| `GET` | `/api/emails/search` | Search and filter emails |
| `GET` | `/api/auth` | Authentication routes |
| `/api/slack` | Slack integration routes | Slack integration |

Search example:

```text
GET /api/emails/search?q=demo&status=SENT
```

## Development Scripts

### Backend

```bash
npm run dev
npm run check
npm run build
```

### Frontend

```bash
npm run dev
npm run build
npm run lint
```

## Security

- Never commit `.env` files or real credentials.
- Use `.env.example` as the configuration template.
- Keep OAuth secrets, JWT secrets, SMTP credentials, Slack webhooks, and API keys private.
- Configure production credentials through secure environment variables.

## Author

**ReachInbox Email Scheduler**

A full-stack email scheduling project built with React, Node.js, PostgreSQL, Redis, BullMQ, and Elasticsearch.
