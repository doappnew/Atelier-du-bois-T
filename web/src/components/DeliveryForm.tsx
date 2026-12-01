import { useState } from "react";
import type { Delivery } from "../lib/api";

const KEY = "atelier-du-bois-livraison";

export const emptyDelivery = (): Delivery => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Delivery | null;
    if (saved) return { ...saved, lat: undefined, lng: undefined };
  } catch {
    /* ignoré */
  }
  return { mode: "DELIVERY", fullName: "", phone: "", city: "", address: "", note: "" };
};

export function saveDelivery(d: Delivery) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...d, lat: undefined, lng: undefined }));
  } catch {
    /* ignoré */
  }
}

// Message d'erreur en français, ou "" si l'adresse est complète.
export function deliveryError(d: Delivery): string {
  if (d.fullName.trim().length < 2) return "Indiquez le nom de la personne qui réceptionne.";
  if (d.phone.trim().length < 6) return "Indiquez un numéro de téléphone.";
  if (d.mode === "DELIVERY") {
    if (d.city.trim().length < 2) return "Indiquez la ville.";
    if (d.address.trim().length < 5) return "Indiquez l'adresse (quartier, rue, repère).";
  }
  return "";
}

// Adresse envoyée au serveur : sans champs vides.
export const deliveryPayload = (d: Delivery) => ({
  mode: d.mode,
  fullName: d.fullName.trim(),
  phone: d.phone.trim(),
  city: d.city.trim() || undefined,
  address: d.address.trim() || undefined,
  note: d.note.trim() || undefined,
  lat: d.lat,
  lng: d.lng,
});

export default function DeliveryForm({ value, onChange }: { value: Delivery; onChange: (d: Delivery) => void }) {
  const [geoMsg, setGeoMsg] = useState("");
  const set = (k: keyof Delivery) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  const field = "mt-1 w-full rounded-lg border border-pierre-300 bg-white px-3 py-2 text-sm";

  function locate() {
    setGeoMsg("");
    if (!navigator.geolocation) return setGeoMsg("La localisation n'est pas disponible sur cet appareil.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        onChange({ ...value, lat: p.coords.latitude, lng: p.coords.longitude });
        setGeoMsg("Position enregistrée. Complétez tout de même l'adresse écrite.");
      },
      () => setGeoMsg("Position refusée ou indisponible : écrivez votre adresse."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <fieldset className="mt-4 rounded-xl border border-pierre-300 bg-white p-4 text-sm">
      <legend className="px-1 font-titre text-base">Livraison</legend>
      <div className="flex gap-2">
        {(
          [
            ["DELIVERY", "Livraison à domicile"],
            ["PICKUP", "Retrait à l'atelier"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => onChange({ ...value, mode: m })}
            className={`flex-1 rounded-lg border px-2 py-2 ${value.mode === m ? "border-vert-700 bg-vert-700 text-ivoire" : "border-pierre-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        Nom de la personne qui réceptionne
        <input value={value.fullName} onChange={set("fullName")} autoComplete="name" className={field} />
      </label>
      <label className="mt-2 block">
        Téléphone
        <input value={value.phone} onChange={set("phone")} type="tel" autoComplete="tel" className={field} />
      </label>
      {value.mode === "DELIVERY" && (
        <>
          <label className="mt-2 block">
            Ville
            <input value={value.city} onChange={set("city")} className={field} />
          </label>
          <label className="mt-2 block">
            Adresse (quartier, rue, repère)
            <textarea value={value.address} onChange={set("address")} rows={2} className={field} />
          </label>
          <label className="mt-2 block">
            Précisions pour le livreur (facultatif)
            <input value={value.note} onChange={set("note")} className={field} />
          </label>
          <button type="button" onClick={locate} className="mt-3 w-full rounded-lg border border-vert-500 px-3 py-2">
            📍 Utiliser ma position
          </button>
          {geoMsg && <p className="mt-1 text-xs text-vert-500">{geoMsg}</p>}
          {value.lat !== undefined && !geoMsg && <p className="mt-1 text-xs text-vert-500">Position enregistrée.</p>}
        </>
      )}
    </fieldset>
  );
}
