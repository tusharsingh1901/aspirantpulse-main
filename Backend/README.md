# AspirantPulse

Government exam calendar and alerts for Indian aspirants. Follow exams and get notified when an admin publishes a notification, admit card, or result update.

AspirantPulse is an aggregator, not a government portal. Always verify dates and documents on the official commission website.

## Features

- Browse Central and State exams by board, stream, status and state
- Follow exams you are filling
- In-app and email alerts when an admin publishes an update
- Profile-based exam recommendations
- Exam-grounded AI assistant
- Admin CMS to create exams and publish updates

## Technical stack

### Frontend

- React.js
- Tailwind CSS
- Axios
- React Router
- i18n (English / Hindi)

### Backend

- Node.js with Express
- MongoDB with Mongoose
- JWT authentication
- Gemini for exam Q&A
- Nodemailer for alert emails (optional SMTP)

## Setup

1. Clone the repository and install both apps:

From the repository root:

```bash
cd Frontend && npm install
cd ../Backend && npm install
pip install -r scripts/scrape/requirements.txt
```

2. Copy environment files:

- `.env.example` → `.env`
- `../Frontend/.env.example` → `../Frontend/.env`

3. Load exam data:

```bash
npm run pipeline:exams
```

4. Start the API and the React app:

```bash
npm start
cd ../Frontend && npm start
```

## Main API routes

### Users

- `POST /api/v1/users/signup`
- `POST /api/v1/users/login`
- `POST /api/v1/users/google`
- `GET /api/v1/users/getme`
- `POST /api/v1/users/putdata`

### Exams

- `GET /api/v1/exams`
- `GET /api/v1/exams/filtered`
- `GET /api/v1/exams/:id`
- `GET /api/v1/exams/stats`
- `POST /api/v1/exams/follow` (JWT)
- `DELETE /api/v1/exams/follow/:id` (JWT)
- `GET /api/v1/exams/following` (JWT)
- `POST /api/v1/exams` (admin)
- `PUT /api/v1/exams/:id` (admin)
- `POST /api/v1/exams/:id/updates` (admin; fans out alerts)

### Notifications

- `GET /api/v1/notifications`
- `PATCH /api/v1/notifications/:id/read`
- `POST /api/v1/notifications/read-all`

### Recommendations and chatbot

- `GET /api/v1/recommendations/personalized`
- `POST /api/v1/chatbot/exam-response`

## License

MIT
