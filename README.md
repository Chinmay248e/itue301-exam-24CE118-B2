# SwiftParcel – Courier Booking & Tracking System

A full-stack MERN (MongoDB, Express.js, React + Vite, Node.js) courier booking and tracking application built for the **ITUE301 Advanced Web Development Frameworks** practical examination.

---

## 1. Project Overview

SwiftParcel enables customers to register, sign in with JWT authentication, calculate live shipping charges, book parcels from operational courier hubs, filter their shipments locally by status, and cancel active bookings. Dispatch agents have role-protected endpoints and a lazy-loaded Agent Operations Panel for managing hub availability and advancing parcel delivery statuses along a strict forward-only state machine.

Key architectural highlights:
- **Server-side pricing & validation**: Shipping charges (`₹50 + ₹20/kg`, `1.5×` for express, rounded to nearest rupee) are computed exclusively on the server.
- **Role-based access control (RBAC)**: JWT-authenticated routes (`authGuard`) paired with role checks (`authorize('agent')`).
- **In-memory caching**: `GET /api/v1/hubs` uses `node-cache` (60s TTL, key `hubs:all`) with `X-Cache: MISS` / `X-Cache: HIT` headers and automatic invalidation on hub updates.
- **Event-driven async notifications**: Custom `ParcelEventEmitter` emits `parcel-booked` after saving a parcel so `POST /api/v1/parcels` returns HTTP `201` immediately while a 2-second simulated SMS notification runs asynchronously.
- **Code splitting**: `AgentPanel` is lazy-loaded with `React.lazy()` and `<Suspense>` into a separate bundle chunk.

---

## 2. Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite 6, React Router DOM 6, CSS3 |
| Backend | Node.js, Express.js 4, `node-cache`, Node.js `events` (`EventEmitter`) |
| Database | MongoDB, Mongoose 8 |
| Security & Auth | JSON Web Tokens (`jsonwebtoken`, 1h expiry), `bcrypt` password hashing, CORS |

---

## 3. Folder Structure

```text
itue301-exam-24CE118-B2/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── hubController.js
│   │   └── parcelController.js
│   ├── events/
│   │   └── parcelEvents.js
│   ├── listeners/
│   │   └── notificationListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── requestLogger.js
│   │   └── validateParcel.js
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── NavBar.jsx
│   │   │   ├── ParcelCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── AgentPanel.jsx
│   │   │   ├── BookParcelPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyParcelsPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## 4. Prerequisites

- **Node.js** v18+ (tested on Node `v24.14.0`) and **npm** (`11.9.0`)
- **MongoDB Community Server** running locally on `127.0.0.1:27017` (or a valid MongoDB Atlas URI)
- **MongoDB Compass** (optional, for inspecting saved documents)

---

## 5. MongoDB Configuration

Ensure MongoDB is running on `127.0.0.1:27017`. The application uses the `swiftparcel` database by default (`mongodb://127.0.0.1:27017/swiftparcel`).

Collections created by Mongoose:
- `customers` (`name`, `email` unique, `password` select:false, `phone`, `role` enum `['customer', 'agent']`)
- `hubs` (`name` unique, `city`, `pincode` 6-digit, `isOperational` boolean)
- `parcels` (`trackingId` unique, `customerId` ref `Customer`, `originHubId` ref `Hub`, `destinationCity`, `weightKg`, `serviceType`, `charge`, `status`, compound index `{ customerId: 1, createdAt: -1 }`)

---

## 6. Environment Setup

Create local `.env` files from the provided examples (do **not** commit actual `.env` files):

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=replace_with_secure_secret
PORT=5000
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

---

## 7. Seed Instructions

From the `backend/` directory, run:

```bash
npm run seed
```

This idempotently upserts 4 courier hubs, including 1 non-operational hub:
1. `Ahmedabad Central Hub` (Ahmedabad, `380001`, operational: `true`)
2. `Mumbai West Hub` (Mumbai, `400001`, operational: `true`)
3. `Delhi North Hub` (New Delhi, `110001`, operational: `true`)
4. `Surat Maintenance Hub` (Surat, `395001`, operational: `false`)

### Safe Agent Account Provisioning

No agent credentials are hardcoded in source control. To provision an examination test agent safely, set `SEED_AGENT_EMAIL` and `SEED_AGENT_PASSWORD` in your local `backend/.env` (or pass CLI flags at runtime) before running the seed script:

```bash
node seed.js --agent-email=agent@swiftparcel.local --agent-password=YourSecurePassword
```

---

## 8. Backend Run Instructions

```bash
cd backend
npm install
npm start
```

