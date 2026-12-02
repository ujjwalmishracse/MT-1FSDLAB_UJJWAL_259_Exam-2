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
after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function request(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return { status: response.status, body: await response.json() };
}
const validBook = { title: 'Test Driven Development', author: 'Kent Beck', genre: 'Technology', publishedYear: 2002, available: true };
const json = { 'content-type': 'application/json' };

test('GET all returns the exact starter records and fields', async () => {
  const { status, body } = await request('/api/books');
  assert.equal(status, 200);
  assert.deepEqual(body.map(({ id }) => id), [101, 102, 103]);
  assert.deepEqual(body[0], { id: 101, title: 'Wings of Fire', author: 'A.P.J. Abdul Kalam', genre: 'Autobiography', publishedYear: 1999, available: true });
  assert.deepEqual(Object.keys(body[0]), ['id', 'title', 'author', 'genre', 'publishedYear', 'available']);
});

test('POST validates required fields and strict types without changing the collection', async () => {
  const initial = (await request('/api/books')).body.length;
  for (const invalid of [
    { ...validBook, title: '' }, { ...validBook, author: 7 }, { ...validBook, genre: ' ' },
    { ...validBook, publishedYear: '2002' }, { ...validBook, publishedYear: 0 },
    { ...validBook, available: 'true' }, { title: 'Missing' }, { ...validBook, id: 101 },
  ]) {
    const result = await request('/api/books', { method: 'POST', headers: json, body: JSON.stringify(invalid) });
    assert.equal(result.status, 400);
    assert.equal(typeof result.body.message, 'string');
  }
  assert.equal((await request('/api/books')).body.length, initial);
});

test('POST creates a generated numeric ID and GET finds it', async () => {
  const created = await request('/api/books', { method: 'POST', headers: json, body: JSON.stringify(validBook) });
  assert.equal(created.status, 201);
  assert.equal(created.body.id, 104);
  assert.deepEqual((await request('/api/books/104')).body, created.body);
  assert.equal((await request('/api/books/not-a-number')).status, 400);
  assert.equal((await request('/api/books/9999')).status, 404);
});

test('PUT requires a complete valid record and only then updates', async () => {
  const incomplete = await request('/api/books/101', { method: 'PUT', headers: json, body: JSON.stringify({ title: 'Changed' }) });
  assert.equal(incomplete.status, 400);
  assert.equal((await request('/api/books/101')).body.title, 'Wings of Fire');
  const updated = await request('/api/books/101', { method: 'PUT', headers: json, body: JSON.stringify({ ...validBook, title: 'Updated Book' }) });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.title, 'Updated Book');
  assert.equal((await request('/api/books/9999', { method: 'PUT', headers: json, body: JSON.stringify(validBook) })).status, 404);
});

test('DELETE removes an existing book and returns 404 when repeated', async () => {
  assert.equal((await request('/api/books/102', { method: 'DELETE' })).status, 200);
  assert.equal((await request('/api/books/102', { method: 'DELETE' })).status, 404);
  assert.equal((await request('/api/books/invalid', { method: 'DELETE' })).status, 400);
});

test('author filter is case-insensitive, partial, ordered before ID, and returns empty arrays', async () => {
  assert.equal((await request('/api/books/filter?author=J.K.%20ROWLING')).body[0].id, 103);
  assert.equal((await request('/api/books/filter?author=rowl')).body.length, 1);
  assert.deepEqual((await request('/api/books/filter?author=Nobody')).body, []);
  assert.equal((await request('/api/books/filter')).status, 400);
});

test('malformed JSON has a clear 400 response', async () => {
  const response = await fetch(`${baseUrl}/api/books`, { method: 'POST', headers: json, body: '{bad json' });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /malformed JSON/i);
});
