/** The Studio's look: black and white with Google Sans, leaving the status colours to the Studio. */

export const STUDIO_FONT = '"Google Sans", ui-sans-serif, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** The properties `buildLegacyTheme` reads, one value per surface the Studio paints. */
export const studioPalette = {
  "--black": "#000",
  "--white": "#fff",
  "--component-bg": "#000",
  "--component-text-color": "#fff",
  "--main-navigation-color": "#000",
  "--main-navigation-color--inverted": "#fff",
  "--brand-primary": "#fff",
  "--focus-color": "#fff",
  "--default-button-color": "#fff",
  "--default-button-primary-color": "#fff",
  // Every tint of grey is mixed from this one, so a white base keeps the greys neutral.
  "--gray": "#fff",
  "--gray-base": "#fff",
  "--font-family-base": STUDIO_FONT,
} as const;
