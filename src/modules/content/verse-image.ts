import "server-only";
import sharp from "sharp";
import { badRequest } from "@/lib/http";

export const MAX_VERSE_IMAGE_BYTES = 2 * 1024 * 1024;

/** Aceita somente imagens raster pequenas e reprocessa os pixels, descartando metadados. */
export async function normalizeVerseImage(value: string): Promise<string> {
  const invalid = () => badRequest("Envie uma imagem JPEG, PNG ou WebP válida de até 2 MiB.", "invalid_image");
  if (value.length > Math.ceil(MAX_VERSE_IMAGE_BYTES / 3) * 4 + 32) throw invalid();
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw invalid();
  const input = Buffer.from(match[2], "base64");
  if (!input.length || input.length > MAX_VERSE_IMAGE_BYTES || input.toString("base64") !== match[2]) throw invalid();
  const signatureMatches = match[1] === "jpeg" ? input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : match[1] === "png" ? input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : input.subarray(0, 4).toString("ascii") === "RIFF" && input.subarray(8, 12).toString("ascii") === "WEBP";
  if (!signatureMatches) throw invalid();
  try {
    const image = sharp(input, { limitInputPixels: 20_000_000, failOn: "warning", autoOrient: true });
    const metadata = await image.metadata();
    if (metadata.format !== match[1] || (metadata.pages ?? 1) > 1) throw invalid();
    const output = await image.resize({ width: 1600, height: 2000, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    return `data:image/webp;base64,${output.toString("base64")}`;
  } catch {
    throw invalid();
  }
}
