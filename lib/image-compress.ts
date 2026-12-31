export interface CompressedImageResult {
  file: File;
  base64: string;
  mimeType: string;
}

function loadBitmap(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file).then((bitmap) => ({
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    }));
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function compressImageFile(
  file: File,
  maxDimension: number = 1200,
  quality: number = 0.82
): Promise<CompressedImageResult> {
  const source = await loadBitmap(file);
  try {
    const largestSide = Math.max(source.width, source.height);
    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Não foi possível processar a imagem.");
    }

    source.draw(ctx, width, height);

    const mimeType = "image/jpeg";
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error("Falha ao comprimir a imagem."));
        },
        mimeType,
        quality
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: mimeType,
      lastModified: Date.now(),
    });

    const dataUrl = canvas.toDataURL(mimeType, quality);
    const base64 = dataUrl.split(",")[1] || "";

    return {
      file: compressedFile,
      base64,
      mimeType,
    };
  } finally {
    source.cleanup();
  }
}
