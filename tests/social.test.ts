import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { WriterOut } from "@/agents/media-writer";
import { MEDIA } from "@/config/media";
import { channelOf, SOCIAL_CHANNELS } from "@/config/social";
import { events, mediaPosts, socialAccounts } from "@/db/schema";
import { mockAdminChat } from "@/providers/admin-chat";
import { mockPublisher, type SocialPublisher, socialFromEnv } from "@/providers/social";
import { sendWaitingAsks } from "@/server/admin-chat";
import { confirmMediaPosted, decideMedia, postImage, publishDue, weeklyDrafts } from "@/server/media";
import { opsWatch } from "@/server/ops-watch";
import { adaptFor, checkState, connectUrl, credentialOf, finishConnect, reconnectDue, signState, socialBoard } from "@/server/social";
import { javad, useTestDb } from "./helpers";

const db = useTestDb();
const monday = new Date("2026-11-23T06:00:00Z");
const text = (n: number) => `You lose 12 hours a week on paperwork ${n}.\nThat is €600 a month.\n\n` + `More detail here. `.repeat(10);
const week = (): WriterOut => ({
  linkedin: MEDIA.linkedin.map((p, index) => ({ index, title: `Post ${index} ${p.theme}`, text: text(index), textPersonal: `I saw this today ${index}. ${text(index)}`, textFa: "ترجمه", sourceUrl: null, sourceTitle: null })),
  youtube: [],
  newsletter: [],
});

async function approvedPost() {
  await weeklyDrafts(db, monday, { write: async () => week() });
  const post = (await db.select().from(mediaPosts)).find((p) => p.channel === "linkedin" && p.position === 0)!;
  await decideMedia(db, javad, post.id, true, undefined, monday);
  const [p] = await db.select().from(mediaPosts).where(eq(mediaPosts.id, post.id));
  return { post: p, at: new Date(p.scheduledFor!.getTime() + 60e3) };
}

/** Javad signs in to a network (the mock network returns a token per account it covers). */
async function connect(social: SocialPublisher, target: string) {
  const c = channelOf(target)!;
  const url = new URL(connectUrl(social, target, javad.id));
  return finishConnect(db, javad, social, c.network, "code-1", url.searchParams.get("state")!);
}
const row = async (id: string) => (await db.select().from(mediaPosts).where(eq(mediaPosts.id, id)))[0];

