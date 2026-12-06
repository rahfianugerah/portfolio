// Plain .mjs on purpose: tsconfig only includes .ts and .tsx, so tsc never sees this file,
// and node loads it and the .ts module under test without a build step.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_URL, studioLocation, studioRoute } from "../src/lib/studio-host.ts";

const STUDIO = "studio.rahfi.pro";
const studioHost = { host: STUDIO, forwardedHost: null };
const siteSignals = [
  ["rahfi.pro", { host: "rahfi.pro", forwardedHost: null }],
  ["www.rahfi.pro", { host: "www.rahfi.pro", forwardedHost: null }],
  ["x.vercel.app", { host: "x.vercel.app", forwardedHost: null }],
  ["a null host", { host: null, forwardedHost: null }],
];

const route = (signals, pathname, search = "", dev = false) =>
  studioRoute(signals, pathname, search, dev);

/** Every redirect location must stay on the Studio origin, free of CR/LF, with no `//` path. */
function assertSafeRedirect(result) {
  assert.equal(result.kind, "redirect");
  assert.equal(result.location.origin, STUDIO_URL);
  assert.doesNotMatch(result.location.href, /[\r\n]/);
  assert.ok(!result.location.pathname.startsWith("//"), result.location.pathname);
}

describe("studio host", () => {
  for (const path of ["/studio", "/studio/", "/studio/a/b"]) {
    it(`passes ${path}`, () => {
      assert.deepEqual(route(studioHost, path), { kind: "pass" });
    });
  }

  it("passes /studio/..%2Fblog, a single segment under /studio", () => {
    assert.deepEqual(route(studioHost, "/studio/..%2Fblog"), { kind: "pass" });
  });

  it("redirects / to the Studio and keeps the search", () => {
    const result = route(studioHost, "/", "?a=1&b=2");
    assertSafeRedirect(result);
    assert.equal(result.location.href, `${STUDIO_URL}/studio?a=1&b=2`);
  });

  it("redirects / with no search to /studio", () => {
    const result = route(studioHost, "/");
    assertSafeRedirect(result);
    assert.equal(result.location.href, `${STUDIO_URL}/studio`);
  });

  for (const path of [
    "/blog",
    "/api/contact",
    "/_next/image",
    "/studios",
    "//blog",
    "/robots.txt/",
    "/Studio",
    "/studio-x",
  ]) {
    it(`answers notFound for ${path}`, () => {
      assert.deepEqual(route(studioHost, path), { kind: "notFound" });
    });
  }
});

describe("host normalization", () => {
  const spellings = [
    "STUDIO.RAHFI.PRO",
    "studio.rahfi.pro:443",
    "studio.rahfi.pro:",
    "studio.rahfi.pro.",
    "studio.rahfi.pro.:443",
    "  studio.rahfi.pro \t",
  ];
  for (const host of spellings) {
    it(`treats ${JSON.stringify(host)} as the studio host`, () => {
      const signals = { host, forwardedHost: null };
      assert.deepEqual(route(signals, "/blog"), { kind: "notFound" });
      assert.deepEqual(route(signals, "/studio"), { kind: "pass" });
    });
  }

  for (const host of ["studio.rahfi.pro.evil.example", "evilstudio.rahfi.pro", "", "studio.rahfi.pro:443:80"]) {
    it(`gives ${JSON.stringify(host)} the site rules`, () => {
      const signals = { host, forwardedHost: null };
      assert.deepEqual(route(signals, "/blog"), { kind: "pass" });
      const result = route(signals, "/studio");
      assertSafeRedirect(result);
      assert.equal(result.location.href, `${STUDIO_URL}/studio`);
    });
  }
});

describe("mixed signals", () => {
  it("host is the studio, x-forwarded-host is the site: /blog is notFound", () => {
    assert.deepEqual(route({ host: STUDIO, forwardedHost: "rahfi.pro" }, "/blog"), { kind: "notFound" });
  });

  it("host is the site, x-forwarded-host is the studio: /blog is notFound", () => {
    assert.deepEqual(route({ host: "rahfi.pro", forwardedHost: STUDIO }, "/blog"), { kind: "notFound" });
  });

  for (const forwardedHost of [
    `rahfi.pro,${STUDIO}`,
    `${STUDIO}, rahfi.pro`,
    ` rahfi.pro , STUDIO.rahfi.pro:443 , x.vercel.app`,
  ]) {
    it(`a comma list ${JSON.stringify(forwardedHost)} naming the studio makes /blog notFound`, () => {
      assert.deepEqual(route({ host: "rahfi.pro", forwardedHost }, "/blog"), { kind: "notFound" });
      assert.deepEqual(route({ host: null, forwardedHost }, "/blog"), { kind: "notFound" });
    });
  }

  it("a studio signal makes / a redirect to the Studio, not a site page", () => {
    assertSafeRedirect(route({ host: "rahfi.pro", forwardedHost: STUDIO }, "/", "?x=1"));
  });

  it("a studio signal lets /studio pass even when the other signal is the site", () => {
    assert.deepEqual(route({ host: "rahfi.pro", forwardedHost: STUDIO }, "/studio/a"), { kind: "pass" });
  });

  it("null signals are ignored", () => {
    assert.deepEqual(route({ host: null, forwardedHost: null }, "/blog"), { kind: "pass" });
    assert.deepEqual(route({ host: "rahfi.pro", forwardedHost: null }, "/blog"), { kind: "pass" });
    assert.deepEqual(route({ host: null, forwardedHost: "rahfi.pro" }, "/blog"), { kind: "pass" });
  });

  it("a forwarded list with no studio host gets the site rules", () => {
    const signals = { host: "rahfi.pro", forwardedHost: "evilstudio.rahfi.pro, studio.rahfi.pro.evil.example" };
    assert.deepEqual(route(signals, "/blog"), { kind: "pass" });
  });
});

