"use client";

import { Image as ImageIcon, Loader2, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { compressImageFile } from "@/lib/image-compress";

interface ImageUploadInputProps {
  name: string;
  label: string;
}

export function ImageUploadInput({ name, label }: ImageUploadInputProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      return;
    }

    setCompressing(true);
    try {
      const { file: compressed } = await compressImageFile(file, 1400, 0.8);
      if (inputRef.current && typeof DataTransfer !== "undefined") {
        const dt = new DataTransfer();
        dt.items.add(compressed);
        inputRef.current.files = dt.files;
      }
      const nextUrl = URL.createObjectURL(compressed);
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch {
      const fallbackUrl = URL.createObjectURL(file);
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return fallbackUrl;
      });
    } finally {
      setCompressing(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1 block">
        {label}
      </label>
      <div
        className={`relative aspect-[3/4] rounded-2xl border-2 border-dashed border-border transition-all overflow-hidden bg-muted/30 hover:bg-muted/50 ${
          preview ? "border-indigo-500/60" : ""
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          name={name}
          accept="image/*"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          onChange={handleChange}
        />

        {compressing ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground pointer-events-none">
            <Loader2 size={28} className="animate-spin text-indigo-400 mb-2" />
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Otimizando...
            </span>
          </div>
        ) : preview ? (
          <>
            <img
              src={preview}
              alt={label}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              aria-label={`Remover foto ${label}`}
              onClick={handleClear}
              className="absolute top-2 right-2 z-20 bg-black/60 text-white p-1.5 rounded-full hover:bg-black/80 transition-colors"
            >
              <X size={16} />
            </button>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground pointer-events-none">
            <ImageIcon size={32} className="mb-2 text-indigo-400/60" />
            <span className="text-xs font-bold uppercase tracking-wider opacity-70">
              Selecionar
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
