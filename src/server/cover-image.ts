export const MAX_COVER_BYTES = 20 * 1024 * 1024;

const AVIF_BRANDS = new Set(["avif", "avis"]);

export function detectCoverImageType(bytes: Buffer) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { extension: ".png", contentType: "image/png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: ".jpg", contentType: "image/jpeg" };
  }
  if (bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))) {
    return { extension: ".gif", contentType: "image/gif" };
  }
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return { extension: ".webp", contentType: "image/webp" };
  }
  if (bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp") {
    const compatibleBrands = [bytes.toString("ascii", 8, 12)];
    for (let offset = 16; offset + 4 <= Math.min(bytes.length, 64); offset += 4) {
      compatibleBrands.push(bytes.toString("ascii", offset, offset + 4));
    }
    if (compatibleBrands.some((brand) => AVIF_BRANDS.has(brand))) {
      return { extension: ".avif", contentType: "image/avif" };
    }
  }
  return null;
}
