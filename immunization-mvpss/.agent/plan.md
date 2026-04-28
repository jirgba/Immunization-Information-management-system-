## Prompt for AI Agent: Generate Complete Immunization Reminder System

You are an expert full‑stack developer. Your task is to generate a complete, production‑ready Immunization Reminder System for Nigeria based on the provided system design document. The system must be implemented using the following technology stack:

- **Backend**: Node.js + Express.js (with TypeScript optional but recommended)
- **Frontend**: HTML5 + Bootstrap 5 + vanilla JavaScript (no heavy frameworks)
- **Database**: PostgreSQL (with pg library or an ORM like Sequelize)
- **Authentication**: JWT (jsonwebtoken) + bcrypt/Argon2 for password hashing
- **SMS Gateway**: Integrate with a service like Twilio or Termii (provide mock implementation for testing)
- **Scheduling**: Use `node-cron` to run daily jobs for sending reminders
- **Message Queue**: For simplicity, use a PostgreSQL‑backed queue or BullMQ with Redis (you can opt for Redis + Bull if you prefer, but PostgreSQL is acceptable for this scope)

The system must implement **all** features described in the design document, including role‑based access control (RBAC), registration of children by nurses/doctors only, age validation, multilingual SMS alerts, and a dashboard for healthcare workers.

### Existing Code
There is already some code on the ground. You should **integrate with it** if possible. Assume the current project structure is as follows (adjust if necessary):

```
project/
├── backend/
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── config/
│   └── app.js
├── frontend/
│   ├── index.html
│   ├── dashboard.html
│   ├── css/
│   └── js/
├── database/
│   └── schema.sql
├── .env
└── package.json
```

If any of these directories are missing, create them. If some code already exists (e.g., basic Express setup, database connection), **extend it** rather than replacing it. Use the existing code as a foundation and add the required functionality.

### Detailed Requirements

#### 1. Database Schema
Implement the schema described in the design document. Use the provided SQL as a baseline, but ensure it is compatible with PostgreSQL. Include migrations (or a single `schema.sql` file) that creates the tables, indexes, and any necessary constraints (e.g., CHECK for age). Also add a `users` table with columns: `id`, `role`, `name`, `phone`, `password_hash`, `created_at`. The role must be one of: `doctor`, `nurse`, `parent`. Ensure foreign keys are properly set.

#### 2. Backend API
Implement all REST endpoints listed in the design document. Use Express.js. The endpoints must:
- Validate request data (e.g., Joi or express‑validator).
- Enforce RBAC using middleware.
- Return proper HTTP status codes and JSON responses.
- Use JWT for authentication. Generate tokens on login and verify them on protected routes.
- Implement the age validation logic: when registering a child, the `date_of_birth` must be <= 12 months before the current date.

**Endpoints to implement** (prefix `/api/v1`):
- `POST /auth/register` – register a new user (doctor, nurse, or parent). Role must be provided. Password is hashed.
- `POST /auth/login` – login with phone/password, returns JWT.
- `POST /children` – register a child. Only doctors and nurses can access. Requires `full_name`, `date_of_birth`, `guardian_phone`, `preferred_language`, and `parent_id` (the parent user ID). Validate age.
- `GET /children/:id` – get child details. Parents can only access their own children; doctors/nurses can access any.
- `PUT /children/:id` – update child’s preferences (language, guardian phone). Only the parent who owns the child can do this.
- `GET /children/:id/vaccines` – get vaccination schedule and records for a child.
- `POST /children/:id/vaccines/:vid` – mark a vaccine as administered. Only doctors can do this. Request body should include `administered_date` and optional `notes`.
- `PUT /children/:id/status` – update overall patient status (e.g., “defaulted”, “completed”). Only doctors.
- `GET /alerts` – admin only, view alert logs.

Additionally, you may need an endpoint to fetch the vaccine schedule list (for reference).

#### 3. Frontend
Build a web interface using HTML, Bootstrap 5, and vanilla JavaScript. The frontend should have:
- **Login page** (`/` or `/login`) – phone and password, redirects to dashboard based on role.
- **Dashboard** – separate views for doctors, nurses, and parents.
  - For **doctors**: list of children, ability to register new child, view child details, mark vaccines as administered, update patient status.
  - For **nurses**: list of children, ability to register new child, view child details (but not mark vaccines).
  - For **parents**: view their child’s vaccination schedule, update alert preferences (language, phone number).
- **Registration page for users** – only for creating healthcare worker accounts? The system should allow admins to create doctor/nurse accounts. For simplicity, you can include a separate admin panel or a sign‑up page that requires a secret code. Alternatively, only allow registration of parent accounts via the public page, and healthcare workers are created by an admin (you can seed the database with a default admin). Clarify this in the README.

All pages must be responsive and use Bootstrap’s grid system. API calls should be made using `fetch` and handle errors gracefully.

#### 4. Notification Service
Implement a background scheduler that runs daily (e.g., at 08:00 WAT) to:
- Query children whose next vaccine is due within the next 7 days and not yet administered.
- For each such child, create an alert record in the database (status `pending`).
- Then process pending alerts: send SMS using the chosen gateway. For testing, you can implement a mock function that logs the SMS content instead of actually sending.

You can implement the scheduler as a separate Node script (`cron.js`) that runs independently, or integrate it into the main app using `node-cron`. Ensure it doesn’t block the main server.

For SMS content, use templates based on the child’s preferred language. Store templates in a configuration file or database. At minimum, support English, Yoruba, Hausa, and Igbo (use simple strings; you don’t need perfect translations, just placeholders like “Your child [child_name] is due for [vaccine_name] on [due_date].”).

#### 5. Environment Variables
Create a `.env.example` file with the following variables:
```
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/immunization
JWT_SECRET=your_jwt_secret
SMS_GATEWAY=twilio   # or 'mock'
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

#### 6. Documentation
Provide a detailed `README.md` with:
- Setup instructions (installing dependencies, setting up PostgreSQL, running migrations, starting the server and frontend).
- Explanation of the folder structure.
- How to run the cron job (if separate).
- Testing instructions (e.g., how to log in with seeded data).
- Any assumptions made.

#### 7. Additional Considerations
- **Age Validation**: Implement a function `calculateAgeInMonths(dateOfBirth)` that returns integer months. If the child is older than 12 months, return an error.
- **Security**: Use Helmet.js, CORS properly, and sanitize user inputs.
- **Error Handling**: Consistent error responses with `{ error: message }`.
- **Data Encryption**: Not required for a prototype, but mention how to enable TLS in production.
- **Offline Capability**: This is out of scope for a first version, but you can mention it as a future enhancement.

### Output
You must generate the complete codebase. For each file, provide the full content. List all files in a clear, organized manner. The final answer should be a single message containing the entire project as a structured text with file paths and their contents. Use markdown code blocks for each file, and indicate the file path in a comment or heading.

**Important**: Since there is existing code, you must either:
- If the user provides the existing code in the conversation, integrate with it.
- If not provided, assume a minimal skeleton exists (e.g., a basic `app.js` that starts a server) and extend it. In your output, include the complete files that would replace or add to the existing ones. Indicate clearly when you are adding a new file or modifying an existing one.

If any part of the design is ambiguous, make reasonable assumptions and document them in the README.

Now, generate the full project.