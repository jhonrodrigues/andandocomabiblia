// SERVIDOR DE TESTE LOCAL — NÃO é a API bíblica real.
// Imita o contrato "Bolls-compatível" para desenvolver e testar o leitor sem o token real.
// Todo versículo devolvido é marcado como texto de teste. Use com BIBLE_API_SIMULATED=true.
import { createServer } from "node:http";
import { BOOKS, getBookById } from "../src/modules/bible/canon";

const port = Number(process.env.FIXTURE_PORT ?? 4010);
const token = process.env.BIBLE_API_TOKEN?.trim();
const authHeader = (process.env.BIBLE_API_AUTH_HEADER ?? "Authorization").toLowerCase();
const authScheme = process.env.BIBLE_API_AUTH_SCHEME ?? "Bearer";

const versesIn = (bookId: number, chapter: number) => 8 + ((bookId * 7 + chapter * 3) % 14);

const server = createServer((req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
  };
  if (token) {
    const expected = authScheme ? `${authScheme} ${token}` : token;
    if (req.headers[authHeader] !== expected) return send(401, { detail: "unauthorized" });
  }
  const path = (req.url ?? "").split("?")[0];
  const books = path.match(/^\/get-books\/([^/]+)\/$/);
  if (books) {
    return send(200, BOOKS.map((b) => ({ bookid: b.id, chronorder: b.id, name: b.name, chapters: b.chapters })));
  }
  const chap = path.match(/^\/get-chapter\/([^/]+)\/(\d+)\/(\d+)\/$/);
  if (chap) {
    const edition = decodeURIComponent(chap[1]);
    const book = getBookById(Number(chap[2]));
    const chapter = Number(chap[3]);
    if (!book || chapter < 1 || chapter > book.chapters) return send(404, { detail: "not found" });
    const n = versesIn(book.id, chapter);
    return send(
      200,
      Array.from({ length: n }, (_, i) => ({
        pk: book.id * 100000 + chapter * 100 + i + 1,
        verse: i + 1,
        text:
          i === 2
            ? `[TESTE ${edition}] ${book.name} ${chapter}:${i + 1} — versículo <i>simulado</i> com marcação&nbsp;HTML.`
            : `[TESTE ${edition}] ${book.name} ${chapter}:${i + 1} — texto simulado para desenvolvimento local.`,
      })),
    );
  }
  send(404, { detail: "not found" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Fixture bíblico (TEXTO SIMULADO) em http://127.0.0.1:${port}`);
});
