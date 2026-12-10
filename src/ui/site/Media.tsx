import type { Media } from "@/config/site-media";
import { pick } from "@/mock/site";

/**
 * One image or short-video slot of the site template. Images load lazily; a video never autoplays, loads nothing until
 * played (preload="none"), shows its poster first and carries captions. Without a video file only the poster is shown.
 */
export function MediaFrame({ media, locale, className = "", priority = false }: { media: Media; locale: string; className?: string; priority?: boolean }) {
  const alt = pick(media.alt, locale);
  const caption = media.caption && pick(media.caption, locale);
  const lang = locale.slice(0, 2);
  const still = media.kind === "video" ? media.poster : media.src;
  return (
    <figure className={`lp-media ${className}`}>
      <div className="frame" style={{ aspectRatio: `${media.width} / ${media.height}` }}>
        {media.kind === "video" && media.src ? (
          <video controls preload="none" playsInline poster={media.poster} width={media.width} height={media.height} aria-label={alt}>
            <source src={media.src} />
            {media.captions && <track kind="captions" src={media.captions} srcLang={lang} label={lang.toUpperCase()} default />}
          </video>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- brand SVGs and editor-supplied files; no optimisation needed
          still && <img src={still} alt={alt} width={media.width} height={media.height} loading={priority ? "eager" : "lazy"} decoding="async" />
        )}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