For auto-reload during development:

```bash
npm run dev
```

The API listens on `http://localhost:5000` (health check: `GET /api/health`).

---

## 9. Frontend Run Instructions

```bash
cd frontend
npm install
npm run dev
```

Vite serves the React app on `http://localhost:5173`.

To build and preview the production bundle:

```bash
npm run build
npm run preview
```

---

## 10. API Endpoint Reference

Base URL: `http://localhost:5000/api/v1`

| # | Method & Endpoint | Auth & Role | Description | Success / Error Codes |
| --- | --- | --- | --- | --- |
| 1 | `POST /auth/register` | Public | Registers a new customer (role forced to `customer`, password hashed via `bcrypt`, password omitted from response) | `201`, `400`, `409` |
| 2 | `POST /auth/login` | Public | Verifies credentials and issues a 1-hour JWT containing `{ id, role }` | `200`, `400`, `401` |
| 3 | `GET /hubs` | Public | Lists all hubs; served via `node-cache` (`hubs:all`, 60s TTL) with `X-Cache: MISS` or `HIT` | `200` |
| 4 | `PATCH /hubs/:id` | `authGuard`, `authorize('agent')` | Updates hub fields (e.g., `isOperational`) and calls `hubCache.del('hubs:all')` | `200`, `400`, `401`, `403`, `404` |
| 5 | `POST /parcels` | `authGuard`, `validateParcel` | Verifies operational hub, generates unique `trackingId`, computes `charge` server-side, saves parcel, emits `parcel-booked` | `201`, `400`, `401`, `404` |
| 6 | `GET /parcels/my` | `authGuard` | Returns authenticated customer's parcels sorted newest-first (`{ customerId: 1, createdAt: -1 }`) with `originHubId` populated (`name`, `city`) | `200`, `401` |
| 7 | `PATCH /parcels/:id/cancel` | `authGuard` (owner only) | Cancels a parcel by `_id` or `trackingId` only if owned by caller and status is `booked` | `200`, `401`, `403`, `404`, `409` |
| 8 | `PATCH /parcels/:id/status` | `authGuard`, `authorize('agent')` | Advances status strictly forward (`booked` → `in-transit` → `out-for-delivery` → `delivered`) | `200`, `400`, `401`, `403`, `404`, `409` |
| 9 | `GET /parcels` | `authGuard`, `authorize('agent')` | Lists all parcels newest-first with `originHubId` and `customerId` populated for Agent Operations Panel | `200`, `401`, `403` |

---

## 11. Richardson Maturity Model Explanation

The **Richardson Maturity Model (RMM)** classifies REST APIs into four levels:

1. **Level 0 (The Swamp of POX)**: Single URI endpoint (e.g., `/api`) using HTTP `POST` as a transport tunnel for RPC-style actions.
2. **Level 1 (Resources)**: Introduces distinct resource URIs (`/hubs`, `/parcels`, `/auth`) instead of a single endpoint, though often still overusing `POST`.
3. **Level 2 (HTTP Verbs & Status Codes)**: Uses semantic HTTP methods (`GET`, `POST`, `PATCH`) mapped to resource actions alongside meaningful HTTP status codes (`200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`). **SwiftParcel implements Level 2** across all 8 endpoints.
4. **Level 3 (Hypermedia Controls / HATEOAS)**: Responses include hypermedia links (`_links`) telling clients what state transitions or actions are valid next (e.g., returning a `cancel` link only when `status === 'booked'`). Adding `_links` to parcel responses would elevate SwiftParcel to Level 3.

---

## 12. Lazy Loading Bundle-Size Measurement

Measured directly from `npm run build` (`vite build`) in `frontend/`:

| Asset / Chunk | Raw Size | Gzip Size | Load Strategy |
| --- | --- | --- | --- |
| `dist/index.html` | `0.44 kB` | `0.30 kB` | Initial document |
| `dist/assets/index-CetZ3drg.css` | `10.26 kB` | `2.65 kB` | Initial stylesheet |
| `dist/assets/index-B1sRepCg.js` | `182.01 kB` | `58.83 kB` | Main application bundle |
| `dist/assets/AgentPanel-BLzhqzPD.js` | `9.59 kB` | `2.87 kB` | **Lazy-loaded chunk** (`React.lazy` on `/agent`) |

Customers visiting `/`, `/book`, and `/my-parcels` never download `AgentPanel-BLzhqzPD.js` until an authenticated agent navigates to `/agent`.

---

## 13. Cache Response-Time Measurement

Measured against the running Express server (`backend/server.js`) and local MongoDB (`127.0.0.1:27017`):

