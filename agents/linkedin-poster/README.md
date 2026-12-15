# LinkedIn posting agent

Javad 2026-12-15: "you do it from 0 to 100". Approved LinkedIn posts go out without Javad touching anything:
Claude, in Javad's own signed-in Chrome (Claude in Chrome extension), posts each due piece on the
**Legend Partner company page** and on **Javad's profile**, then reports both post links back.
Free and terms-safe: a person's own browser, normal posting pace (no bulk, no scraping, no bots).

```
 approved post ─► media.publish (every 10 min, SOCIAL_PROVIDER=agent) ─► status "handed", publisher "agent"
                                                                          │
   Claude routine (working days 09:00 Rome) ─► GET /api/v1/media/due ◄────┘
        │  for each post (max 2 a day):
        ├─ company page composer ─► paste pageText ─► add image ─► Post ─► copy the post link
        ├─ profile composer      ─► paste profileText ─► add image ─► Post ─► copy the post link
        └─ POST /api/v1/media/:id/posted { pageUrl, profileUrl } ─► status "posted" (+ site media page)
```

## Switches (nothing goes out while any is off)

1. Cockpit › Media › **LinkedIn posting** (switch `media:linkedin`). **Paused since 2026-12-15** (Javad: post nothing
   until the content is consistent; he says when). While paused `/due` returns `{ paused: true, posts: [] }`.
2. `SOCIAL_PROVIDER=agent` in Vercel (otherwise the phone hand-over is used).
3. The Claude routine itself (a scheduled task, created only when Javad says go).
4. The cockpit emergency stop holds `media.publish`.

## API (key with scope `media:post`, made in Cockpit › Systems)

- `GET /api/v1/media/due` → `{ paused, pageComposer, profileComposer, posts: [{ id, title, pageText, profileText, imageUrl }] }`
- `POST /api/v1/media/{id}/posted` with `{ "pageUrl": "https://www.linkedin.com/feed/update/urn:li:activity:…", "profileUrl": "…" }`.
  Only LinkedIn post URLs are accepted: a post counts as live only with its link (lesson 2026-12-15: 9 posts were
  tapped "posted" but none was live).

## Routine prompt (paste into the scheduled task when Javad says go)

> Post today's approved LinkedIn pieces for Legend Partner. 1) GET https://app.legendpartner.com/api/v1/media/due with
> the media:post key. If paused or empty, stop and say so. 2) For at most 2 posts: in Chrome (new tab), open
> pageComposer, check the composer says "Legend Partner", paste pageText exactly (ClipboardEvent paste keeps line
> breaks), add the image if imageUrl is set, press Post, open the new post and copy its link. Then open profileComposer,
> check it says "Javad Ataei", paste profileText, add the image, Post, copy its link. 3) POST both links to
> /api/v1/media/{id}/posted. 4) Close your tabs. Never post anything that is not in /due, never edit the text, never
> accept boost/Premium offers. If LinkedIn asks for a login or a check, stop and tell Javad.
