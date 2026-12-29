const photos = { store: "/images/store", shop: "/images/shop" };

/**
 * The shop photo behind a heading or a band, under the dark fade of its section (globals.css). It is a real picture and not a CSS
 * background, so the browser finds it as soon as the page arrives (`first`) or leaves it until it is scrolled to.
 */
export function Photo({ name, first = false }: { name: keyof typeof photos; first?: boolean }) {
  const src = photos[name];
  const wide = "(min-width: 48rem)";
  return (
    <picture className="photo">
      <source media={wide} type="image/avif" srcSet={`${src}.avif`} />
      <source media={wide} srcSet={`${src}.webp`} />
      <source type="image/avif" srcSet={`${src}-phone.avif`} />
      <img src={`${src}-phone.webp`} alt="" loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async" />
    </picture>
  );
}
