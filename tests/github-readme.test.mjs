// Tests for fetchReadme's timeout and visibleLinks in github-readme.ts: a private repository hides its GitHub links.
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { fetchReadme, visibleLinks } from "../src/lib/github-readme.ts";

const links = [
  { icon: "github", href: "https://github.com/acme/app" },
  { icon: "globe", href: "https://acme.example" },
  { icon: "github", href: "https://github.com/acme/other" },
  { icon: "youtube", href: "https://youtube.example/v" },
];

describe("fetchReadme", () => {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  const MARKER = "README-CONTENT-MARKER";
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

  it("returns the README text of an OK response", async () => {
    globalThis.fetch = async (...args) => {
      calls.push(args);
      return new Response("# Readme", { status: 200 });
    };
    assert.equal(await fetchReadme("acme/app"), "# Readme");
  });

  it("passes a timeout AbortSignal to fetch", async () => {
    globalThis.fetch = async (...args) => {
      calls.push(args);
      return new Response("# Readme", { status: 200 });
    };
    await fetchReadme("acme/app");
    assert.ok(calls[0][1].signal instanceof AbortSignal);
  });

  it("asks AbortSignal.timeout for 5000 ms", async () => {
    const spy = mock.method(AbortSignal, "timeout");
    try {
      globalThis.fetch = async () => new Response("# Readme", { status: 200 });
      await fetchReadme("acme/app");
      assert.deepEqual(
        spy.mock.calls.map((call) => call.arguments),
        [[5000]],
      );
    } finally {
      spy.mock.restore();
    }
  });

  it("returns null and logs once, with none of the text read, when the body stream times out part-way", async () => {
    let pulls = 0;
    const body = new ReadableStream({
      pull(controller) {
        pulls += 1;
        if (pulls === 1) controller.enqueue(new TextEncoder().encode(MARKER));
        else controller.error(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
      },
    });
    globalThis.fetch = async () => new Response(body, { status: 200 });
    assert.equal(await fetchReadme("acme/app"), null);
    assert.equal(logged.length, 1);
    assert.ok(logged.every((line) => !line.includes(MARKER)));
  });

  it("returns null when fetch rejects with a TimeoutError", async () => {
    globalThis.fetch = async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    };
    assert.equal(await fetchReadme("acme/app"), null);
  });
});

describe("visibleLinks", () => {
  const privateLinks = (list) => visibleLinks({ privateRepository: true, links: list });

  it("drops a link to github.com or any subdomain of it, whatever its icon, when private", () => {
    const list = [
      { label: "Code", icon: "globe", href: "https://github.com/acme/app" },
      { label: "Www", icon: "globe", href: "https://www.github.com/acme/app" },
      { label: "Gist", icon: "link", href: "https://gist.github.com/acme/abc" },
      { label: "Shouting", icon: "globe", href: "https://GitHub.com/acme/app" },
    ];
    assert.deepEqual(privateLinks(list), []);
  });

  it("drops a github host written with a trailing dot, whatever its icon, when private", () => {
    const list = [
      { label: "Dotted", icon: "globe", href: "https://github.com./acme/app" },
      { label: "Dotted www", icon: "link", href: "https://www.github.com./x" },
    ];
    assert.deepEqual(privateLinks(list), []);
  });

  it("keeps a link to another host, including look-alikes of github, in order when private", () => {
    const list = [
      { label: "A", icon: "globe", href: "https://notgithub.com/a/b" },
      { label: "Code", icon: "globe", href: "https://github.com/acme/app" },
      { label: "B", icon: "globe", href: "https://raw.githubusercontent.com/a/b" },
      { label: "C", icon: "globe", href: "https://github.com.evil.example/a/b" },
    ];
    assert.deepEqual(privateLinks(list), [list[0], list[2], list[3]]);
  });

  it("does not throw on an href that is not a valid URL, and keeps it unless its icon is github", () => {
    const list = [
      { label: "Broken", icon: "globe", href: "not a url" },
      { label: "Empty", icon: "globe", href: "" },
      { label: "Broken code", icon: "github", href: "not a url" },
    ];
    assert.deepEqual(privateLinks(list), [list[0], list[1]]);
  });

  it("keeps every github-host link when the repository is public", () => {
    const list = [
      { label: "Code", icon: "globe", href: "https://github.com/acme/app" },
      { label: "Gist", icon: "link", href: "https://gist.github.com/acme/abc" },
    ];
    assert.deepEqual(visibleLinks({ privateRepository: false, links: list }), list);
  });

  it("keeps every link when the repository is public", () => {
    assert.deepEqual(visibleLinks({ privateRepository: false, links }), links);
  });

  it("hides every github link and keeps the rest, in order, when the repository is private", () => {
    assert.deepEqual(visibleLinks({ privateRepository: true, links }), [links[1], links[3]]);
  });

  it("returns an empty list when a private project has only github links", () => {
    assert.deepEqual(visibleLinks({ privateRepository: true, links: [links[0], links[2]] }), []);
  });

  it("returns an empty list for a project with no links", () => {
    assert.deepEqual(visibleLinks({ privateRepository: true, links: [] }), []);
    assert.deepEqual(visibleLinks({ privateRepository: false, links: [] }), []);
  });

  it("does not change the project's own list", () => {
    const own = [...links];
    visibleLinks({ privateRepository: true, links: own });
    assert.deepEqual(own, links);
  });
});
