# Testing Playground

A small full-stack publishing application intended to be the **application under test** for learning UI automation, API testing, exploratory testing, and performance/load testing.

This repository contains **application code only**. There is no Playwright/Jest/Postman/k6 suite, test-only database, reset endpoint, or test environment.

## Stack

- Node.js + Express
- SQLite (`better-sqlite3`)
- JWT authentication
- Vanilla HTML/CSS/JavaScript frontend

## Features

### Authentication

- Register
- Login / logout
- Remember-me behavior using browser storage
- Current-user profile
- Password validation
- Duplicate username/email handling
- Admin and regular-user roles

### Posts

- Create post
- Edit post
- Delete post
- Draft / published status
- Post ownership
- Admin moderation
- Search by title/content/author
- Published/draft filtering
- Newest/oldest sorting
- Pagination
- Post detail page

### Engagement

- Like / unlike a post
- Duplicate-like protection at API level
- Add comments
- Delete own comments
- Admin comment moderation
- Comment counts and like counts

### Error cases worth testing

The application naturally exposes scenarios such as:

- Missing or invalid authentication
- Expired/revoked token
- Invalid IDs
- Required-field validation
- Length validation
- Invalid email
- Duplicate registration
- Non-owner attempting to edit/delete a post
- Trying to access another user's draft
- Duplicate likes
- Deleting a missing resource
- Empty search results
- Pagination boundaries

## Run locally

### Requirements

Node.js 20+ is recommended.

### Install

```bash
npm install
```

### Start

```bash
npm start
```

Then open:

`http://localhost:3000`

For automatic restart while developing:

```bash
npm run dev
```

The SQLite database is created automatically at `data/app.db` on first startup.

## Demo accounts

These are normal sample accounts included on first launch:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin123!` |
| User | `alice` | `Password123!` |
| User | `bob` | `Password123!` |

The initial database contains several posts, including a draft owned by Bob, plus sample comments and likes.

## API reference

Base URL: `http://localhost:3000/api`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Application health |
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Authenticate user |
| GET | `/auth/me` | Current user |
| POST | `/auth/logout` | Revoke current token |
| GET | `/posts` | List/search/filter/sort/paginate posts |
| GET | `/posts/:id` | Get post detail |
| POST | `/posts` | Create post |
| PATCH | `/posts/:id` | Update post |
| DELETE | `/posts/:id` | Delete post |
| POST | `/posts/:id/likes` | Like post |
| DELETE | `/posts/:id/likes` | Unlike post |
| GET | `/posts/:postId/comments` | List comments |
| POST | `/posts/:postId/comments` | Add comment |
| DELETE | `/comments/:id` | Delete comment |

Authenticated endpoints use:

```http
Authorization: Bearer <token>
```

## Suggested testing flow

Start with manual exploratory testing through the browser and an API client. Then automate the same business flows at the UI and API layers. Finally use the normal running application as the target for load/performance experiments.

A useful first end-to-end journey is:

`Register → Login → Create Draft → Publish → Search → Open Detail → Like → Comment → Edit → Delete → Logout`

A second journey for authorization is:

`Alice creates a post → Bob opens it → Bob tries to edit/delete it → verify access is denied`
