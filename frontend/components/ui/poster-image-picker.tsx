"use client";

import { useState } from "react";
import { PosterImage } from "@/components/ui/poster-image";
import { Upload, Link as LinkIcon, X, Image as ImageIcon } from "lucide-react";

interface PosterImagePickerProps {
  defaultValue?: string;
  name?: string;
}

const MAX_DIMENSION = 1200;

/** Shrink to a JPEG that fits in a form submission and loads quickly for visitors. */
async function resizeImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let dataUrl = canvas.toDataURL("image/jpeg", 0.8);
  if (dataUrl.length > 850_000) dataUrl = canvas.toDataURL("image/jpeg", 0.5);
  return dataUrl;
}

export function PosterImagePicker({
  defaultValue = "",
  name = "poster_url",
}: PosterImagePickerProps) {
  const [posterUrl, setPosterUrl] = useState(defaultValue);
  const [activeTab, setActiveTab] = useState<"url" | "file">("url");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File size is too large. Please select an image under 5MB.");
      return;
    }

    try {
      setPosterUrl(await resizeImage(file));
    } catch {
      alert("That file could not be read as an image. Please choose a PNG, JPG or WEBP.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-ivory font-display">
          Event Poster Image
        </label>
        <div className="flex bg-bg p-0.5 rounded-lg border border-border-gold/30 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("url")}
            className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
              activeTab === "url"
                ? "bg-gold text-bg font-semibold"
                : "text-muted hover:text-ivory"
            }`}
          >
            <LinkIcon size={12} />
            Image URL
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("file")}
            className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
              activeTab === "file"
                ? "bg-gold text-bg font-semibold"
                : "text-muted hover:text-ivory"
            }`}
          >
            <Upload size={12} />
            Upload File
          </button>
        </div>
      </div>

      {activeTab === "url" ? (
        <input
          type="text"
          id={name}
          name={name}
          value={posterUrl}
          onChange={(e) => setPosterUrl(e.target.value)}
          placeholder="e.g. https://images.unsplash.com/photo-..."
          className="w-full bg-bg border border-border-gold/30 rounded-xl px-4 py-3 text-ivory placeholder-muted focus:border-gold focus:ring-1 focus:ring-gold outline-none transition-all font-body text-sm"
        />
      ) : (
        <div className="relative border-2 border-dashed border-border-gold/40 rounded-xl p-4 bg-bg hover:border-gold/70 transition-colors text-center">
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
          />
          <div className="flex flex-col items-center gap-1 text-muted">
            <Upload size={24} className="text-gold mb-1" />
            <p className="text-sm font-semibold text-ivory">
              Click to choose or drag & drop an image
            </p>
            <p className="text-xs">PNG, JPG, WEBP up to 5MB</p>
          </div>
          {/* Hidden input to pass base64 image data to the form action */}
          <input type="hidden" name={name} value={posterUrl} />
        </div>
      )}

      {/* Live Preview Card */}
      {posterUrl && (
        <div className="relative rounded-xl border border-border-gold/40 overflow-hidden bg-bg-secondary p-3 flex items-center gap-4">
          <div className="relative w-24 h-24 rounded-lg overflow-hidden shrink-0 bg-gold/10 border border-border-gold/30">
            {/^(data:image\/|https?:\/\/[^\s/]+\/)/.test(posterUrl) ? (
              <PosterImage
                src={posterUrl}
                alt="Poster Preview"
                fill
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted">
                <ImageIcon size={24} />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-semibold text-gold uppercase tracking-wider block mb-1">
              Poster Preview
            </span>
            <p className="text-xs text-muted truncate font-mono">
              {posterUrl.startsWith("data:") ? "Uploaded local file image" : posterUrl}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPosterUrl("")}
            className="p-1.5 rounded-lg bg-bg border border-border-gold/50 text-muted hover:text-red-400 hover:border-red-400 transition-colors"
            title="Remove Image"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
