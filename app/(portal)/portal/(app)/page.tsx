import { moneyCopy } from "@/config/money-copy";
import { fmtEur, portalCopy } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { contractsFor } from "@/server/contracts";
import { invoicesFor } from "@/server/finance";
import { personaPanel } from "@/server/brain";
import { roomsFor } from "@/server/rooms";
import { listThreads } from "@/server/portal";
import { approvalCards } from "@/server/portal-chat";
import { ApprovalsCard } from "@/ui/portal/Cards";
import { appsForOrg, canOpen } from "@/server/custom-apps";
import { AppsStrip } from "@/ui/portal/AppsCards";
import { PortalChat } from "@/ui/portal/PortalChat";
import { TwoDoors } from "@/ui/exchange/TwoDoors";

// Home = the chat workspace (Javad 2026-10-25, Claude-style since 2026-12-15): greeting, suggestions and what waits
// for the customer while it is empty; then one conversation for questions, files, contract and payments.
export default async function PortalHome({ searchParams }: { searchParams: Promise<{ say?: string; ask?: string }> }) {
  // "Tell us" on the company brain opens the conversation with the area already named; ?ask=files from the email
  const sp = await searchParams;
  const say = String(sp.say ?? "").slice(0, 200);
  const { user, org, lang } = await requireCustomer();
  const db = getDb();
  const t = portalCopy(lang);
  const [waiting, threads, contracts, invoices, panel, apps] = await Promise.all([approvalCards(db, org.id), listThreads(db, org.id, user.id), contractsFor(db, { orgId: org.id }), invoicesFor(db, org.id), personaPanel(db, org.id, lang), appsForOrg(db, org.id)]);
  const rooms = (await roomsFor(db, { side: "customer", orgId: org.id, name: user.name })).filter((r) => r.status === "open");
  const m = moneyCopy(lang);
  // contract to sign and money to pay come first: nothing starts without them (step 8)
  const todo = [
    ...contracts.filter((c) => c.status === "sent").map((c) => ({ href: `/portal/contract/${c.id}`, text: m.signContract.replace("{title}", c.title) })),
    ...invoices.filter((i) => i.status === "requested").map((i) => ({ href: "/portal/billing", text: m.payRequest.replace("{amount}", fmtEur(i.totalEur, lang)).replace("{due}", i.dueAt.toLocaleDateString(lang)) })),
  ];
  // My apps (2026-12-17): the apps built for this company are one tap away from the chat
  const live = apps.some((a) => canOpen(a.status));
  const pending = todo.length + waiting.length ? (
    <div className="stack" style={{ gap: 10 }}>
      {todo.length > 0 && <ul className="ws-todo">{todo.map((x) => <li key={x.href + x.text}><a href={x.href}>📌 {x.text}</a></li>)}</ul>}
      {waiting.length > 0 && <ApprovalsCard data={waiting} t={t} lang={lang} />}
    </div>
  ) : null;
  return (
    <main className="ws-page">
      <PortalChat key={lang} kind="portal" t={t} lang={lang} doors={<TwoDoors lang={lang} mode="portal" matchesHref="/portal/matches" compact />} name={user.name.split(" ")[0]} threads={threads.map((x) => ({ id: x.id, title: x.title }))} prefill={say} waiting={pending} apps={live ? <AppsStrip apps={apps} lang={lang} /> : null} autoAsk={sp.ask} panel={{ ...panel, href: "/portal/company" }} rooms={rooms.map((r) => ({ id: r.id, title: r.title, kind: r.kind, unread: r.unread }))} roomsHref="/portal/rooms" />
    </main>
  );
}
