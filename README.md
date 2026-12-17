# ReachInbox -- Full-Stack Email Job Scheduler

A full-stack email scheduling platform that allows multiple users to
authenticate, connect their own Gmail accounts, schedule emails for
future delivery, and manage scheduled email jobs through a dashboard.
The backend uses **BullMQ and Redis** for persistent job scheduling,
while PostgreSQL stores application data.

The application integrates Google OAuth, the Gmail API, and Slack
notifications for rate-limit alerts.

**Live Application:** https://reach-inbox-scheduler-ten.vercel.app/\
**Backend API:** https://reachinbox-backend-ojbh.onrender.com\
**GitHub Repository:** https://github.com/meezan03/Reach_Inbox_Scheduler

------------------------------------------------------------------------

## 1. Project Overview

ReachInbox is a full-stack email job scheduler designed to make email
delivery more reliable and manageable.

Users authenticate using Google, connect their own Gmail accounts,
schedule emails, and manage email jobs through a web dashboard.

Each user's Gmail connection is associated with that user's ReachInbox
account. When a scheduled job is processed, the email worker retrieves
the Gmail connection belonging to the user who created the email and
sends through that user's authorized Gmail account.

Recipients do not need a ReachInbox account to receive emails.

Instead of relying on traditional cron jobs or keeping the application
running until a scheduled email is due, the system uses **BullMQ with
Redis** to manage delayed jobs.

The scheduler supports persistent job storage, automatic retries,
exponential backoff, and rate limiting.

Slack integration provides notifications when email rate limits are
reached.

### Key Objectives

-   Build a full-stack email scheduling application.
-   Implement secure Google OAuth authentication.
-   Allow multiple users to connect their own Gmail accounts.
-   Associate each Gmail connection with the correct application user.
-   Send emails through the Gmail account authorized by the sender.
-   Schedule emails for future delivery.
-   Use BullMQ and Redis for persistent background job processing.
-   Implement global and per-sender email rate limits.
-   Prevent duplicate Slack rate-limit notifications.
-   Store application data in PostgreSQL.
-   Provide service health monitoring.
-   Deploy the frontend and backend to production.

------------------------------------------------------------------------

## 2. Features

### Authentication and User Management

-   Google OAuth authentication.
-   Protected backend routes.
-   User-specific email management.
-   Bearer-token-based API authentication.
-   Separate Gmail connections for individual ReachInbox users.

### Multi-User Gmail Integration

-   Multiple registered users can connect their own Gmail accounts.
-   Each Gmail connection is associated with its respective ReachInbox
    user.
-   Gmail authorization is performed independently for each user.
-   OAuth refresh tokens are encrypted before being stored.
-   Each user's scheduled emails are sent through that user's connected
    Gmail account.
-   A user can send to any valid recipient email address; the recipient
    does not need a ReachInbox account.
-   Unique Gmail connection IDs prevent primary-key collisions when
    multiple users connect their accounts.

### Email Scheduling

-   Schedule emails for future delivery.
-   Process email jobs using BullMQ.
-   Store scheduled jobs in Redis.
-   Support delayed job execution.
-   Assign unique job IDs using email IDs.
-   Retry failed jobs automatically.
-   Use exponential backoff for retries.

### Background Job Processing

-   BullMQ-based email queue.
-   Redis-backed job persistence.
-   Configurable worker concurrency.
-   Delayed job processing.
-   Automatic retry handling.
-   Failed job retention for troubleshooting.

### Rate Limiting

The application implements two levels of rate limiting:

  Limit                          Default
  ------------------------- ------------
  Global hourly limit         100 emails
  Per-sender hourly limit      20 emails
  Rate-limit window               1 hour

These values can be configured through environment variables.

Redis and an atomic Lua script are used to manage rate-limit counters
and prevent duplicate counting of the same email job.

### Slack Integration

-   Connect a Slack workspace through OAuth.
-   Store Slack bot tokens using AES-256-GCM encryption.
-   Send Slack notifications when email rate limits are reached.
-   Prevent duplicate Slack notifications for the same email job.
-   Provide an authenticated test-notification endpoint.
-   Support disconnecting the Slack workspace.

