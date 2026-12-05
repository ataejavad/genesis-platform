import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getDb } from "@/db";
import { postImage } from "@/server/media";

/*
 * The picture of a social post, drawn from its opening lines (Javad 2026-12-01: every network by itself; Instagram takes
 * no post without a picture, and pictures get more reach on LinkedIn and Facebook). Brand: ink + orange (brand book).
 * 1080×1350 (4:5) fits Instagram, LinkedIn and Facebook feeds. JPEG, because Instagram accepts only JPEG.
 * Public like the post itself, but only for approved or published posts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INK = "#111318";
const ORANGE = "#FF5A1F";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const p = await postImage(getDb(), id);
  if (!p) return new Response("Not found", { status: 404 });
  const size = p.hook.length > 160 ? 62 : p.hook.length > 100 ? 72 : 84;
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: INK, color: "#fff", padding: "90px 84px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="84" height="84" viewBox="0 0 100 100">
            <path d="M10 10H90V30H70V50H50V70H30V90H10Z" fill="#fff" />
            <path d="M90 40V90H40V80H60V60H80V40Z" fill={ORANGE} />
          </svg>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: 1 }}>LEGEND PARTNER</div>
        </div>
        <div style={{ width: 120, height: 12, background: ORANGE, marginTop: 90 }} />
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, marginTop: 50, fontSize: size, fontWeight: 800, lineHeight: 1.15 }}>
          {p.hook.split("\n").map((l, i) => (
            <div key={i} style={{ display: "flex", marginBottom: 28, color: i === 0 ? "#fff" : "#d7d9de" }}>{l}</div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 34 }}>
          <div style={{ display: "flex", color: "#b9bcc3" }}>{p.kicker}</div>
          <div style={{ display: "flex", background: ORANGE, color: INK, padding: "18px 30px", fontWeight: 800 }}>{p.cta}</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350 },
  );
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 88 }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" } });
}
