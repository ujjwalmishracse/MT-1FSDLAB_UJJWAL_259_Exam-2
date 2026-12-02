const express = require('express');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

const books = [
  { id: 101, title: 'Wings of Fire', author: 'A.P.J. Abdul Kalam', genre: 'Autobiography', publishedYear: 1999, available: true },
  { id: 102, title: 'The Alchemist', author: 'Paulo Coelho', genre: 'Fiction', publishedYear: 1988, available: true },
  { id: 103, title: 'Harry Potter', author: 'J.K. Rowling', genre: 'Fantasy', publishedYear: 1997, available: false },
];
const requiredFields = ['title', 'author', 'genre', 'publishedYear', 'available'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function validateBook(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Request body must be a JSON object.';
  for (const field of requiredFields) {
    if (!Object.hasOwn(body, field)) return `The ${field} field is required.`;
  }
  for (const field of ['title', 'author', 'genre']) {
    if (typeof body[field] !== 'string' || !body[field].trim()) return `${field} must be a non-empty string.`;
  }
  if (!Number.isInteger(body.publishedYear) || body.publishedYear <= 0) return 'publishedYear must be a positive whole number.';
  if (typeof body.available !== 'boolean') return 'available must be a Boolean.';
  return null;
}

function parseId(value) {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Keep filter above /:id so Express does not read "filter" as a book ID.
app.get('/api/books/filter', (req, res) => {
  const author = req.query.author;
  if (typeof author !== 'string' || !author.trim()) return res.status(400).json({ message: 'The author query parameter is required.' });
  return res.status(200).json(books.filter((book) => book.author.toLowerCase().includes(author.trim().toLowerCase())));
});

app.get('/api/books', (req, res) => res.status(200).json(books));

app.post('/api/books', (req, res) => {
  const error = validateBook(req.body);
  if (error) return res.status(400).json({ message: error });
  if (Object.hasOwn(req.body, 'id')) return res.status(400).json({ message: 'Book IDs are generated automatically.' });
  const book = {
    id: Math.max(100, ...books.map((item) => item.id)) + 1,
    title: req.body.title.trim(), author: req.body.author.trim(), genre: req.body.genre.trim(),
    publishedYear: req.body.publishedYear, available: req.body.available,
  };
  books.push(book);
  return res.status(201).json(book);
});

app.get('/api/books/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ message: 'Book ID must be a positive integer.' });
  const book = books.find((item) => item.id === id);
  if (!book) return res.status(404).json({ message: 'Book not found.' });
  return res.status(200).json(book);
});

app.put('/api/books/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ message: 'Book ID must be a positive integer.' });
  const book = books.find((item) => item.id === id);
  if (!book) return res.status(404).json({ message: 'Book not found.' });
  const error = validateBook(req.body);
  if (error) return res.status(400).json({ message: error });
  if (Object.hasOwn(req.body, 'id') && req.body.id !== id) return res.status(400).json({ message: 'The ID in the body must match the book ID in the URL.' });
  Object.assign(book, { title: req.body.title.trim(), author: req.body.author.trim(), genre: req.body.genre.trim(), publishedYear: req.body.publishedYear, available: req.body.available });
  return res.status(200).json(book);
});

app.delete('/api/books/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ message: 'Book ID must be a positive integer.' });
  const index = books.findIndex((item) => item.id === id);
  if (index < 0) return res.status(404).json({ message: 'Book not found.' });
  books.splice(index, 1);
  return res.status(200).json({ message: `Book ${id} deleted successfully.` });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && Object.hasOwn(err, 'body')) return res.status(400).json({ message: 'Request body contains malformed JSON.' });
  return res.status(500).json({ message: 'An unexpected server error occurred.' });
});

if (require.main === module) app.listen(PORT, () => console.log(`The Reading Room is running at http://localhost:${PORT}`));
module.exports = app;