### Health Monitoring

The application provides a health-check endpoint that verifies:

-   PostgreSQL database connectivity.
-   Redis connectivity.

The endpoint returns an appropriate HTTP status:

-   `200` when both services are healthy.
-   `503` when either service is unavailable.

------------------------------------------------------------------------

## 3. Technology Stack

### Frontend

-   React
-   TypeScript
-   Vite
-   HTML5
-   CSS3
-   JavaScript

### Backend

-   Node.js
-   Express.js
-   TypeScript
-   Prisma ORM

### Database and Queue

-   PostgreSQL
-   Neon PostgreSQL
-   Redis
-   Upstash Redis
-   BullMQ
-   ioredis

### Authentication and Integrations

-   Google OAuth 2.0
-   Gmail API
-   Slack OAuth 2.0
-   Slack Web API

### Security

-   Bearer-token authentication
-   OAuth state validation
-   HMAC-SHA256 signatures for Slack OAuth state
-   AES-256-GCM encryption for stored OAuth credentials

### Deployment

-   Vercel -- Frontend
-   Render -- Backend
-   Neon -- PostgreSQL
-   Upstash -- Redis

------------------------------------------------------------------------

## 4. System Architecture

The application follows a client-server architecture with a separate
background job-processing system.

``` text
                         USERS
                           |
                           v
                    React Frontend
                       (Vite)
                           |
                           v
                    Express REST API
                           |
                 +---------+---------+
                 |                   |
                 v                   v
             PostgreSQL            Redis
              (Prisma)           (BullMQ)
                 |                   |
                 |                   v
                 |              Email Queue
                 |                   |
                 |                   v
                 |              Email Worker
                 |                   |
                 |                   v
                 |             Identify Sender
                 |                   |
                 |                   v
                 |          Retrieve User's Gmail
                 |                Connection
                 |                   |
                 |                   v
                 |             Rate Limiter
                 |                   |
                 |                   v
                 |           Gmail API Delivery
                 |                   |
                 |                   v
                 |               Recipient
                 |
                 v
          User and Email Records

                  Slack Integration
                           |
                           v
                    Slack Web API
                           |
                           v
                  Slack Notifications
```

### Architecture Explanation

1.  The user interacts with the React dashboard.
2.  The frontend sends authenticated requests to the Express backend.
3.  The backend validates the request and stores relevant email
    information in PostgreSQL.
4.  The email scheduling service adds a delayed job to BullMQ.
5.  BullMQ stores and manages the job using Redis.
6.  The email worker processes jobs when they become due.
7.  The worker identifies the user who scheduled the email and retrieves
    that user's Gmail connection.
8.  Before delivery, the worker checks the configured rate limits.
9.  If the rate limit permits delivery, the worker sends the email
    through that user's connected Gmail account.
10. If the rate limit is reached, the job is delayed and rescheduled.
11. Slack can notify the user about rate-limit events.

------------------------------------------------------------------------

## 5. How Email Scheduling Works

The project uses BullMQ delayed jobs rather than a traditional
cron-based scheduler.

### Step 1: Email Request

The user submits an email with:

-   Recipient address
-   Subject
-   Email body
-   Scheduled date and time

### Step 2: Database Storage

The backend creates an email record in PostgreSQL, associated with the
authenticated user.

### Step 3: Queue Registration

The backend adds a job to BullMQ with a unique email ID and calculated
delay.

### Step 4: Job Processing

The email worker waits for the scheduled job to become available.

### Step 5: Sender Identification

The worker identifies the user associated with the email and retrieves
that user's Gmail connection.

### Step 6: Rate-Limit Validation

Before sending the email, the worker checks:

-   Global hourly email limit.
-   Individual sender hourly email limit.

### Step 7: Email Delivery

If the rate limit permits delivery, the worker sends the email using the
Gmail account connected by the user who scheduled it.

### Step 8: Retry and Failure Handling

If delivery fails, BullMQ can retry the job according to its configured
retry policy.

The project uses:

-   Maximum attempts: 3
-   Backoff strategy: Exponential
-   Initial backoff delay: 5 seconds

Completed jobs are retained temporarily for operational tracking, while
failed jobs are retained for troubleshooting.

