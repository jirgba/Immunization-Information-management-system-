# Immunization Reminder System

A production‑ready Immunization Reminder System for Nigeria featuring role‑based access control, child immunization tracking, and automated SMS reminders.

## Tech Stack
- **Backend**: Node.js + Express.js
- **Frontend**: HTML5 + Bootstrap 5 + Vanilla JavaScript
- **Database**: PostgreSQL (Running via Docker)
- **Authentication**: JWT + bcrypt
- **Scheduling**: node-cron

## Setup Instructions

### 1. Database Setup (Docker)
Ensure Docker is running, then start the PostgreSQL container and initialize the schema:

```bash
# Start Postgres container
docker run -d \
  --name immunization_postgres \
  -e POSTGRES_DB=immunization \
  -e POSTGRES_USER=user \
  -e POSTGRES_PASSWORD=password \
  -p 5432:5432 \
  postgres:17.1

# Initialize schema (wait a few seconds for container to be ready)
sleep 5
docker exec -i immunization_postgres psql -U user -d immunization < database/schema.sql
```

### 2. Environment Configuration
Create a `.env` file from the example:
```bash
cp .env.example .env
```
Ensure the `DATABASE_URL` matches your Docker setup:
`DATABASE_URL=postgresql://user:password@localhost:5432/immunization`

### 3. Backend Setup
Install dependencies and start the server:
```bash
npm install
node backend/app.js
```
The server will run on [http://localhost:3000](http://localhost:3000).

### 4. Application Access
1. Open `login.html` or `signup.html` in your browser.
2. Create an account with a role (Doctor, Nurse, or Parent).
3. Log in to access your dashboard.

## Features
- **Doctors**: Register children, mark vaccines as administered, update patient status.
- **Nurses**: Register children, view records.
- **Parents**: View their child's vaccination schedule, update alert preferences.
- **Alert Logs**: Admins can view history of sent/pending SMS reminders.
- **Daily Reminders**: Background job runs daily to notify upcoming and overdue vaccinations.

## Mock SMS Gateway
For this MVP, SMS messages are logged to the console instead of being sent through a real gateway. Check the server output/logs to see the reminder messages.

## Project Structure
- `backend/`: Express server, routes, and controllers.
- `database/`: SQL schema and seed data.
- `js/`: Client-side JavaScript modules.
- `css/`: Styling with Bootstrap overrides.
- `*.html`: Frontend pages.