describe("site hosts", () => {
  for (const [name, signals] of siteSignals) {
    describe(name, () => {
      it("redirects /studio/a?b=1 to the Studio, keeping path and search", () => {
        const result = route(signals, "/studio/a", "?b=1");
        assertSafeRedirect(result);
        assert.equal(result.location.href, `${STUDIO_URL}/studio/a?b=1`);
      });

      it("redirects //studio", () => {
        const result = route(signals, "//studio");
        assertSafeRedirect(result);
        assert.equal(result.location.href, `${STUDIO_URL}/studio`);
      });

      it("redirects /studio//evil.example to a location on the Studio origin", () => {
        const result = route(signals, "/studio//evil.example");
        assertSafeRedirect(result);
        assert.equal(result.location.hostname, STUDIO);
        assert.equal(result.location.pathname, "/studio/evil.example");
      });

      it("redirects /studio and /studio/ without changing the origin", () => {
        assertSafeRedirect(route(signals, "/studio"));
        assertSafeRedirect(route(signals, "/studio/"));
      });

      it("redirects a run of slashes before and inside the path", () => {
        const result = route(signals, "////studio///a////b", "?q=1");
        assertSafeRedirect(result);
        assert.equal(result.location.href, `${STUDIO_URL}/studio/a/b?q=1`);
      });

      it("passes /studios, /, and ordinary pages", () => {
        for (const path of ["/studios", "/", "/blog", "/api/contact", "/studio-x"]) {
          assert.deepEqual(route(signals, path), { kind: "pass" }, path);
        }
      });
    });
  }
});

describe("dev", () => {
  const everyHost = [studioHost, ...siteSignals.map(([, signals]) => signals), { host: "rahfi.pro", forwardedHost: STUDIO }];
  const paths = ["/", "/blog", "/api/contact", "/studio", "/studio/a", "//studio", "//blog", "/studios"];

  it("passes every path on every host, the studio host included", () => {
    for (const signals of everyHost) {
      for (const path of paths) {
        assert.deepEqual(route(signals, path, "?a=1", true), { kind: "pass" }, `${signals.host} ${path}`);
      }
    }
  });
});

describe("studioLocation", () => {
  it("sets only the pathname and the search on the Studio origin", () => {
    const location = studioLocation("/studio/a", "?b=1");
    assert.equal(location.href, `${STUDIO_URL}/studio/a?b=1`);
    assert.equal(location.origin, STUDIO_URL);
    assert.equal(location.username, "");
    assert.equal(location.password, "");
    assert.equal(location.hash, "");
  });

  it("leaves the search empty when given none", () => {
    assert.equal(studioLocation("/studio", "").href, `${STUDIO_URL}/studio`);
  });

  it("cannot be steered to another origin by the path", () => {
    for (const path of ["//evil.example/x", "/\\evil.example", "@evil.example", "https://evil.example/x"]) {
      const location = studioLocation(path, "");
      assert.equal(location.origin, STUDIO_URL, path);
    }
  });

  it("cannot be steered to another origin or inject a header through the search", () => {
    const location = studioLocation("/studio", "?a=1#frag\r\nLocation: https://evil.example");
    assert.equal(location.origin, STUDIO_URL);
    assert.doesNotMatch(location.href, /[\r\n]/);
  });

  it("carries no CR or LF when the path holds them", () => {
    const location = studioLocation("/studio/a\r\nSet-Cookie: x=1", "");
    assert.equal(location.origin, STUDIO_URL);
    assert.doesNotMatch(location.href, /[\r\n]/);
  });
});

describe("every redirect", () => {
  const hostile = [
    "/studio",
    "//studio",
    "/studio//evil.example",
    "///studio///",
    "/studio/%0d%0aSet-Cookie:x",
    "/studio/\r\nx",
    "/studio/..%2f..%2fblog",
    "/studio/\\evil.example",
  ];
  const signalSets = [...siteSignals.map(([, signals]) => signals), { host: "rahfi.pro", forwardedHost: STUDIO }];

  it("keeps the Studio origin, carries no CR or LF and never starts with //", () => {
    let redirects = 0;
    for (const signals of signalSets) {
      for (const path of hostile) {
        const result = route(signals, path, "?a=1\r\nb");
        if (result.kind === "redirect") {
          redirects += 1;
          assertSafeRedirect(result);
        }
      }
    }
    assert.ok(redirects > 0);
    assertSafeRedirect(route(studioHost, "/", "?a=1\r\nb"));
  });
});
