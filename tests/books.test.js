const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function request(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return { status: response.status, body: await response.json() };
}

const validBook = {
  title: 'Test Driven Development',
  author: 'Kent Beck',
  genre: 'Technology',
  publishedYear: 2002,
  available: true,
};

test('GET /api/books returns the three required initial records', async () => {
  const result = await request('/api/books');
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.map((book) => book.id), [101, 102, 103]);
  assert.equal(result.body[0].title, 'Wings of Fire');
  assert.equal(result.body[2].available, false);
});

test('POST /api/books creates a book with a unique generated numeric ID', async () => {
  const result = await request('/api/books', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(validBook),
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.id, 104);
  assert.equal(result.body.title, validBook.title);
  assert.equal(typeof result.body.id, 'number');
});

test('POST rejects missing fields, incorrect types, and client-supplied IDs', async () => {
  const headers = { 'content-type': 'application/json' };
  const missing = await request('/api/books', { method: 'POST', headers, body: JSON.stringify({ title: 'Missing fields' }) });
  assert.equal(missing.status, 400);
  const wrongType = await request('/api/books', {
    method: 'POST', headers, body: JSON.stringify({ ...validBook, available: 'yes' }),
  });
  assert.equal(wrongType.status, 400);
  const duplicate = await request('/api/books', {
    method: 'POST', headers, body: JSON.stringify({ ...validBook, id: 101 }),
  });
  assert.equal(duplicate.status, 400);
});

test('GET /api/books/:id handles existing, missing, and invalid IDs', async () => {
  assert.equal((await request('/api/books/101')).status, 200);
  assert.equal((await request('/api/books/9999')).status, 404);
  assert.equal((await request('/api/books/not-a-number')).status, 400);
});

test('PUT /api/books/:id validates and updates an existing book', async () => {
  const updated = { ...validBook, title: 'Updated Book' };
  const result = await request('/api/books/101', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(updated),
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.id, 101);
  assert.equal(result.body.title, 'Updated Book');
  assert.equal((await request('/api/books/9999', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(validBook),
  })).status, 404);
  assert.equal((await request('/api/books/101', {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...updated, publishedYear: '2002' }),
  })).status, 400);
});

test('DELETE /api/books/:id removes an existing book and returns 404 when repeated', async () => {
  const deleted = await request('/api/books/102', { method: 'DELETE' });
  assert.equal(deleted.status, 200);
  assert.match(deleted.body.message, /deleted successfully/i);
  assert.equal((await request('/api/books/102', { method: 'DELETE' })).status, 404);
});

test('author filter matches regardless of casing and returns an empty array when unmatched', async () => {
  const exact = await request('/api/books/filter?author=J.K.%20Rowling');
  assert.equal(exact.status, 200);
  assert.equal(exact.body.length, 1);
  const differentCase = await request('/api/books/filter?author=j.k.%20rowling');
  assert.equal(differentCase.status, 200);
  assert.deepEqual(differentCase.body, exact.body);
  const unmatched = await request('/api/books/filter?author=Nobody');
  assert.equal(unmatched.status, 200);
  assert.deepEqual(unmatched.body, []);
});

test('malformed JSON and missing author filter values return useful 400 errors', async () => {
  const malformed = await fetch(`${baseUrl}/api/books`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad json',
  });
  assert.equal(malformed.status, 400);
  assert.match((await malformed.json()).message, /malformed JSON/i);
  assert.equal((await request('/api/books/filter')).status, 400);
});
