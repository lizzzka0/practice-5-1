import './styles.css';
import { Book } from './task1-types';
import { applyFilters, filterByAuthor, filterByMinYear } from './task3-filters';
import { createBookFromForm } from './task4-integration';
import { filterByTitle, sortBooks } from './task5-utils';
import { BookCatalog } from './task6-classes';
import { Wishlist } from './task7-wishlist';
import { fetchBooks, saveBook, deleteBook } from './api';
import type { AsyncState, BookSource } from './loading';
import { initApp } from './loading';

let state: AsyncState<Book[]> = { status: 'loading' };
let errorMessage = '';
let saving = false;
let errorTimeout: ReturnType<typeof setTimeout>;

// ============================================================
// ИСХОДНОЕ СОСТОЯНИЕ
// ============================================================
let catalog = new BookCatalog('main');
let wishlist = new Wishlist();

// Загрузка избранного из localStorage
const savedWishlist = localStorage.getItem('wishlist');

if (savedWishlist) {
  wishlist = new Wishlist(JSON.parse(savedWishlist));
}

// ============================================================
// СОХРАНЕНИЕ ИЗБРАННОГО
// ============================================================
function saveWishlist() {
  localStorage.setItem(
    'wishlist',
    JSON.stringify(wishlist.getFavoriteIds())
  );
}

// ============================================================
// DOM-ЭЛЕМЕНТЫ
// ============================================================
const bookList = document.querySelector('#bookList') as HTMLDivElement;
const wishlistContainer = document.querySelector('#wishlistContainer') as HTMLDivElement;
const form = document.querySelector('#bookForm') as HTMLFormElement;
const filterBtn = document.querySelector('#applyFilters') as HTMLButtonElement;
const authorInput = document.querySelector('#filterAuthor') as HTMLInputElement;
const yearInput = document.querySelector('#filterYear') as HTMLInputElement;
const errorMessageEl = document.querySelector('#errorMessage') as HTMLDivElement;
const searchInput = document.querySelector('#searchInput') as HTMLInputElement;
const sortBySelect = document.querySelector('#sortBy') as HTMLSelectElement;

// ============================================================
// СОЗДАНИЕ КАРТОЧКИ
// ============================================================
function createBookCard(book: Book): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'book-card';

  const titleEl = document.createElement('h3');

  titleEl.textContent = `${book.title} — ${book.authors.join(', ')}${book.year ? `, ${book.year}` : ''}`;

  card.append(titleEl);

  if (book.rating !== undefined) {
    const ratingEl = document.createElement('p');
    ratingEl.textContent = `Рейтинг: ${book.rating}`;
    card.append(ratingEl);
  }

  // Кнопка «Удалить»
  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = 'Удалить';

  deleteBtn.addEventListener('click', async () => {
    if (state.status !== 'success') return;

    const rest = state.data.filter((b) => b.id !== book.id);

    try {
      await deleteBook(book.id);
      catalog.removeBook(book.id);
      state = { status: 'success', data: rest };
      render();
    } catch (error) {
      showTemporaryError(error);
    }
  });

  card.append(deleteBtn);

  // Кнопка «Избранное»
  const favBtn = document.createElement('button');

  favBtn.textContent = wishlist.has(book.id)
    ? '❤️ В избранном'
    : '🤍 В избранное';

  favBtn.addEventListener('click', () => {
    wishlist.toggle(book.id);
    saveWishlist();
    render();
  });

  card.append(favBtn);

  deleteBtn.disabled = saving;
  favBtn.disabled = saving;

  return card;
}

// ============================================================
// ОТРИСОВКА
// ============================================================
function renderBooks(books: Book[]) {
  bookList.innerHTML = '';

  if (books.length === 0) {
    bookList.textContent =
      'Книги не найдены. Попробуйте изменить фильтры.';
    return;
  }

  books.forEach(book => {
    bookList.append(createBookCard(book));
  });
}

