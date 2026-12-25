# 📖 API Reference

> **Complete REST API documentation for CrystalTides**

The CrystalTides API is a RESTful API built with Express.js and TypeScript. It provides endpoints for user management, game integration, content management, and more.

---

## 🚀 Quick Start

### Base URL

```
Development: http://localhost:3001/api
Production: https://api.crystaltides.com/api
```

### Authentication

Most endpoints require authentication via JWT token:

```http
Authorization: Bearer <your-jwt-token>
```

Get your token by logging in via `/api/auth/login`.

---

## 📚 Interactive Documentation

### Swagger UI

**Live API documentation with interactive testing**:

```
http://localhost:3001/api/docs
```

The Swagger UI provides:

- ✅ Complete endpoint reference
- ✅ Request/response schemas
- ✅ Try-it-out functionality
- ✅ Authentication testing

### OpenAPI Spec

The OpenAPI 3.1 document is committed as [`openapi.json`](./openapi.json). It is generated
from `apps/web-server/config/apiOperations.ts` and the route comments:

```bash
pnpm --filter @crystaltides/server run openapi:generate
```

Operations marked `x-verified-contract` are checked against real responses in the server
tests. If this page and `openapi.json` disagree about one of them, `openapi.json` is right.

| Operation                       | Access                          |
| ------------------------------- | ------------------------------- |
| `POST /api/auth/2fa/verify`     | Own session                     |
| `GET /api/admin/access`         | `panel.access`, second factor   |
| `GET /api/users`                | `users.read`, second factor     |
| `PATCH /api/users/:id/role`     | `roles.assign`, second factor   |
| `GET /api/roadmap/config`       | Public                          |
| `GET /api/roadmap/streak`       | Own session                     |
| `POST /api/roadmap/claim`       | Own session                     |
| `PUT /api/roadmap/admin/config` | `rewards.manage`, second factor |
| `PUT /api/settings/:key`        | `settings.write`, second factor |
| `POST /api/admin/upload-mod`    | `settings.write`, second factor |

Which role holds each permission, and the policy of every other route, is in
[ACCESS_POLICY.md](./ACCESS_POLICY.md). Where the second factor is required, send the session
and also the `admin_2fa_token` cookie that `POST /api/auth/2fa/verify` sets, or the
`x-admin-token` header.

---

## 🔐 Authentication Endpoints

### POST `/api/auth/register`

Register a new user account.

**Request Body**:

```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "username": "PlayerName"
}
```

**Response** (201 Created):

```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "PlayerName"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### POST `/api/auth/login`

Authenticate and receive JWT token.

**Request Body**:

```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response** (200 OK):

```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "PlayerName",
    "role": "user"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### POST `/api/auth/discord`

Authenticate via Discord OAuth.

**Request Body**:

```json
{
  "code": "discord-oauth-code"
}
```

---

## 👤 User Endpoints

### GET `/api/users/:username`

Get public user profile.

**Response** (200 OK):

```json
{
  "id": "uuid",
  "username": "PlayerName",
  "avatar_url": "https://...",
  "role": "user",
  "minecraft_uuid": "...",
  "created_at": "2026-01-01T00:00:00Z"
}
```

### GET `/api/users/me`

Get authenticated user's profile (requires auth).

**Headers**:

```
Authorization: Bearer <token>
```

**Response** (200 OK):

```json
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "PlayerName",
  "discord_id": "...",
  "minecraft_uuid": "...",
  "role": "user"
}
```

### PATCH `/api/users/me`

Update authenticated user's profile.

**Request Body**:

```json
{
  "username": "NewUsername",
  "avatar_url": "https://..."
}
```

---

## 📰 News Endpoints

### GET `/api/news`

Get published news articles.

**Query Parameters**:

- `category` (optional): Filter by category
- `limit` (optional): Number of results (default: 10)
- `offset` (optional): Pagination offset

**Response** (200 OK):

```json
{
  "news": [
    {
      "id": "uuid",
      "title": "Server Update 1.0",
      "content": "...",
      "category": "update",
      "author": {
        "username": "Admin",
        "avatar_url": "..."
      },
      "created_at": "2026-01-01T00:00:00Z"
    }
  ],
  "total": 50
}
```

### GET `/api/news/:id`

Get single news article.

### POST `/api/news`

Create news article (admin only).

**Headers**:

```
Authorization: Bearer <admin-token>
```

**Request Body**:

```json
{
  "title": "New Event Announced",
  "content": "Full article content...",
  "category": "event",
  "published": true
}
```

---

## 🎰 Gacha Endpoints

### POST `/api/gacha/roll`

Perform a gacha roll (requires auth + linked Minecraft account).

Send a client-generated UUID as `requestId` in the JSON body. Reuse it with
the same parameters when retrying a roll. A committed roll returns its stored
result without a second charge or queue entry. Reusing the UUID for different
parameters under the same authenticated account returns `409`.

**Headers**:

```
Authorization: Bearer <token>
```

**Response** (200 OK):

```json
{
  "result": {
    "item": "Diamond Sword",
    "rarity": "legendary",
    "quantity": 1
  },
  "balance": 450
}
```

**Error** (400 Bad Request):

```json
{
  "error": "Insufficient balance"
}
```

### GET `/api/gacha/history`

Get user's gacha roll history.

**Response** (200 OK):

```json
{
  "history": [
    {
      "id": "uuid",
      "item": "Diamond Sword",
      "rarity": "legendary",
      "rolled_at": "2026-01-01T00:00:00Z"
    }
  ]
}
```

---

## 📊 Player Stats Endpoints

### GET `/api/stats/:username`

Get Minecraft player statistics.

**Response** (200 OK):

```json
{
  "username": "PlayerName",
  "uuid": "minecraft-uuid",
  "playtime": 12345,
  "blocks_mined": 5000,
  "blocks_placed": 3000,
  "rank": "VIP",
  "last_seen": "2026-01-10T00:00:00Z"
}
```

`blocks_mined` y `blocks_placed` son `null` cuando nadie los mide. Salen de `linked_accounts`, que
rellena CrystalCore solo para cuentas vinculadas. El plugin aún no guarda los bloques colocados.

---

## 🎫 Ticket Endpoints

### GET `/api/tickets`

Get user's support tickets (requires auth).

### POST `/api/tickets`

Create a new support ticket.

**Request Body**:

```json
{
  "title": "Bug Report",
  "description": "Detailed description...",
  "priority": "medium"
}
```

### GET `/api/tickets/:id`

Get specific ticket details.

### PATCH `/api/tickets/:id`

Update ticket (staff only).

---

## 🔗 Account Linking Endpoints

### POST `/api/link/request`

Request a link code to connect Minecraft account.

**Response** (200 OK):

```json
{
  "code": "ABC123",
  "expires_at": "2026-01-10T01:00:00Z"
}
```

### POST `/api/link/verify`

Verify and complete account linking.

**Request Body**:

```json
{
  "code": "ABC123"
}
```

---

## ⚙️ Admin Endpoints

### GET `/api/users`

List all users (`users.read`, requires the second factor). Filter by name or email with `?search=`.

### PATCH `/api/users/:id/role`

Update user role (`roles.assign`, requires the second factor). Answers with the new role, not
with the account. Nobody can change their own role.

**Request Body**:

```json
{
  "role": "moderator"
}
```

### POST `/api/admin/commands`

Queue a Minecraft command for execution.

**Request Body**:

```json
{
  "command": "give PlayerName diamond 64"
}
```

---

## 📡 WebSocket Events

### Connection

```javascript
const ws = new WebSocket('ws://localhost:3001');