describe("social channels: approved posts go out by themselves", () => {
  it("posts on every connected account in its own version, hands the rest over, and says what went out", async () => {
    const social = mockPublisher("posted");
    expect(await connect(social, "linkedin-personal")).toEqual([{ target: "linkedin-personal", name: "Test linkedin-personal" }]);
    // one Meta sign-in connects the Facebook page and Instagram
    expect((await connect(social, "facebook-page")).map((g) => g.target)).toEqual(["facebook-page", "instagram"]);
    expect((await db.select().from(events)).filter((e) => e.type === "social.connected")).toHaveLength(3);
    // tokens are stored encrypted
    const stored = await db.select().from(socialAccounts);
    expect(stored.every((a) => !a.tokenEnc.includes("tok-"))).toBe(true);
    expect((await credentialOf(db, "instagram"))?.token).toBe("tok-instagram-code-1");

    const { post, at } = await approvedPost();
    const r = await publishDue(db, social, at);
    expect(r).toMatchObject({ handed: 1, channels: 3 });
    expect(r.live[0].on.sort()).toEqual(["facebook-page", "instagram", "linkedin-personal"]);
    const by = Object.fromEntries(social.posted.map((x) => [x.target, x.post]));
    expect(by["linkedin-personal"].text).toMatch(/^I saw this today 0/); // founder voice
    expect(by["linkedin-personal"].text).toContain(`checkup?from=media-${post.id.slice(0, 8)}`);
    expect(by["facebook-page"].text).toMatch(/^You lose 12 hours/); // company voice, link as a preview field
    expect(by["facebook-page"].link).toContain("from=media-");
    expect(by.instagram.text).not.toMatch(/https?:\/\//); // no dead links on Instagram
    expect(by.instagram.text).toContain("Link in bio");
    expect(by.instagram.text).toContain("#smallbusiness");
    expect(by.instagram.imageUrl).toBe(`http://localhost:3000/api/media/${post.id}/image`);

    // the company page is not connected: it alone goes to the phone, with what already went out
    const p = await row(post.id);
    expect(p.status).toBe("handed");
    expect(p.targets["linkedin-page"].state).toBe("handed");
    const chat = mockAdminChat();
    await sendWaitingAsks(db, chat, 20);
    const card = chat.decisions.find((d) => d.title.includes("وقت پست لینکدین"))!;
    expect(card.title).toContain("صفحه شرکت");
    expect(card.title).not.toContain("پروفایل خودت");
    expect(card.lines.join("\n")).toContain("خودکار منتشر شد");
    expect(card.lines.join("\n")).toContain(MEDIA.linkedinPageComposer);
    expect(card.approveLabel).toBe("✅ پست کردم");
    expect(card.link).toBe(`/cockpit/media#${post.id}`);

    // a second run never posts it again; Javad's "posted" counts the page as posted by hand
    await publishDue(db, social, new Date(at.getTime() + 20 * 60e3));
    expect(social.posted).toHaveLength(3);
    await confirmMediaPosted(db, javad, post.id, true);
    const done = await row(post.id);
    expect(done.status).toBe("posted");
    expect(done.targets["linkedin-page"]).toMatchObject({ state: "posted", by: "hand" });
    expect(done.targets.instagram.state).toBe("posted");
  });

  it("with every account connected the post is fully live without Javad", async () => {
    const social = mockPublisher("posted");
    for (const t of ["linkedin-personal", "linkedin-page", "facebook-page"]) await connect(social, t);
    const { post, at } = await approvedPost();
    expect(await publishDue(db, social, at)).toMatchObject({ posted: 1, handed: 0, channels: 4 });
    const p = await row(post.id);
    expect(p.status).toBe("posted");
    expect(p.publishedRef).toMatch(/^https:\/\/social\.test\//);
    expect((await db.select().from(events)).filter((e) => e.type === "media.published")).toHaveLength(1);
    const chat = mockAdminChat();
    await sendWaitingAsks(db, chat, 20);
    expect(chat.decisions.find((d) => d.title.includes("وقت پست"))).toBeUndefined();
  });

  it("a refused sign-in marks the account, hands that channel over and asks Javad to reconnect", async () => {
    const ok = mockPublisher("posted");
    for (const t of ["linkedin-personal", "linkedin-page", "facebook-page"]) await connect(ok, t);
    const social = mockPublisher("posted", { "linkedin-personal": "auth" });
    const { post, at } = await approvedPost();
    const r = await publishDue(db, social, at);
    expect(r.handed).toBe(1);
    const p = await row(post.id);
    expect(p.targets["linkedin-personal"].state).toBe("handed");
    expect(p.targets["linkedin-page"].state).toBe("posted");
    expect(p.publishedRef).toBe(`https://share.test/${post.id}`); // the one-tap link for the profile
    expect(await credentialOf(db, "linkedin-personal")).toBeNull();
    expect((await db.select().from(events)).filter((e) => e.type === "social.needs_reconnect")).toHaveLength(1);
    expect((await reconnectDue(db)).map((a) => a.target)).toEqual(["linkedin-personal"]);
    const w = await opsWatch(db);
    expect(w.items.some((i) => i.key.startsWith("social_reconnect:linkedin-personal"))).toBe(true);
    expect((await socialBoard(db, { LINKEDIN_CLIENT_ID: "x", LINKEDIN_CLIENT_SECRET: "y", META_APP_ID: "a", META_APP_SECRET: "b" })).find((a) => a.target === "linkedin-personal")?.state).toBe("reconnect");
    // reconnecting clears it
    await connect(ok, "linkedin-personal");
    expect(await reconnectDue(db)).toEqual([]);
  });

  it("a passing network error is retried on the next runs, then handed over; posted channels are never repeated", async () => {
    const ok = mockPublisher("posted");
    for (const t of ["linkedin-personal", "linkedin-page", "facebook-page"]) await connect(ok, t);
    const social = mockPublisher("posted", { "facebook-page": "error" });
    const { post, at } = await approvedPost();
    expect((await publishDue(db, social, at)).retry).toBe(1);
    expect((await row(post.id)).status).toBe("approved");
    expect((await publishDue(db, social, new Date(at.getTime() + 10 * 60e3))).retry).toBe(1);
    const third = await publishDue(db, social, new Date(at.getTime() + 20 * 60e3));
    expect(third.handed).toBe(1);
    const p = await row(post.id);
    expect(p.targets["facebook-page"]).toMatchObject({ state: "handed", tries: 3 });
    // LinkedIn (profile, page) and Instagram went out once each
    expect(social.posted.map((x) => x.target).sort()).toEqual(["instagram", "linkedin-page", "linkedin-personal"]);
  });

  it("without app keys nothing changes: both LinkedIn accounts by hand, Facebook and Instagram left out", async () => {
    const social = socialFromEnv({});
    expect(social.network("linkedin")).toBeNull();
    const { post, at } = await approvedPost();
    await publishDue(db, social, at);
    const p = await row(post.id);
    expect(Object.keys(p.targets).sort()).toEqual(["linkedin-page", "linkedin-personal"]);
    expect(p.publishedRef).toMatch(/^https:\/\/www\.linkedin\.com\/feed\/\?shareActive=true&text=I%20saw/);
    expect(socialFromEnv({ SOCIAL_PROVIDER: "manual", META_APP_ID: "a", META_APP_SECRET: "b" }).network("meta")).toBeNull();
    expect(socialFromEnv({ META_APP_ID: "a", META_APP_SECRET: "b" }).network("meta")?.targets).toEqual(["facebook-page", "instagram"]);
  });

  it("the sign-in link works only for the same admin, the same channel and 15 minutes", async () => {
    const s = signState("facebook-page", "javad", 1_000_000);
    expect(checkState(s, "facebook-page", "javad", 1_000_000 + 60e3)).toBe(true);
    expect(checkState(s, "facebook-page", "someone", 1_000_000)).toBe(false);
    expect(checkState(s, "instagram", "javad", 1_000_000)).toBe(false);
    expect(checkState(s, "facebook-page", "javad", 1_000_000 + 16 * 60e3)).toBe(false);
    expect(checkState(`${s.slice(0, -2)}xx`, "facebook-page", "javad", 1_000_000)).toBe(false);
    const social = mockPublisher("posted");
    await expect(finishConnect(db, javad, social, "meta", "c", signState("facebook-page", "other"))).rejects.toThrow(/expired or not yours/);
    expect(() => connectUrl(social, "tiktok", "javad")).toThrow(/not built yet/);
  });

  it("each channel's version fits its limit and keeps the link", () => {
    const long = `Hook line.\n\n${"word ".repeat(1200)}`;
    for (const c of SOCIAL_CHANNELS.filter((c) => c.state === "ready")) {
      const v = adaptFor(c, { id: "x", body: long, bodyPersonal: null, link: "https://app.test/en-gb?from=media-1", imageUrl: null });
      expect(v.text.length).toBeLessThanOrEqual(c.maxChars);
      if (c.link === "inline") expect(v.text.endsWith("https://app.test/en-gb?from=media-1")).toBe(true);
    }
  });

  it("draws a picture only for approved or published posts", async () => {
    await weeklyDrafts(db, monday, { write: async () => week() });
    const draft = (await db.select().from(mediaPosts)).find((p) => p.channel === "linkedin")!;
    expect(await postImage(db, draft.id)).toBeNull();
    await decideMedia(db, javad, draft.id, true, undefined, monday);
    const img = await postImage(db, draft.id);
    expect(img?.hook).toBe("You lose 12 hours a week on paperwork " + draft.position + ".\nThat is €600 a month.");
    expect(await postImage(db, "not-an-id")).toBeNull();
  });
});
