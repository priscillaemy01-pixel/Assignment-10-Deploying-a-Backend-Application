# Assignment-10-Deploying-a-Backend-Application

## Run locally

Install dependencies and start the API from the project directory:

```powershell
npm.cmd install
npm.cmd start
```

The server listens on `http://localhost:3000` by default and creates the SQLite
database automatically. Set `PORT` and `JWT_SECRET` in `.env` for local or
production configuration. Do not commit `.env`.

## API

Use `Content-Type: application/json` for POST requests.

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