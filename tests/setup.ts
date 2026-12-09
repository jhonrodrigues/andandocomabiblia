import "dotenv/config";
// Os testes nunca falam com a API bíblica real: cada teste injeta um provedor controlado.
process.env.BIBLE_API_PROVIDER = "bolls-compatible";
process.env.BIBLE_API_BASE_URL = "http://127.0.0.1:1";
