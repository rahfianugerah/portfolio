// Tests for the uploaded-documentation address check and capped fetch in documentation.ts.
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { MAX_DOCUMENTATION_BYTES, fetchDocumentation, isDocumentationUrl } from "../src/lib/documentation.ts";

const target = { projectId: "test-project", dataset: "test-dataset" };
const GOOD = "https://cdn.sanity.io/files/test-project/test-dataset/0123abcd.md";
const SECRET = "SECRET-FILE-CONTENT-MARKER";

describe("isDocumentationUrl", () => {
  it("accepts a file in the configured project and dataset", () => {
    assert.equal(isDocumentationUrl(GOOD, target), true);
  });

  const rejected = [
    ["a wrong project id", "https://cdn.sanity.io/files/other-project/test-dataset/a.md"],
    ["a project id that only starts the same", "https://cdn.sanity.io/files/test-project-2/test-dataset/a.md"],
    ["a wrong dataset", "https://cdn.sanity.io/files/test-project/other-dataset/a.md"],
    ["a dot-dot segment", "https://cdn.sanity.io/files/test-project/test-dataset/../../other-project/test-dataset/a.md"],
    ["a dot-dot segment into another dataset", "https://cdn.sanity.io/files/test-project/test-dataset/../other-dataset/a.md"],
    ["a percent-encoded dot-dot segment", "https://cdn.sanity.io/files/test-project/test-dataset/%2e%2e/other-dataset/a.md"],
    ["an upper-case percent-encoded dot-dot", "https://cdn.sanity.io/files/test-project/test-dataset/%2E%2E/%2E%2E/other/a.md"],
    ["http", "http://cdn.sanity.io/files/test-project/test-dataset/a.md"],
    ["a look-alike host", "https://cdn.sanity.io.evil.example/files/test-project/test-dataset/a.md"],
    ["a host that holds the real one as a username", "https://cdn.sanity.io@evil.example/files/test-project/test-dataset/a.md"],
    ["credentials", "https://user:pass@cdn.sanity.io/files/test-project/test-dataset/a.md"],
    ["a port", "https://cdn.sanity.io:8443/files/test-project/test-dataset/a.md"],
    ["an unparsable string", "not a url"],
    ["an empty string", ""],
  ];
  for (const [name, url] of rejected) {
    it(`rejects ${name}`, () => {
      assert.equal(isDocumentationUrl(url, target), false);
    });
  }

  const BASE = "https://cdn.sanity.io/files/test-project/test-dataset/";
  const badPaths = [
    ["an encoded slash in the name", `${BASE}..%2F..%2Fother%2Fproduction%2Fx.md`],
    ["an extra path segment", `${BASE}sub/abc.md`],
    ["no extension", `${BASE}abc`],
    ["a trailing dot after the extension", `${BASE}abc.md.`],
    ["a hyphen in the name", `${BASE}a-b.md`],
    ["an upper-case extension", `${BASE}abc.MD`],
    ["a query string", `${BASE}abc.md?dl=x.html`],
    ["a fragment", `${BASE}abc.md#frag`],
    ["a dot-segment that the URL parser would remove", `${BASE}x/../abc.md`],
    ["a tab inside the name", `${BASE}ab\tc.md`],
    ["an upper-case scheme and host", "HTTPS://CDN.SANITY.IO/files/test-project/test-dataset/abc.md"],
  ];
  for (const [name, url] of badPaths) {
    it(`rejects ${name} after the prefix`, () => {
      assert.equal(isDocumentationUrl(url, target), false);
    });
  }

  it("accepts a plain alphanumeric name with a lowercase extension", () => {
    assert.equal(isDocumentationUrl(`${BASE}0a1b2c3d4e5f.md`, target), true);
  });

  for (const value of [null, undefined, 42, {}, ["x"]]) {
    it(`rejects the non-string ${JSON.stringify(value) ?? "undefined"}`, () => {
      assert.equal(isDocumentationUrl(value, target), false);
    });
  }

  it("rejects everything when the project id or dataset is empty", () => {
    assert.equal(isDocumentationUrl("https://cdn.sanity.io/files///a.md", { projectId: "", dataset: "" }), false);
    assert.equal(isDocumentationUrl(GOOD, { projectId: "test-project", dataset: "" }), false);
  });
});