------------------------------------------------------------------------

## 6. Rate Limiting and Duplicate Notification Prevention

Rate limiting is implemented using Redis and a Lua script.

The application maintains:

-   A global rate-limit counter.
-   A separate counter for each sender.
-   A configurable hourly time window.

The Lua script performs the rate-limit operation atomically.

When a rate limit is reached:

1.  The worker identifies the restricted email job.
2.  The application attempts to claim a unique Slack notification key in
    Redis.
3.  Only the first successful claim sends the Slack alert.
4.  Duplicate notification attempts are suppressed.
5.  If Slack delivery fails, the notification claim is released so
    another attempt can be made.
6.  The email job is delayed for later processing.

The notification deduplication key uses a one-hour expiration.

This prevents repeated Slack alerts for the same email job during the
deduplication period.

------------------------------------------------------------------------

## 7. Slack Integration and Security

Slack integration allows users to receive notifications about rate-limit
events.

### OAuth Authentication

The application uses Slack OAuth 2.0 to connect a workspace.

The OAuth state contains:

-   Purpose
-   User ID
-   Issue timestamp
-   Nonce

The state is protected with an HMAC signature and validated before
accepting the OAuth callback.

### Token Encryption

Slack bot tokens are not stored as plaintext in PostgreSQL.

The application uses **AES-256-GCM encryption**.

The database stores:

-   Encrypted bot token
-   Encryption initialization vector
-   Authentication tag
-   Workspace information
-   Associated user information

The encryption key is supplied through an environment variable.

### Slack Notifications

When an email job encounters a rate limit, the system can send a Slack
notification containing:

-   Email ID
-   Sender ID
-   Expected retry information

The application also provides a test endpoint to verify Slack
notification delivery.

------------------------------------------------------------------------

## 8. Project Directory Structure

The project is organized into separate frontend and backend
applications.

``` text
Reach_Inbox_Scheduler/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── assets/
│   │   └── ...
│   ├── package.json
│   └── vite.config.ts
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.ts
│   │   │   ├── prisma.ts
│   │   │   └── redis.ts
│   │   │
│   │   ├── routes/
│   │   │   ├── email.routes.ts
│   │   │   ├── health.routes.ts
│   │   │   └── slack.routes.ts
│   │   │
│   │   ├── services/
│   │   │   ├── rate-limit.service.ts
│   │   │   ├── slack.service.ts
│   │   │   └── slack-token.service.ts
│   │     │
│   │   ├── queues/
│   │   │   └── email.queue.ts
│   │   │
│   │   ├── workers/
│   │   │   └── email.worker.ts
│   │   │
│   │   └── ...
│   │
│   ├── package.json
│   ├── prisma7.config.ts
│   └── tsconfig.json
│
└── README.md
```

*Note: This is a high-level representation of the project structure;
additional files and modules are omitted for readability.*

------------------------------------------------------------------------

## 9. Installation and Local Setup

### Prerequisites

Install the following before running the application:

-   Node.js
-   npm
-   PostgreSQL database
-   Redis-compatible service

The deployed project uses Neon PostgreSQL and a Redis-compatible
service.

### Step 1: Clone the Repository

``` bash
git clone https://github.com/meezan03/Reach_Inbox_Scheduler.git

cd Reach_Inbox_Scheduler
```

### Step 2: Install Backend Dependencies

``` bash
cd server

npm install
```

### Step 3: Configure Backend Environment Variables

Create a `.env` file inside the `server` directory.

Configure the required values using your own credentials:

``` env
NODE_ENV=development
PORT=5000

DATABASE_URL=your_postgresql_connection_string

REDIS_HOST=your_redis_host
REDIS_PORT=your_redis_port
REDIS_PASSWORD=your_redis_password
REDIS_TLS=true

JWT_SECRET=your_jwt_secret

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

GMAIL_TOKEN_ENCRYPTION_KEY=your_32_byte_encryption_key

GLOBAL_HOURLY_LIMIT=100
SENDER_HOURLY_LIMIT=20
HOURLY_WINDOW_MS=3600000

SLACK_CLIENT_ID=your_slack_client_id
SLACK_CLIENT_SECRET=your_slack_client_secret
SLACK_REDIRECT_URI=your_slack_redirect_uri
SLACK_NOTIFICATION_CHANNEL_ID=your_slack_channel_id

CLIENT_URL=http://localhost:5173
```

