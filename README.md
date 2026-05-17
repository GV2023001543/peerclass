# PeerClass 🎙️⬡

A peer teaching platform for college students — voice + live collaborative whiteboard sessions, filtered by branch and degree.

## Tech Stack

- **Frontend**: React + Vite, Excalidraw, Agora RTC SDK
- **Backend**: Node.js + Express, Socket.io
- **Database**: MongoDB (Mongoose)
- **Voice**: Agora.io (audio-only)
- **Whiteboard**: @excalidraw/excalidraw (real-time sync via Socket.io)
- **Auth**: JWT + bcrypt

---

## Setup

### 1. Prerequisites

- Node.js 18+
- MongoDB Atlas account (free)
- Agora.io account (free — 10,000 mins/month)

### 2. Agora Setup

1. Go to [console.agora.io](https://console.agora.io)
2. Create a new project
3. Copy **App ID** and **App Certificate**

### 3. Server Setup

```bash
cd server
npm install
cp .env.example .env
# Fill in your .env values
npm run dev
```

### 4. Client Setup

```bash
cd client
npm install
cp .env.example .env
# Fill in your .env values
npm run dev
```

---

## Environment Variables

### server/.env
```
PORT=5000
MONGO_URI=mongodb+srv://...
JWT_SECRET=your_secret_key
AGORA_APP_ID=your_agora_app_id
AGORA_APP_CERTIFICATE=your_agora_certificate
CLIENT_URL=http://localhost:5173
```

### client/.env
```
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

---

## How It Works

1. **Register** with name, email, branch, degree
2. **Dashboard** — browse live sessions, filter by branch/degree
3. **Host** — create a session → go live → voice + whiteboard enabled
4. **Join** — enter any live session → listen to voice + see whiteboard in real time
5. **End** — host ends session → everyone gets redirected

---

## Deployment

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend + Socket.io | Render |
| Database | MongoDB Atlas |

### Vercel (Frontend)
- Set `VITE_API_URL` and `VITE_SOCKET_URL` to your Render URL

### Render (Backend)
- Set all server env vars in Render dashboard
- Start command: `node server.js`

---

## Project Structure

```
peerclass/
├── server/
│   ├── server.js           # Entry point
│   ├── routes/
│   │   ├── auth.js         # Register, login
│   │   ├── sessions.js     # CRUD for sessions
│   │   └── agora.js        # Token generation
│   ├── models/
│   │   ├── User.js
│   │   └── Session.js
│   ├── middleware/
│   │   └── auth.js         # JWT middleware
│   └── socket/
│       └── index.js        # Socket.io handlers
└── client/
    └── src/
        ├── pages/
        │   ├── Register.jsx
        │   ├── Login.jsx
        │   ├── Dashboard.jsx
        │   ├── CreateSession.jsx
        │   └── Room.jsx        # Voice + Whiteboard
        ├── context/
        │   └── AuthContext.jsx
        ├── api.js
        └── App.jsx
```
