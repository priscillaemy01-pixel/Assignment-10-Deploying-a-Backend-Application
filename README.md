# Assignment-10-Deploying-a-Backend-Application

## Deployment

Live API: https://assignment-10-deploying-a-backend-v6ta.onrender.com/

## Run locally

Install dependencies from the project directory:

```powershell
npm.cmd install
```

The app reads `DB_NAME` from `.env` and creates the SQLite database and tables
when the server starts. With `DB_NAME=tasks.db`, the file is `tasks.db` in the
project root. You can also initialize and seed it explicitly:

```powershell
$env:NODE_ENV = 'development'
npm.cmd run setup
npm.cmd run seed
npm.cmd start
```

The seed command creates a development account (`demo@example.com` /
`DemoPass123!`) and sample tasks. Seeding is disabled when `NODE_ENV` is
`production`.

The server listens on `http://localhost:3000` by default. Set `PORT`,
`JWT_SECRET`, `JWT_EXPIRES_IN`, and `DB_NAME` in `.env`. Do not commit `.env`.

## API

Use `Content-Type: application/json` for POST requests.

### API index

`GET /` returns the API welcome message, version, and endpoint directory.

### Health check

`GET /health` and `GET /api/health` are public and return
`{ "status": "ok", "service": "tasks-api" }` when the API and database are
available. Use either endpoint to verify a local server or a Render deployment.

### Register

`POST /api/register`

Provide an email or username and a password of at least 8 characters:

```json
{
  "email": "person@example.com",
  "password": "a-strong-password"
}
```

`username` is optional. A successful registration returns `201 Created`.

### Login

`POST /api/login`

Send the same email or username and password. A successful login returns a
JWT in the `token` property.

### List and create tasks

Both task endpoints require the login token. In Postman, select the
**Authorization** tab, choose **Bearer Token**, and paste the token returned
by `/api/login`.

`GET /api/tasks` returns the authenticated user's tasks.

`POST /api/tasks` creates a task:

```json
{
  "title": "Finish the assignment",
  "description": "Verify the API",
  "completed": false
}
```

The title is required; description and completed are optional.

`PUT /api/tasks/:id` updates the provided task fields. `DELETE /api/tasks/:id`
deletes a task. Both routes require the same Bearer Token authorization and only
allow access to the authenticated user's tasks.