| Request | `X-Cache` Header | Source | Client Total Time | Server `requestLogger` Time |
| --- | --- | --- | --- | --- |
| 1st `GET /api/v1/hubs` | `MISS` | MongoDB query + cache write | `14.06 ms` | `12 ms` |
| 2nd `GET /api/v1/hubs` | `HIT` | `node-cache` (`hubs:all`) | `1.37 ms` | `0 ms` |

---

## 14. Scaling Analysis (3 Backend Instances Behind a Load Balancer)

### Why `node-cache` Becomes Inconsistent Across 3 Instances
`node-cache` stores data strictly inside the Node.js process heap of a single server instance. With 3 instances (`A`, `B`, `C`):
- If an agent sends `PATCH /api/v1/hubs/:id` to instance `A`, only instance `A` runs `cache.del('hubs:all')`.
- Instances `B` and `C` continue serving stale hub data for up to 60 seconds (`TTL`), causing some customers to book against a hub that was just marked non-operational.

### Why In-Process `EventEmitter` Is Not Shared Between Instances
Node's `EventEmitter` dispatches events only to listeners registered in the same process memory. If a background worker runs separately or an instance restarts mid-wait (before the 2-second SMS task finishes), events are lost or duplicated/isolated per process without delivery guarantees, retries, or persistence.

### Replacing `node-cache` with Redis
- Deploy a shared **Redis** cluster accessed by all 3 backend instances via `ioredis` or `redis`.
- Store `hubs:all` in Redis (`SET hubs:all ... EX 60`).
- When any instance processes `PATCH /api/v1/hubs/:id`, it runs `DEL hubs:all` in Redis, immediately invalidating the cache for all 3 instances.

### Replacing `EventEmitter` with a Distributed Message Broker (e.g., RabbitMQ)
- On `POST /api/v1/parcels`, the API server publishes a `parcel-booked` message to a durable **RabbitMQ** exchange/queue and immediately returns `201 Created`.
- Dedicated notification consumer workers subscribe to the queue, process SMS delivery asynchronously, and acknowledge (`ACK`) messages only after completion—providing persistence, load balancing across workers, and automatic retries on failure.

### Stateless Backend Design
- Store no session state or mutable shared cache in local process memory.
- Keep authentication stateless via signed **JWTs** verified independently by any instance using shared `JWT_SECRET`.
- Persist all domain state in MongoDB, shared cache state in Redis, and async jobs in RabbitMQ so instances can scale horizontally or restart without user disruption.

---

## 15. Final Report Evidence & Screenshot Checklist

Use the checklist below to capture genuine verification screenshots from your running system:

- [ ] **MyParcels with ParcelCards and status filter**: Log in as a customer on `http://localhost:5173`, book 2–3 parcels, navigate to `/my-parcels`, and capture the `ParcelCard` grid with coloured badges and active status filter pills.
- [ ] **POST parcel response showing 201**: In Browser DevTools → Network tab (or Postman/Thunder Client), submit a parcel on `/book` and capture the `POST /api/v1/parcels` response with status `201 Created` and generated `trackingId`.
- [ ] **A 400 or 409 error response**: Trigger either a booking against `Surat Maintenance Hub` (`400 Bad Request`) or cancelling an already-cancelled/in-transit parcel / duplicate email registration (`409 Conflict`), and capture the error response payload and status code.
- [ ] **Separate `AgentPanel` chunk in build output**: Run `npm run build` inside `frontend/` and screenshot the terminal output showing `dist/assets/AgentPanel-*.js` as its own chunk.
- [ ] **Network tab under Slow 3G**: Open Chrome DevTools → Network → Throttle to **Slow 3G**, navigate to `/agent` as an agent, and capture both the `<Suspense>` loading fallback and the separate `AgentPanel-*.js` network fetch.
- [ ] **X-Cache MISS followed by HIT**: Call `GET http://localhost:5000/api/v1/hubs` twice (with `curl -i` or DevTools Network headers) and screenshot `X-Cache: MISS` on the first response and `X-Cache: HIT` on the second.
- [ ] **Console showing request response before notification completion**: Book a parcel and screenshot the backend terminal showing `[REQ] ... POST /api/v1/parcels 201` logged *before* `[NOTIFY] done ...` (approx. 2 seconds later).
- [ ] **MongoDB Compass showing saved Parcel document**: Open MongoDB Compass connected to `mongodb://127.0.0.1:27017`, browse `swiftparcel` → `parcels`, and screenshot a saved parcel document showing `trackingId`, `customerId`, `originHubId`, `charge`, `status`, and timestamps.

