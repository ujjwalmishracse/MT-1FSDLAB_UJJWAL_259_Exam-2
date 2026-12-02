const API = '/api/books';
const grid = document.querySelector('#book-grid');
const notice = document.querySelector('#notice');
const form = document.querySelector('#book-form');
const editor = document.querySelector('#book-dialog');
const details = document.querySelector('#detail-dialog');
let books = [];
let filteredBooks = null;
let authorFilter = '';
let noticeTimer;

async function api(path = '', options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || `Request failed (${response.status}).`);
  return payload;
}

function flash(message, isError = false) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.toggle('error', isError);
  noticeTimer = setTimeout(() => { notice.textContent = ''; notice.classList.remove('error'); }, 4500);
}

function updateStats(list) {
  document.querySelector('#total-count').textContent = list.length;
  document.querySelector('#available-count').textContent = list.filter((book) => book.available).length;
  document.querySelector('#unavailable-count').textContent = list.filter((book) => !book.available).length;
}

function renderCard(book) {
  const card = document.createElement('article');
  card.className = 'book-card';
  const top = document.createElement('div');
  top.className = 'card-top';
  const genre = document.createElement('span');
  genre.className = 'genre-tag'; genre.textContent = book.genre;
  const availability = document.createElement('span');
  availability.className = `availability${book.available ? '' : ' unavailable'}`;
  availability.textContent = book.available ? 'Available' : 'On loan';
  top.append(genre, availability);
  const title = document.createElement('h3'); title.textContent = book.title; title.tabIndex = 0;
  title.setAttribute('role', 'button'); title.setAttribute('aria-label', `View details for ${book.title}`);
  const showDetails = () => openDetails(book);
  title.addEventListener('click', showDetails);
  title.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); showDetails(); } });
  const author = document.createElement('p'); author.className = 'card-author'; author.textContent = `by ${book.author}`;
  const bottom = document.createElement('div'); bottom.className = 'card-bottom';
  const year = document.createElement('span'); year.textContent = `PUBLISHED ${book.publishedYear}`;
  const actions = document.createElement('span'); actions.className = 'card-actions';
  const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit'; edit.setAttribute('aria-label', `Edit ${book.title}`); edit.addEventListener('click', () => openEditor(book));
  const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove'; remove.setAttribute('aria-label', `Remove ${book.title}`); remove.addEventListener('click', () => deleteBook(book));
  actions.append(edit, remove); bottom.append(year, actions); card.append(top, title, author, bottom);
  return card;
}

function visibleBooks() {
  const term = document.querySelector('#search-input').value.trim().toLowerCase();
  return (filteredBooks || books).filter((book) => (!authorFilter || book.author.toLowerCase().includes(authorFilter.toLowerCase()))
    && (!term || [book.title, book.author, book.genre].some((value) => value.toLowerCase().includes(term))));
}

function render() {
  const shown = visibleBooks();
  grid.replaceChildren();
  updateStats(books);
  document.querySelector('#result-count').textContent = `${shown.length} ${shown.length === 1 ? 'book' : 'books'} shown`;
  if (!shown.length) {
    const empty = document.createElement('div'); empty.className = 'empty-state';
    const mark = document.createElement('span'); mark.className = 'empty-icon'; mark.textContent = '✳';
    const heading = document.createElement('strong'); heading.textContent = authorFilter ? 'No books by that author yet.' : 'Nothing on this shelf just yet.';
    const message = document.createElement('span'); message.textContent = authorFilter ? 'Try another name or clear the author filter.' : 'Try a different search, or add a book to the collection.';
    empty.append(mark, heading, message); grid.append(empty); return;
  }
  shown.forEach((book) => grid.append(renderCard(book)));
}

async function loadBooks({ quiet = false } = {}) {
  grid.innerHTML = '<div class="loading-state"><span class="loader"></span>Opening the shelves…</div>';
  try {
    books = await api();
    filteredBooks = null;
    render();
    if (!quiet) notice.textContent = '';
  } catch (error) {
    grid.innerHTML = '<div class="empty-state"><strong>The shelves are unavailable.</strong><span>Check that the server is running, then refresh the page.</span></div>';
    document.querySelector('#result-count').textContent = 'Could not load collection';
    updateStats([]);
    flash(error.message, true);
  }
}

