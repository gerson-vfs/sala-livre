# Sala Livre

Sala Livre is a REST API for booking meeting rooms. Members can reserve active rooms and manage their own bookings. Administrators manage rooms and can list or cancel any reservation.

## Run locally

Install Docker with Docker Compose, then run:

```sh
docker compose up --build
```

The API is available at `http://localhost:3000`. Compose starts PostgreSQL, waits for it to accept connections, applies the versioned migrations, and starts NestJS. Set `API_PORT` to use another host port. Set `JWT_SECRET` to a stable random value if tokens should survive API restarts. With the local default, the API generates a fresh secret on startup.

Public registration creates members. To provision an administrator, pass your own email and password as environment variables. The following example credentials are for local evaluation:

```sh
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='local-example-password' \
  docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD api npm run admin:create
```

## Run the tests

```sh
docker compose run --build --rm test
```

Jest and Supertest exercise the HTTP API against a separate PostgreSQL database. The test runner applies the same migrations, resets the test tables between cases, and controls the clock for time-sensitive rules. The suite covers R1 through R7, including concurrent requests, access control, validation, pagination, filtering, and availability.

## API reference

Send `Authorization: Bearer <accessToken>` on protected requests. For JSON bodies, send `Content-Type: application/json`.

| Method and path | Access | Input and successful response |
| --- | --- | --- |
| `POST /auth/register` | Public | Body `{ email, password }`. Returns `201` with `{ id, email, role }`. Emails are trimmed and lowercased. Passwords must be 8 to 72 UTF-8 bytes. |
| `POST /auth/login` | Public | Body `{ email, password }`. Returns `200` with `{ accessToken }`. The JWT expires after one hour. |
| `GET /rooms` | Member or admin | Returns `200` with a paginated list of active and inactive rooms. |
| `POST /rooms` | Admin | Body `{ name, capacity, location }`. Use a positive integer for `capacity`. Returns the new active room with `201`. |
| `PATCH /rooms/:id` | Admin | At least one of `name`, `capacity`, or `location`. Returns the updated room with `200`. |
| `PATCH /rooms/:id/deactivate` | Admin | Marks the room inactive. Returns `204`. Existing reservations retain their status. |
| `POST /reservations` | Member | Body `{ roomId, startAt, endAt }`. The bearer token identifies the owner. Returns `201` with `{ id, roomId, userId, startAt, endAt, status }`. |
| `GET /reservations` | Member or admin | Returns `200` with a paginated list that includes cancelled records. Members see their own reservations. Admins see all reservations and may combine `roomId`, `userId`, and a date interval. |
| `PATCH /reservations/:id/cancel` | Owner or admin | Changes the status to `cancelled` and returns `204`. The one-hour rule applies to both roles. |
| `GET /rooms/:id/availability?date=YYYY-MM-DD` | Member or admin | Returns `200` with `{ roomId, date, intervals }`. Each interval has `startAt` and `endAt`. An inactive room returns an empty interval list. |

List responses contain `{ items, page, limit, total }`. The default page is `1` and the default limit is `20`, with a maximum of `100`. Results use ascending ID order. To filter reservations by date, send both `from` and `to` with `from` earlier than `to`. The filter includes reservations that intersect that half-open interval.

Send ISO 8601 timestamps with `Z` or an explicit offset such as `-03:00`. Responses express instants in UTC. The booking day and availability window use `America/Fortaleza`. Availability reports gaps across the full 07:00–20:00 window. Booking requests apply the minimum duration, maximum duration, and future-time rules to the selected portion of a gap.

For example, the following body requests a one-hour slot. Use a future local date and an existing room ID.

```json
{
  "roomId": 1,
  "startAt": "2030-06-10T08:00:00-03:00",
  "endAt": "2030-06-10T09:00:00-03:00"
}
```

Errors contain `{ statusCode, code, message }`. The API uses `400` for malformed input, `401` for authentication failures, `403` for access violations, `404` for missing resources, `409` for state conflicts, and `422` for violated time rules.

## Architecture and concurrency

NestJS modules group authentication, rooms, and reservations. Controllers define the HTTP contract, guards enforce access, and services own the business rules and transaction boundaries. TypeORM maps the relational data, and versioned migrations define schema changes. PostgreSQL enforces the relationships and the overlap invariant across application instances.

**R1 uses a PostgreSQL exclusion constraint.** The migration uses `btree_gist` to combine room equality with overlap on `tstzrange(start_at, end_at, '[)')`. The predicate limits the constraint to active reservations, so cancellation releases the slot and adjacent intervals are allowed. The API maps the constraint's `23P01` violation to `409 RESERVATION_OVERLAP`. The suite tests the constraint with a direct database insert and tests concurrent booking requests through HTTP.

**R5 and R7 use row locks.** A booking transaction uses `READ COMMITTED` and locks the user before the room. The user lock serializes the count and insert across rooms. The room lock serializes booking with deactivation because both operations write-lock the same room row. Cancellation locks the reservation before checking its status and its one-hour deadline.

**Trade-offs.** Bookings for a busy room serialize briefly even when they use different times. Keeping the transactions short makes this a reasonable trade-off for a straightforward lock order and predictable state. Availability is computed on demand and reflects the bookings visible at query time. The create endpoint remains authoritative when another user takes a slot after it was listed.

**Scope and AI use.** The implementation covers the required challenge scope. Optional sample data, a health endpoint, structured operational logs, login rate limiting, caching, CI, a public deployment, and a frontend were left out. With more time, the first additions would be CI for the PostgreSQL suite and a health endpoint. Codex assisted with planning, writing the tests before the corresponding implementation, implementing the API and migrations, running verification, and drafting this README.
