import type { Book } from './task1-types';

const API_URL = 'https://6b018a171c637a569e5324e0.mockapi.io/api/books';

interface BookDTO {
  id: string;
  title: string;
  author: string;
  year: number;
  rating: number;
}

function mapFromServer(dto: BookDTO): Book {
  return {
    id: dto.id,
    title: dto.title,
    authors: [dto.author],
    year: dto.year,
    rating: dto.rating,
  };
}

function mapToServer(book: Book): BookDTO {
  return {
    id: book.id,
    title: book.title,
    author: book.authors[0] ?? '',
    year: book.year ?? 0,
    rating: book.rating ?? 0,
  };
}

export function parseBookList(raw: unknown): Book[] {
  if (!Array.isArray(raw)) {
    throw new Error('books');
  }

  return raw.map((item, index) => {
    const path = `books[${index}]`;

    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error(path);
    }

    if (typeof item.id !== 'string') {
      throw new Error(`${path}.id`);
    }

    if (typeof item.title !== 'string') {
      throw new Error(`${path}.title`);
    }

    if (typeof item.author !== 'string') {
      throw new Error(`${path}.author`);
    }

    if (typeof item.year !== 'number') {
      throw new Error(`${path}.year`);
    }

    if (typeof item.rating !== 'number') {
      throw new Error(`${path}.rating`);
    }

    return mapFromServer(item as BookDTO);
  });
}

export async function fetchBooks(): Promise<Book[]> {
  const response = await fetch(API_URL);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const raw: unknown = await response.json();
  return parseBookList(raw);
}

export async function saveBook(book: Book): Promise<Book> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mapToServer(book)),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const dto: BookDTO = await response.json();
  return mapFromServer(dto);
}

export async function deleteBook(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}