**Important:**

-   Use actual credentials from your own PostgreSQL, Redis, Google and
    Slack configurations.
-   Configure any additional environment variables required by the
    backend's environment validation.
-   Never commit `.env` files or expose OAuth secrets, JWT secrets,
    encryption keys or access tokens.
-   Use the correct Redis TLS setting for your Redis provider.

### Step 4: Generate Prisma Client

From the `server` directory:

``` bash
npx prisma generate --config prisma7.config.ts
```

For a new database, apply the project's migrations using the configured
Prisma migration workflow.

Do not reset an existing production database.

### Step 5: Run the Backend

``` bash
npm run dev
```

The backend runs at:

``` text
http://localhost:5000
```

### Step 6: Install Frontend Dependencies

Open another terminal:

``` bash
cd client

npm install
```

### Step 7: Configure Frontend Environment

Create a `.env` file inside the `client` directory:

``` env
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

### Step 8: Run the Frontend

``` bash
npm run dev
```

The frontend runs at:

``` text
http://localhost:5173
```

------------------------------------------------------------------------

## 10. API Endpoints

The backend exposes REST API endpoints for authentication, email
scheduling, Slack integration and health monitoring.

### Email API

  Method   Endpoint        Purpose
  -------- --------------- ------------------------------
  POST     `/api/emails`   Create and schedule an email

The email creation endpoint uses authenticated user information and
registers the scheduled job in BullMQ.

### Slack API

  ------------------------------------------------------------------------------
  Method                  Endpoint                       Purpose
  ----------------------- ------------------------------ -----------------------
  GET                     `/api/slack/connect`           Initiate Slack OAuth
                                                         connection

  GET                     `/api/slack/callback`          Handle Slack OAuth
                                                         callback

  GET                     `/api/slack/status`            Check Slack connection
                                                         status

  POST                    `/api/slack/disconnect`        Disconnect Slack
                                                         workspace

  POST                    `/api/slack/test`              Send a test Slack
                                                         notification

  POST                    `/api/slack/test-rate-limit`   Test rate-limit Slack
                                                         notification delivery
  ------------------------------------------------------------------------------

The protected Slack endpoints require authentication. The OAuth callback
uses its signed state validation.

### Health API

  Method   Endpoint        Purpose
  -------- --------------- -----------------------------------------
  GET      `/api/health`   Check PostgreSQL and Redis connectivity

### Health Check Example

Request:

``` http
GET /api/health
```

Successful response:

``` json
{
  "success": true,
  "status": "healthy",
  "message": "ReachInbox Scheduler API health check",
  "services": {
    "database": {
      "status": "connected"
    },
    "redis": {
      "status": "connected"
    }
  },
  "timestamp": "2026-12-16T20:10:46.433Z"
}
```

------------------------------------------------------------------------

## 11. Testing and Verification

The project was tested locally and deployed to production.

### Backend Verification

-   TypeScript compilation using `npx tsc --noEmit`.
-   Production backend build using `npm run build`.
-   Successful application startup.
-   Email worker initialization.
-   Successful Slack test notification delivery.

### Slack Verification

The authenticated rate-limit notification test endpoint returned:

``` json
{
  "success": true,
  "message": "Automatic rate-limit Slack notification test successful."
}
```

The test verified that the rate-limit Slack notification service could
send a message using the connected workspace.

### Health Monitoring Verification

The production health endpoint returned:

``` json
{
  "success": true,
  "status": "healthy",
  "services": {
    "database": {
      "status": "connected"
    },
    "redis": {
      "status": "connected"
    }
  }
}
```

### Multi-User Gmail Production Verification

The multi-user Gmail functionality was tested successfully in the
production environment.

**Production test results:**

  -----------------------------------------------------------------------
  Test                                Result
  ----------------------------------- -----------------------------------
  First user connects their Gmail     Successful
  account                             

  First user sends a scheduled email  Successful

  Second user connects a separate     Successful
  Gmail account                       

  Second user sends a scheduled email Successful

  Email is sent using the second      Verified
  user's connected Gmail identity     

  Recipient receives the email        Successful
  successfully                        

  Second user's test email reaches    Verified
  the inbox rather than Spam          
  -----------------------------------------------------------------------

The second user's Gmail account used in the test was:

`itzkabira@gmail.com`

The test confirmed that multiple ReachInbox users can independently
connect their Gmail accounts and send scheduled emails through their
respective accounts. The recipient does not need a ReachInbox account.

### Production Deployment Verification

-   Platform: Render
-   Multi-user fix commit: `67389cc`
-   Commit message: `Fix Gmail connection IDs for multiple users`
-   Deployment status: Live
-   Database: Neon PostgreSQL
-   Queue: Redis / BullMQ
-   Multi-user Gmail connection and scheduled email delivery:
    Successfully tested.

### Testing Scope

The two-user Gmail connection and scheduled email delivery flow was
verified in production. The complete BullMQ worker rate-limit event,
including a real production rate-limit trigger and subsequent retry, has
not yet been independently verified end-to-end.

The Slack notification service was tested through its authenticated
diagnostic endpoint; this does not by itself verify the complete
worker-triggered rate-limit notification workflow.

------------------------------------------------------------------------

## 12. Deployment

### Frontend Deployment -- Vercel

The React frontend is deployed on Vercel.

Production URL:

https://reach-inbox-scheduler-ten.vercel.app/

Frontend environment configuration:

``` env
VITE_API_URL=https://reachinbox-backend-ojbh.onrender.com
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