ws.onopen = () => {
  console.log('Connected to CrystalTides WebSocket');
};
```

### Events

**Server → Client**:

```javascript
// Command refresh notification
{
  "type": "REFRESH_COMMANDS"
}

// News update
{
  "type": "NEWS_UPDATE",
  "data": {
    "id": "uuid",
    "title": "New Article"
  }
}

// User status change
{
  "type": "USER_STATUS",
  "data": {
    "username": "PlayerName",
    "online": true
  }
}
```

**Client → Server**:

```javascript
// Heartbeat
ws.send('ping');
// Response: 'pong'
```

---

## 🚨 Error Responses

### Standard Error Format

```json
{
  "success": false,
  "error": { "code": "ERROR_CODE", "message": "Error message" },
  "meta": { "requestId": "uuid" }
}
```

Every response carries the same id in the `X-Request-Id` header, and the server logs it with
each 5xx error. The role check, request validation, settings and mod uploads still answer with
older shapes (`{ "error": "text" }` or `{ "message": "text" }`); `openapi.json` lists which.

### Common Error Codes

| Code               | Status | Description                       |
| ------------------ | ------ | --------------------------------- |
| `UNAUTHORIZED`     | 401    | Missing or invalid authentication |
| `FORBIDDEN`        | 403    | Insufficient permissions          |
| `NOT_FOUND`        | 404    | Resource not found                |
| `VALIDATION_ERROR` | 400    | Invalid request data              |
| `RATE_LIMIT`       | 429    | Too many requests                 |
| `SERVER_ERROR`     | 500    | Internal server error             |

---

## 🔒 Rate Limiting

**Default Limits**:

- **Authentication**: 5 requests/minute per IP
- **API Endpoints**: 100 requests/minute per user
- **Gacha Rolls**: 10 requests/minute per user

**Headers**:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704931200
```

---

## 📦 Response Pagination

For endpoints that return lists:

**Query Parameters**:

```
?limit=20&offset=0
```

**Response**:

```json
{
  "data": [...],
  "pagination": {
    "total": 150,
    "limit": 20,
    "offset": 0,
    "has_more": true
  }
}
```

---

## 🧪 Testing the API

### Using cURL

```bash
# Register
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123","username":"TestUser"}'

# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}'

# Get profile (with token)
curl http://localhost:3001/api/users/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Using Postman

1. Import the OpenAPI spec from `docs/api/openapi.json`
2. Set up environment variables for `base_url` and `token`
3. Use the pre-configured requests

---

## 📚 Related Documentation

- [[Supabase Integration](../architecture/SUPABASE_INTEGRATION.md)] - Database and auth
- [[Web Server](../../apps/web-server/README.md)] - Backend implementation

---

## 🔗 External Resources

- [Swagger UI](http://localhost:3001/api/docs) - Interactive documentation
- [OpenAPI Specification](https://swagger.io/specification/)
- [Express.js Documentation](https://expressjs.com/)

---

_Last updated: January 10, 2026_
