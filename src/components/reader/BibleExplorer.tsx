"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { readerHref } from "@/modules/reading/links";

export function BibleExplorer({ books, editions, initialEdition }: { books: { id: number; name: string; chapters: number }[]; editions: { code: string; name: string }[]; initialEdition: string | null }) {
  const router = useRouter();
  const [bookId, setBookId] = useState(1);
  const [chapter, setChapter] = useState(1);
  const [edition, setEdition] = useState(initialEdition ?? "");
  const book = books.find((item) => item.id === bookId)!;
  function open(event: FormEvent) {
    event.preventDefault();
    router.push(readerHref({ bookId, chapter, edition, mode: "livre" }));
  }
  return (
    <form className="panel form explorer-form" onSubmit={open}>
      <label className="field">Edição<select value={edition} onChange={(e) => setEdition(e.target.value)} required>
        {editions.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
      </select></label>
      <label className="field">Livro<select value={bookId} onChange={(e) => { setBookId(Number(e.target.value)); setChapter(1); }}>
        {books.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label className="field">Capítulo<select aria-label="Capítulo" value={chapter} onChange={(e) => setChapter(Number(e.target.value))}>
        {Array.from({ length: book.chapters }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
      </select></label>
      <button className="btn primary" type="submit" disabled={!edition}><Icon name="book" />Abrir capítulo</button>
    </form>
  );
}
