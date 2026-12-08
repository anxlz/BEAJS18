# BEAJS Messenger (SOCKET_CHAT_APP)

A desktop-style chat front end for the **BEAJS18 Social App API** (Express + GraphQL + Socket.io). It lives in the same repo as the backend.
Plain HTML, CSS and JavaScript. No build step, no CDN, no npm install.

The look is inspired by the classic Windows XP era instant messengers (blue title bars, taskbar, contact list with Online/Offline groups, chat windows with emoticons, pop-up toasts). It uses its own name and its own icons.

## Run

**With the backend (same repo, easiest)**

1. In the `BEAJS18` project run `npm run start:dev` (MongoDB and Redis must be running).
2. Open `http://localhost:3000/app/` and sign in with a confirmed account of the Social App.

The backend serves this folder at `/app`, so the API address is the same server and no setup is needed.

**Alone (any static server)**

1. Start the backend on `http://localhost:3000`.
2. Serve this folder with VS Code **Live Server** on `index.html`, or `npx serve .` inside this folder.

Do not open `index.html` by double click (`file://`): use a server.

## Server address

- Default: `js/config.js` -> `API_URL` (the same server when opened at `/app/`, otherwise `http://localhost:3000`).
- Per browser: open the page with `?api=http://localhost:4000`, or use **Change server...** on the sign-in window.

## What works (against BEAJS18)

| Feature | Backend used |
|---|---|
| Sign in, remember me, auto token refresh, sign out | `POST /auth/login`, `/auth/rotate-token`, `/auth/logout` |
| My profile and picture | `GET /user/profile`, `GET /uploads/pre-signed/*` |
| Contact list (friends) | `GET /user/friends` |
| Online / offline presence | GraphQL `profile { isOnline }`, socket `user_online`, `user_offline` |
| One-to-one chat, history, "Show earlier messages" | `GET /chat`, socket `send_message`, `new_message`, `success_message` |
| "is typing a message" | socket `typing`, `user_typing` |
| Group chat, members, create group with picture | `GET/POST /chat/group`, `GET /chat/groups`, socket `join_room`, `send_group_message` |
| New message pop-up, taskbar flash, unread badge, sound | client side |

## Rules from the backend

- You can chat with **friends only**. Make friends in the Social App first (friend request and accept).
- A group needs at least one friend, a name of 2 to 40 characters, and an optional picture (png, jpg or webp, up to 2 MB).
- Pictures need the AWS S3 keys on the backend (profile and group pictures use pre-signed links). Without S3 the default avatar is shown.
- New groups made by other people appear after a few seconds (the app checks every 25 seconds and when the tab gets focus).

## Files

```
index.html          page with the desktop and taskbar
css/messenger.css   all styles
js/config.js        API address
js/emoticons.js     text smileys to pictures (safe rendering)
js/ui.js            windows, menus, dialogs, toasts
js/app.js           login, API calls, socket events, chats
js/vendor/          socket.io client 4.8
avatar/, sounds/    default picture and notification sound
```

Messages are always shown as text (HTML is escaped), links become clickable.
