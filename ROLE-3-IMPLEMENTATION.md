# Role 3 Implementation (Database & Data Modeling)

This project now implements Role 3 end-to-end on MongoDB with Mongoose.

## Collections

- `users` via `backend/models/User.js`
- `events` via `backend/models/Event.js`
- `forms` via `backend/models/Form.js`
- `questions` via `backend/models/Question.js`
- `responses` via `backend/models/Response.js`

## Relationships

- `User -> Events`: `events.ownerId`
- `Event -> Form`: `forms.eventId` (unique)
- `Form -> Questions`: `questions.formId`
- `Event -> Responses`: `responses.eventId`

## Indexing

- `responses.eventId`
- `responses.eventId + createdAt`
- `events.ownerId`
- `events.ownerId + createdAt`
- `forms.eventId` (unique)
- `questions.formId + order`

## Data Integrity Rules

- Responses are anonymous (no `userId` stored in `responses`).
- Optional text fields supported (`textValue` nullable).
- All main collections use timestamps.
- Rating answers are validated against question ranges (`minRating` / `maxRating`).
- Required questions are enforced before response save.

## Aggregations

Implemented in `backend/services/dashboard.service.js`:

- `totalResponses`
- `averageRating`
- `ratingDistribution`

## API Endpoints Backed by DB

- `POST /api/events`
- `GET /api/events`
- `GET /api/events/:id`
- `POST /api/forms`
- `POST /api/responses`
- `POST /api/feedback` (alias to response submission)
- `GET /api/responses?eventId=...`
- `GET /api/dashboard`
- `GET /api/dashboard/:eventId`