### Backend Deployment -- Render

The Express backend is deployed on Render.

Production API:

https://reachinbox-backend-ojbh.onrender.com

Backend build command:

``` bash
npm install --include=dev && npx prisma generate && npm run build
```

Backend start command:

``` bash
npm start
```

The backend uses:

-   Neon PostgreSQL for persistent relational data.
-   Redis for queue and rate-limit operations.
-   Render for backend hosting.

------------------------------------------------------------------------

## 13. Important Engineering Decisions

### Why BullMQ Instead of Cron Jobs?

Cron jobs generally execute tasks at fixed intervals. BullMQ supports
individual delayed jobs, retries, job states and persistent queue
management.

This makes it suitable for scheduling individual emails at different
times.

### Why Redis?

Redis provides fast data access and supports BullMQ's queue operations
and the application's rate-limit counters.

### Why PostgreSQL?

PostgreSQL stores persistent application data, including users, emails
and Gmail and Slack connection records.

### Why Prisma?

Prisma provides a type-safe interface for database operations and schema
management.

### Why AES-256-GCM?

OAuth tokens are sensitive credentials. AES-256-GCM provides
authenticated encryption, helping protect stored tokens against
unauthorized disclosure and tampering.

### Why Per-User Gmail Connections?

A shared sender account would not provide independent email identities
for different application users. Associating each Gmail connection with
its ReachInbox user allows the worker to select the correct authorized
sender when processing a scheduled email.

### Why Slack Notifications?

Slack notifications provide operational visibility when email sending is
restricted by rate limits.

------------------------------------------------------------------------

## 14. Future Enhancements

Potential improvements include:

-   End-to-end automated testing of the complete rate-limit and retry
    workflow.
-   Improved recovery for notification claims if a worker crashes during
    Slack delivery.
-   More detailed job monitoring and analytics.
-   Email delivery history and status tracking.
-   Support for multiple Slack notification channels.
-   Improved error reporting and observability.
-   Automated integration testing.
-   Enhanced dashboard analytics.
-   Additional email provider integrations.

------------------------------------------------------------------------

## 15. Author

**Developer:** Meezan Faisal

**Project:** ReachInbox -- Full-Stack Email Job Scheduler

**GitHub:** https://github.com/meezan03

------------------------------------------------------------------------

## 16. License

This project was developed as a full-stack email scheduling application
and hiring-assignment project.

Add an appropriate license file before redistributing the project under
an open-source license.

------------------------------------------------------------------------

**ReachInbox -- Schedule. Automate. Deliver.**
