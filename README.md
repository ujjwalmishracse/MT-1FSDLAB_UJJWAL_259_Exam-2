# The Reading Room — Library Management System

A small, thoughtful library catalogue backed by a beginner-friendly REST API. The Express server stores books in a JavaScript array and serves the vanilla HTML, CSS, and JavaScript frontend from the same origin.

## Technologies

- Node.js and Express.js (CommonJS)
- In-memory JavaScript array storage
- HTML, CSS, and vanilla JavaScript
- Node's built-in test runner and an importable Postman collection

## Features

- Six REST API routes for listing, creating, viewing, updating, deleting, and filtering books by author.
- Complete request validation, generated numeric IDs, consistent JSON errors, and malformed JSON handling.
- Responsive editorial catalogue with live search, author filtering, availability counts, details, and full add/edit/delete actions.
- The frontend reads and changes data through the API; it contains no separate book dataset.

## Project structure

```text
.
├── server.js
├── package.json
├── package-lock.json
├── README.md
├── public/
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── postman/Library Book Management API.postman_collection.json
└── tests/books.test.js
```

## Install and run

Install Node.js, then run these commands from the repository root:

```bash
npm install
npm start
```

Open the catalogue at [http://localhost:3000](http://localhost:3000). The API is available under `/api/books`. To use a different port, set the `PORT` environment variable.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/books` | Return all books |
| POST | `/api/books` | Add a book and generate its ID |
| GET | `/api/books/filter?author=value` | Find books by author (case-insensitive partial match) |
| GET | `/api/books/:id` | Return one book |
| PUT | `/api/books/:id` | Replace all editable book fields |
| DELETE | `/api/books/:id` | Remove a book |

POST and PUT need every book field other than `id`. `publishedYear` must be a positive whole number and `available` must be a Boolean.

Sample POST JSON:

```json
{
  "title": "The Hobbit",
  "author": "J.R.R. Tolkien",
  "genre": "Fantasy",
  "publishedYear": 1937,
  "available": true
}
```

## Test

Run automated endpoint checks with:

```bash
npm test
```

To test manually, start the server and import `postman/Library Book Management API.postman_collection.json` into Postman. The collection includes status and response assertions; its requests are designed to run in order.

## Storage note

Books live in memory, not in a database. New, updated, and deleted records reset to the three starter records whenever the server restarts.
