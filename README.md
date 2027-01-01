# Anonymous Random Chat

A starter web app for anonymous, real-time **text** conversations using Node.js, Express and Socket.IO.

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in a browser.

## Before public launch — important
This is an MVP starter, not a production-ready service. The matching queue and reports are in memory and reset when the server restarts. It currently has no account system, persistent moderation queue, rate limiting, CAPTCHA, age assurance, abuse detection, or admin dashboard. The country selector is a simple matching preference, not verified geolocation. Add persistent storage, moderation tools, rate limits, HTTPS, privacy/terms pages, and safety processes before inviting the public. Deploy the Node server on a host that supports persistent WebSocket connections.
