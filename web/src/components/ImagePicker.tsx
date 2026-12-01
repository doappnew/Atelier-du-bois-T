import { useRef, useState } from "react";
import { uploadImage } from "../lib/api";
import { useAuth } from "../lib/auth";

// Choisit une photo dans la galerie du téléphone, la réduit (1200 px) et l'envoie.
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Photo illisible"))), "image/jpeg", 0.82),
  );
}

export default function ImagePicker({ onUploaded }: { onUploaded: (url: string) => void }) {
  const { token } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onFiles(files: FileList | null) {
    if (!files || !token) return;
    setBusy(true);
    setError("");
    try {
      for (const f of Array.from(files)) onUploaded(await uploadImage(token, await shrink(f)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="rounded-lg border border-vert-500 px-4 py-2 text-sm disabled:opacity-50"
      >
        {busy ? "Envoi…" : "+ Ajouter des photos (galerie)"}
      </button>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
