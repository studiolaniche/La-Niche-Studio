// La Baie Vitrée — optimisation locale avant upload. Ne transmet pas l'original.
export const IMAGE_PRESETS = Object.freeze({
  miniature: { maxEdge: 1280, targetBytes: 240_000, maxBytes: 350_000 },
  hero: { maxEdge: 1920, targetBytes: 450_000, maxBytes: 650_000 },
  affiche: { maxEdge: 1280, targetBytes: 240_000, maxBytes: 350_000 },
  edito: { maxEdge: 1600, targetBytes: 300_000, maxBytes: 450_000 },
});
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const QUALITY = [0.86, 0.80, 0.74, 0.67, 0.60];
function canvasBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob || blob.type !== "image/webp") {
        reject(new Error("Le navigateur ne permet pas la conversion WebP. Utilisez un navigateur récent."));
      } else {
        resolve(blob);
      }
    }, "image/webp", quality);
  });
}
async function decode(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { image: bitmap, width: bitmap.width, height: bitmap.height,
        release: () => bitmap.close() };
    } catch {
      // Certains navigateurs décodent un format via HTMLImageElement mais pas ImageBitmap.
    }
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Image illisible."));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight,
      release: () => { image.src = ""; URL.revokeObjectURL(url); } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
function webpName(name) {
  return (String(name||"image").replace(/\.[^.]+$/, "") || "image") + ".webp";
}

export async function optimizeImage(file, kind = "miniature") {
  if (!file) return file;
  const preset = IMAGE_PRESETS[kind];
  if (!preset) throw new Error("Type d'image inconnu.");
  if (!TYPES.has(file.type)) throw new Error("Importez une image JPEG, PNG ou WebP.");
  if (!file.size || file.size > MAX_INPUT_BYTES) throw new Error("Image vide ou trop volumineuse (20 Mo maximum avant optimisation).");
  const source = await decode(file);
  let canvas;
  try {
    const { width, height } = source;
    if (!width || !height || width * height > MAX_PIXELS) {
      throw new Error("Image trop grande (40 mégapixels maximum). Réduisez sa résolution avant l'import.");
    }
    // Ne jamais réencoder une image WebP déjà conforme.
    if (file.type === "image/webp" && file.size <= preset.targetBytes &&
        Math.max(width,height) <= preset.maxEdge) {
      return file.name?.toLowerCase().endsWith(".webp") ? file :
        new File([file], webpName(file.name), { type: "image/webp" });
    }
    let factor = Math.min(1, preset.maxEdge / Math.max(width, height));
    canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Impossible de préparer l'image.");
    // Réduction progressive si la texture/grain empêche d'atteindre la taille cible.
    for (let round=0; round<6; round++) {
      const w = Math.max(1, Math.round(width * factor));
      const h = Math.max(1, Math.round(height * factor));
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source.image, 0, 0, w, h);
      let fallback = null;
      for (const q of QUALITY) {
        const blob = await canvasBlob(canvas, q);
        if (!fallback && blob.size <= preset.maxBytes) fallback = blob;
        if (blob.size <= preset.targetBytes) {
          return new File([blob], webpName(file.name), { type: "image/webp" });
        }
      }
      // Si la qualité minimale tient dans la limite, éviter de réduire davantage.
      if (fallback) {
        return new File([fallback], webpName(file.name), { type: "image/webp" });
      }
      if (Math.max(w,h) <= 480) break;
      factor *= 0.83;
    }
    throw new Error("L'image ne peut pas être compressée sous la limite autorisée. Essayez une version moins détaillée.");
  } finally {
    if (canvas) { canvas.width=1; canvas.height=1; }
    source.release();
  }
}
