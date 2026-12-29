/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // Every image is a Sanity asset on cdn.sanity.io, uploaded in the Studio. Next's optimizer
    // refuses any host it resolves to a private address, and on a NAT64 network that is every
    // host.
    // ponytail: no resizing, so a large upload is served at full size. Sanity's CDN resizes with
    // ?w= and ?auto=format, which the pages can ask for if image weight ever shows up in a page's
    // load time.
    unoptimized: true,
  },

  async redirects() {
    return [
      // Services are the consulting practice's, not this site's. /service was a page here
      // and has been linked, so it redirects rather than starting to 404.
      {
        source: "/service",
        destination: "https://consulting.rahfi.pro/#services",
        permanent: false,
      },
      // Both assistants were rebuilt under a new name.
      { source: "/project/codepilot", destination: "/project/zayn", permanent: true },
      {
        source: "/project/the-assistant-gemma-3-4b-powered-chatbot-assistant",
        destination: "/project/alfred",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