describe("fetchDocumentation", () => {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  let calls;
  let logged;

  beforeEach(() => {
    calls = [];
    logged = [];
    console.error = (...args) => logged.push(args.map(String).join(" "));
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    console.error = realError;
  });

  const stub = (respond) => {
    globalThis.fetch = async (...args) => {
      calls.push(args);
      return respond();
    };
  };

  const streamOf = (...chunks) =>
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    });

  it("returns the text of an OK response", async () => {
    stub(() => new Response("# Title\n\nBody", { status: 200 }));
    assert.equal(await fetchDocumentation(GOOD, target), "# Title\n\nBody");
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], GOOD);
  });

  it("asks for a one-hour cache window", async () => {
    stub(() => new Response("text"));
    await fetchDocumentation(GOOD, target);
    assert.equal(calls[0][1].next.revalidate, 3600);
  });

  it("refuses to follow a redirect", async () => {
    stub(() => new Response("text"));
    await fetchDocumentation(GOOD, target);
    assert.equal(calls[0][1].redirect, "error");
  });

  it("returns null and logs no content when fetch rejects a redirect with a TypeError", async () => {
    globalThis.fetch = async () => {
      throw new TypeError("fetch failed: redirect mode is set to error");
    };
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.length >= 1);
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("passes a timeout AbortSignal to fetch", async () => {
    stub(() => new Response("text"));
    await fetchDocumentation(GOOD, target);
    assert.ok(calls[0][1].signal instanceof AbortSignal);
  });

  it("returns null and logs no content when fetch rejects with a TimeoutError", async () => {
    globalThis.fetch = async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    };
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("never calls fetch for an address with an unsafe path after the prefix", async () => {
    stub(() => new Response("text"));
    const base = "https://cdn.sanity.io/files/test-project/test-dataset/";
    for (const tail of ["..%2F..%2Fother%2Fproduction%2Fx.md", "sub/abc.md", "abc", "abc.md.", "a-b.md"]) {
      assert.equal(await fetchDocumentation(base + tail, target), null);
    }
    assert.equal(calls.length, 0);
  });

  it("never calls fetch for a query, a fragment, a dot-segment, a tab, or an upper-case scheme and host", async () => {
    stub(() => new Response("text"));
    const base = "https://cdn.sanity.io/files/test-project/test-dataset/";
    const bad = [
      `${base}abc.md?dl=x.html`,
      `${base}abc.md#frag`,
      `${base}x/../abc.md`,
      `${base}ab\tc.md`,
      "HTTPS://CDN.SANITY.IO/files/test-project/test-dataset/abc.md",
    ];
    for (const url of bad) assert.equal(await fetchDocumentation(url, target), null);
    assert.equal(calls.length, 0);
  });

  it("asks AbortSignal.timeout for 5000 ms", async () => {
    const spy = mock.method(AbortSignal, "timeout");
    try {
      stub(() => new Response("text"));
      await fetchDocumentation(GOOD, target);
      assert.deepEqual(
        spy.mock.calls.map((call) => call.arguments),
        [[5000]],
      );
    } finally {
      spy.mock.restore();
    }
  });

  it("returns null and logs none of the text read when the body stream times out part-way", async () => {
    let pulls = 0;
    const body = new ReadableStream({
      pull(controller) {
        pulls += 1;
        if (pulls === 1) controller.enqueue(new TextEncoder().encode(SECRET));
        else controller.error(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
      },
    });
    stub(() => new Response(body, { status: 200 }));
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("returns null for a non-OK response and does not log its body", async () => {
    stub(() => new Response(SECRET, { status: 404 }));
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.length >= 1);
    assert.ok(logged.some((line) => line.includes(GOOD)));
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("returns null when content-length is over 1 MB and does not log the body", async () => {
    stub(
      () =>
        new Response(SECRET, {
          status: 200,
          headers: { "content-length": String(MAX_DOCUMENTATION_BYTES + 1) },
        }),
    );
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("returns null for a streamed body over 1 MB with no length header, without logging it", async () => {
    const encoder = new TextEncoder();
    const head = encoder.encode(SECRET + "a".repeat(600 * 1024));
    const tail = new Uint8Array(600 * 1024).fill(98);
    stub(() => new Response(streamOf(head, tail), { status: 200 }));
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.length >= 1);
    assert.ok(logged.every((line) => !line.includes(SECRET)));
  });

  it("reads a streamed body just under 1 MB", async () => {
    const chunk = new Uint8Array(MAX_DOCUMENTATION_BYTES).fill(97);
    stub(() => new Response(streamOf(chunk), { status: 200 }));
    const text = await fetchDocumentation(GOOD, target);
    assert.equal(text?.length, MAX_DOCUMENTATION_BYTES);
  });

  it("returns null on a network error", async () => {
    globalThis.fetch = async () => {
      throw new TypeError("fetch failed");
    };
    assert.equal(await fetchDocumentation(GOOD, target), null);
    assert.ok(logged.length >= 1);
  });

  it("never calls fetch for a disallowed address", async () => {
    stub(() => new Response("text"));
    const bad = [
      "https://cdn.sanity.io/files/other-project/test-dataset/a.md",
      "http://cdn.sanity.io/files/test-project/test-dataset/a.md",
      "https://cdn.sanity.io.evil.example/files/test-project/test-dataset/a.md",
      "https://cdn.sanity.io/files/test-project/test-dataset/%2e%2e/x/a.md",
      "",
      null,
      42,
    ];
    for (const url of bad) assert.equal(await fetchDocumentation(url, target), null);
    assert.equal(calls.length, 0);
  });
});
