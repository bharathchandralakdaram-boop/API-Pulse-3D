# API Pulse — API Testing & Error Handling

An interactive, dark-themed API testing workbench built for learning and demonstrating HTTP requests, response inspection, and error recovery.

## Run locally

Requires **Node.js 20 or newer**. No external packages, accounts, or API keys are required.

```bash
git clone https://github.com/bharathchandralakdaram-boop/API-TESTING-AND-ERROR-HANDLING.git
cd API-TESTING-AND-ERROR-HANDLING
npm start
```

Open **http://localhost:3000** in your browser.

```bash
npm test
```

## Explore the workbench

- **Interactive 3D topology:** drag to orbit the client → gateway → service → response pipeline, use the mouse wheel to zoom, or click a node for its description. Keyboard users can use arrows, +/−, and Enter on the focused canvas. Actual request outcomes drive its visual state. The topology is conceptual, not a real network trace.
- **HTTP request builder:** send GET, POST, PUT, PATCH, DELETE, HEAD, and OPTIONS requests with configurable headers, payload, and timeout.
- **Response inspector:** see HTTP status, duration, size, JSON/text body, headers, and actionable diagnostic suggestions.
- **Session telemetry:** monitor successes, errors, request latency, and request history. Inspect past responses or clear the session.
- **Scenario library:** test nine built-in examples with a local demo server.

## Built-in scenarios

| Scenario | Method | Endpoint | Expected outcome |
|---|---|---|---|
| List users | GET | /api/demo/users | 200 |
| Create user | POST | /api/demo/users | 201 |
| Not found | GET | /api/demo/users/999 | 404 |
| Invalid payload | POST | /api/demo/users | 422 |
| Unauthorized | GET | /api/demo/unauthorized | 401 |
| Forbidden | GET | /api/demo/forbidden | 403 |
| Rate limited | GET | /api/demo/rate-limit | 429 |
| Server failure | GET | /api/demo/server-error | 500 |
| Request timeout | GET | /api/demo/slow | Client timeout |

## Architecture

- Frontend: HTML, modern CSS, JavaScript ES modules, and a dependency-free Canvas 2D renderer that projects actual 3D coordinates.
- Backend: Node.js HTTP server with realistic, intentionally simulated demo endpoints; sample user records are in-memory and reset when the server restarts.
- Tests: Node's built-in test runner covers the nine scenarios, validation, CRUD, cancellation, network failure, and static assets.

External API requests are made directly in the browser, so remote APIs must permit the origin through CORS. There is deliberately no arbitrary server-side request proxy. Session history stays in memory and is cleared on refresh. Do not use real credentials in public demos. The frontend is responsive and honors reduced-motion preferences for scene animation.

To deploy to a Node.js-compatible web host, set the start command to `npm start`. The server respects the host's `PORT` environment variable.