async function applyAuthorFilter(value) {
  authorFilter = value.trim();
  if (!authorFilter) { render(); return; }
  try {
    filteredBooks = await api(`/filter?author=${encodeURIComponent(authorFilter)}`);
    render();
  } catch (error) { flash(error.message, true); }
}

function openEditor(book = null) {
  form.reset();
  document.querySelector('#book-id').value = book?.id ?? '';
  document.querySelector('#dialog-kicker').textContent = book ? 'UPDATE THE CATALOGUE' : 'ADD TO THE SHELVES';
  document.querySelector('#dialog-title').textContent = book ? 'Edit this book' : 'A new chapter';
  document.querySelector('#save-book').textContent = book ? 'Save changes' : 'Add book';
  if (book) for (const field of ['title', 'author', 'genre', 'publishedYear', 'available']) form.elements[field].value = String(book[field]);
  editor.showModal();
  form.elements.title.focus();
}

function openDetails(book) {
  document.querySelector('#detail-title').textContent = book.title;
  document.querySelector('#detail-author').textContent = `by ${book.author}`;
  document.querySelector('#detail-genre').textContent = book.genre;
  document.querySelector('#detail-year').textContent = `Published ${book.publishedYear}`;
  document.querySelector('#detail-availability').textContent = book.available ? 'Available to borrow' : 'Currently out with a reader';
  details.showModal();
}

async function deleteBook(book) {
  if (!window.confirm(`Remove “${book.title}” by ${book.author} from the collection?`)) return;
  try {
    await api(`/${book.id}`, { method: 'DELETE' });
    flash(`“${book.title}” was removed from the collection.`);
    await refreshCurrentView();
  } catch (error) { flash(error.message, true); }
}

async function refreshCurrentView() {
  const author = authorFilter;
  await loadBooks({ quiet: true });
  if (author) {
    document.querySelector('#author-input').value = author;
    await applyAuthorFilter(author);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const id = document.querySelector('#book-id').value;
  const record = {
    title: form.elements.title.value.trim(), author: form.elements.author.value.trim(), genre: form.elements.genre.value.trim(),
    publishedYear: Number(form.elements.publishedYear.value), available: form.elements.available.value === 'true',
  };
  if (!record.title || !record.author || !record.genre) { flash('Please complete every field.', true); return; }
  const save = document.querySelector('#save-book'); save.disabled = true; save.textContent = 'Saving…';
  try {
    await api(id ? `/${id}` : '', { method: id ? 'PUT' : 'POST', body: JSON.stringify(record) });
    editor.close(); flash(id ? 'Book details updated.' : 'Book added to the collection.');
    document.querySelector('#search-input').value = '';
    document.querySelector('#author-input').value = '';
    authorFilter = '';
    filteredBooks = null;
    await loadBooks({ quiet: true });
  } catch (error) { flash(error.message, true); }
  finally { save.disabled = false; save.textContent = id ? 'Save changes' : 'Add book'; }
});

document.querySelector('#add-book-button').addEventListener('click', () => openEditor());
document.querySelector('#close-dialog').addEventListener('click', () => editor.close());
document.querySelector('#cancel-dialog').addEventListener('click', () => editor.close());
document.querySelectorAll('[data-close-detail]').forEach((button) => button.addEventListener('click', () => details.close()));
document.querySelector('#search-input').addEventListener('input', render);
let authorTimer;
document.querySelector('#author-input').addEventListener('input', (event) => {
  clearTimeout(authorTimer);
  authorTimer = setTimeout(() => applyAuthorFilter(event.target.value), 240);
});
document.querySelector('#clear-filters').addEventListener('click', () => {
  document.querySelector('#search-input').value = '';
  document.querySelector('#author-input').value = '';
  authorFilter = '';
  filteredBooks = null;
  loadBooks({ quiet: true });
});
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector('#search-input').focus(); }
});
loadBooks();
