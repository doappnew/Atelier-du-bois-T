import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiAuth, type Notif } from "../lib/api";
import { useAuth } from "../lib/auth";

// Cloche de notifications : les clients voient leurs devis, l'administrateur voit les demandes.
export default function Bell() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Notif[]>([]);

  const load = useCallback(() => {
    if (!token) return;
    apiAuth<{ unread: number; items: Notif[] }>("/api/notifications", token)
      .then((r) => {
        setUnread(r.unread);
        setItems(r.items);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    load();
    if (!token) return;
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load, token]);

  async function openNotif(n: Notif) {
    if (!token) return;
    if (!n.readAt) await apiAuth(`/api/notifications/${n.id}/read`, token, { method: "POST" }).catch(() => {});
    setOpen(false);
    load();
    if (n.link) navigate(n.link);
  }

  async function readAll() {
    if (!token) return;
    await apiAuth("/api/notifications/read-all", token, { method: "POST" }).catch(() => {});
    load();
  }

  return (
    <div className="relative">
      <button
        aria-label="Notifications"
        onClick={() => {
          setOpen((o) => !o);
          load();
        }}
        className="relative rounded-full bg-white/15 px-2.5 py-1 text-base leading-none"
      >
        🔔
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 max-h-96 w-72 overflow-auto rounded-xl border border-pierre-300 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-pierre-300 px-3 py-2 text-sm">
            <span className="font-medium">Notifications</span>
            {token && unread > 0 && (
              <button onClick={readAll} className="text-vert-500 underline">
                Tout marquer comme lu
              </button>
            )}
          </div>
          {!token && (
            <p className="p-4 text-sm text-vert-500">Connectez-vous avec Pi (onglet Profil) pour recevoir vos notifications.</p>
          )}
          {token && items.length === 0 && <p className="p-4 text-sm text-vert-500">Aucune notification.</p>}
          {items.map((n) => (
            <button
              key={n.id}
              onClick={() => openNotif(n)}
              className={`block w-full border-b border-pierre-100 px-3 py-2 text-left text-sm ${n.readAt ? "" : "bg-pierre-100"}`}
            >
              <p className="font-medium">{n.title}</p>
              <p className="text-vert-500">{n.body}</p>
              <p className="mt-0.5 text-xs text-vert-500">{new Date(n.createdAt).toLocaleString("fr-FR")}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
