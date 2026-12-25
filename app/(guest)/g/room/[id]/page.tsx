import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { guestCopy, guestLang } from "@/config/guest-copy";
import { getDb } from "@/db";
import { currentGuest } from "@/lib/guest-session";
import { guestBanner, guestViewer } from "@/server/guests";
import { markRead, roomForReader } from "@/server/rooms";
import { GuestBanner } from "@/ui/guest/GuestBanner";
import { GuestBar } from "@/ui/guest/GuestBar";
import { GuestSignIn } from "@/ui/guest/GuestSignIn";
import { GuestSignOut } from "@/ui/guest/SignOut";
import { RoomView } from "@/ui/rooms/RoomView";

export const dynamic = "force-dynamic";

/**
 * A guest's room (guest entry): the same room every supplier sees, without an account. A browser without a guest
 * session gets the email-code door; an outside person whose account is now active goes to the partner portal.
 */
export default async function GuestRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = getDb();
  const g = await currentGuest();
  if (!g) {
    const lang = guestLang((await headers()).get("accept-language")?.slice(0, 2));
    return (
      <html lang={lang} dir={lang === "fa" ? "rtl" : "ltr"}>
        <body>
          <GuestBar />
          <main className="guest-main"><GuestSignIn roomId={id} lang={lang} /></main>
        </body>
      </html>
    );
  }
  const lang = guestLang(g.partner.locale);
  const c = guestCopy(lang);
  const viewer = guestViewer(g);
  const view = await roomForReader(db, id, viewer, lang).catch(() => null);
  if (!view) {
    if (g.partner.status === "active") redirect(`/partner/rooms/${id}`);
    notFound();
  }
  await markRead(db, id, viewer);
  const b = await guestBanner(db, g.partner.id, id);
  return (
    <html lang={lang} dir={lang === "fa" ? "rtl" : "ltr"}>
      <body>
        <GuestBar><span className="small">{g.name}</span><GuestSignOut label={c.signOut} /></GuestBar>
        <main className="guest-room stack">
          <RoomView key={lang} initial={view} side="guest" lang={lang} base="/g/room" banner={<GuestBanner lang={lang} status={b.status} chosen={b.chosen} country={g.partner.country} seller={b.seller} />} ndaLocked={b.status === "guest" ? c.ndaNeedsAccount : undefined} />
        </main>
      </body>
    </html>
  );
}