function renderWishlist() {
  wishlistContainer.innerHTML = '';

  const favBooks = wishlist.getFavorites(catalog);

  if (favBooks.length === 0) {
    wishlistContainer.textContent = 'Пока ничего не добавлено';
    return;
  }

  favBooks.forEach(book => {
    wishlistContainer.append(createBookCard(book));
  });
}

// Единая функция обновления вида
function updateView() {
  const filters: ((book: Book) => boolean)[] = [];

  if (authorInput.value.trim()) {
    filters.push(filterByAuthor(authorInput.value.trim()));
  }

  if (yearInput.value) {
    filters.push(filterByMinYear(parseInt(yearInput.value, 10)));
  }

  if (searchInput.value.trim()) {
    filters.push(filterByTitle(searchInput.value.trim()));
  }

  if (state.status !== 'success') return;

  const allBooks = catalog.getBooks();
  const filtered = applyFilters(allBooks, filters);

  const sorted = sortBooks(
    filtered,
    sortBySelect.value as 'year' | 'rating'
  );

  renderBooks(sorted);
  renderWishlist();
}

function render() {
  if (errorMessageEl) {
    errorMessageEl.textContent = errorMessage;
    errorMessageEl.style.display = errorMessage ? 'block' : 'none';
  }

  bookList.innerHTML = '';
  wishlistContainer.innerHTML = '';

  switch (state.status) {
    case 'idle':
      break;

    case 'loading':
      bookList.textContent = 'Загрузка данных...';
      break;

    case 'success':
      updateView();
      break;

    case 'error': {
      const message = document.createElement('div');
      message.className = 'load-error';
      message.textContent = state.message;

      const retryBtn = document.createElement('button');
      retryBtn.textContent = 'Повторить попытку';

      // Практика 5.1: повторная загрузка выбранного источника
      retryBtn.addEventListener("click", reload);

      message.append(document.createElement('br'), retryBtn);
      bookList.append(message);

      break;
    }
  }
}

// ============================================================
// ПРАКТИКА 5.1. ПУБЛИКАЦИЯ СОСТОЯНИЯ
// ============================================================
function publish(next: AsyncState<Book[]>) {
  state = next;
  if (next.status === "success") catalog = new BookCatalog("main", next.data);
  render();
}

// ============================================================
// ВРЕМЕННОЕ СООБЩЕНИЕ ОБ ОШИБКЕ
// ============================================================
function showTemporaryError(error: unknown): void {
  errorMessage = error instanceof Error
    ? error.message
    : 'Неизвестная ошибка';

  clearTimeout(errorTimeout);
  render();

  errorTimeout = setTimeout(() => {
    errorMessage = '';
    render();
  }, 3000);
}

// ============================================================
// ПРАКТИКА 5.1. ИСТОЧНИКИ ДАННЫХ
// ============================================================

// Источник данных из памяти
const memorySource: BookSource = {
  async load() {
    return [{ id: "local-1", title: "Солярис", authors: ["Станислав Лем"] }];
  },
};

// Источник данных через HTTP
const httpSource: BookSource = { load: fetchBooks };

// ============================================================
// ПРАКТИКА 5.1. ВЫБОР ИСТОЧНИКА И ЗАПУСК
// ============================================================
const source: BookSource = httpSource;
const reload = () => initApp(source, publish);
void reload();

// ============================================================
// ОБРАБОТЧИК ФОРМЫ
// ============================================================
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMessage = '';

  let newBook: Book;

  try {
    const formData = new FormData(form);
    newBook = createBookFromForm(formData);
  } catch (error) {
    showTemporaryError(error);
    return;
  }

  if (state.status !== 'success') return;

  try {
    const savedBook = await saveBook(newBook);

    catalog.addBook(savedBook);

    state = {
      status: 'success',
      data: [...state.data, savedBook]
    };

    form.reset();
    render();
  } catch (error) {
    showTemporaryError(error);
  }
});

// ============================================================
// ФИЛЬТРЫ И СОРТИРОВКА
// ============================================================
filterBtn.addEventListener('click', updateView);
searchInput.addEventListener('input', updateView);
sortBySelect.addEventListener('change', updateView);
