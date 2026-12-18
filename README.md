# IUBATStrangers

An anonymous, random peer-chat starter project for the IUBAT community. Built with Node.js, Express and Socket.IO.

## Run locally
1. Install Node.js 18 or newer.
2. Open this folder in a terminal.
3. Run `npm install`
4. Run `npm start`
5. Visit `http://localhost:3000`

## Deploy on Render
1. Create a GitHub repository and upload all files in this project (keep `server.js`, `package.json`, `README.md`, and the `public` folder at the repository root).
2. In Render, choose **New + → Web Service**, connect the repository.
3. Use:
   - Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance: a single instance (the demo matching queue is in memory).
4. Deploy. Render will provide a public `onrender.com` URL.

## Important limitations before public launch
- The matching queue and chat rooms are stored in server memory. They reset when the server restarts and do not work across multiple server instances. Use Redis (or another shared store) before scaling.
- There is no login or IUBAT email verification. Anyone with the link can enter, so the site cannot technically guarantee that every stranger is an IUBAT student. Add an institutional verification flow if that requirement is strict.
- Message history is not stored in a database; it disappears when users disconnect.
- Add moderation, abuse rate limits, privacy policy, and a clear reporting process before a public launch. Reports in this starter currently disconnect the pair and show a local confirmation; they are not yet delivered to a moderation dashboard.
- Socket.IO runs over HTTPS automatically when deployed behind Render's proxy.

## Features
- Responsive dark green/gold IUBAT-inspired landing page using the supplied logo.
- Anonymous random one-to-one matching.
- Live messages with timestamps and sent status.
- Skip confirmation dialog before leaving a conversation.
- Online counter, report action, and safety reminder.
