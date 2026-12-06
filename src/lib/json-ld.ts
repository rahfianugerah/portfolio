/**
 * JSON for a <script type="application/ld+json"> element. JSON.stringify leaves `<` as it is, so
 * a title holding `</script>` would end the element early and let the rest run as markup. The
 * three characters that could are written as six-character escapes, which JSON reads back as
 * the same text.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
