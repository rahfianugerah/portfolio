// Tests for the crawler gate in crawlers.ts and the studio host check robots.txt uses.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AI_CRAWLERS, isBlockedCrawler } from "../src/lib/crawlers.ts";
import { namesStudio } from "../src/lib/studio-host.ts";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";
const EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";

describe("blocked User-Agents", () => {
  const blocked = [
    ["GPTBot", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot"],
    ["ClaudeBot", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)"],
    ["ChatGPT-User", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot"],
    ["ChatGPT Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 ChatGPT Agent"],
    ["Applebot-Extended", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot-Extended/0.1)"],
    ["Meta-ExternalFetcher", "meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)"],
    ["iaskspider/2.0", "Mozilla/5.0 (compatible; iaskspider/2.0)"],
    ["Scrapy", "Scrapy/2.11.0 (+https://scrapy.org)"],
    ["curl", "curl/8.5.0"],
    ["python-requests", "python-requests/2.31.0"],
    ["a lowercase crawler name", "mozilla/5.0 (compatible; gptbot/1.2)"],
    ["an uppercase crawler name", "CLAUDEBOT/1.0"],
    ["an empty string", ""],
    ["null", null],
  ];
  for (const [name, userAgent] of blocked) {
    it(`blocks ${name}`, () => {
      assert.equal(isBlockedCrawler(userAgent), true);
    });
  }
});

describe("allowed User-Agents", () => {
  const allowed = [
    ["Chrome", CHROME],
    ["Safari", SAFARI],
    ["Firefox", FIREFOX],
    ["Edge", EDGE],
    ["Googlebot", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"],
    ["bingbot", "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"],
    ["DuckDuckBot", "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)"],
    ["Applebot", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)"],
    ["facebookexternalhit", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"],
    ["LinkedInBot", "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)"],
    ["Twitterbot", "Twitterbot/1.0"],
    ["Slackbot", "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)"],
    ["WhatsApp", "WhatsApp/2.23.20.0 A"],
    ["TelegramBot", "TelegramBot (like TwitterBot)"],
    ["Discordbot", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"],
    ["a VS Code embedded browser", `${CHROME} Code/1.90.0`],
    ["a bare Code/1.90 token", "Code/1.90"],
    ["a Cursor embedded browser", `${CHROME} Cursor/1.0.0`],
    ["a bare Cursor/1.0 token", "Cursor/1.0"],
  ];
  for (const [name, userAgent] of allowed) {
    it(`allows ${name}`, () => {
      assert.equal(isBlockedCrawler(userAgent), false);
    });
  }

  for (const userAgent of ["XGPTBotX", "xGPTBot", "GPTBotx", "MyClaudeBotty", "Mozilla/5.0 NotChatGPT-Users"]) {
    it(`allows ${JSON.stringify(userAgent)}, where a crawler name sits inside a longer word`, () => {
      assert.equal(isBlockedCrawler(userAgent), false);
    });
  }

  it("blocks a crawler name set off by punctuation, not by a letter or digit", () => {
    assert.equal(isBlockedCrawler("x (GPTBot)"), true);
    assert.equal(isBlockedCrawler("x;GPTBot/1.0"), true);
  });
});

describe("crawler lists", () => {
  // The 14 names robots.txt lists but the proxy never matches; each is a common word or an editor token.
  const notMatchedByProxy = [
    "Code", "Codex", "Cursor", "Dot", "Spider", "Muse", "Instinct", "LCC", "YaK", "Operator", "Trae", "OpenAI", "Devin", "opencode",
  ];
  const inList = (name) => AI_CRAWLERS.some((listed) => listed.toLowerCase() === name.toLowerCase());

  for (const name of notMatchedByProxy) {
    it(`robots.txt names ${name}`, () => {
      assert.ok(inList(name), name);
    });

    it(`the proxy lets ${name}/1.0 through`, () => {
      assert.equal(isBlockedCrawler(`${name}/1.0`), false);
    });
  }

  for (const name of ["Googlebot", "bingbot", "DuckDuckBot", "Applebot", "facebookexternalhit", "LinkedInBot", "Twitterbot", "Slackbot", "WhatsApp", "TelegramBot", "Discordbot"]) {
    it(`robots.txt does not name ${name}`, () => {
      assert.ok(!inList(name), name);
    });
  }

  it("lists no name twice with the same spelling", () => {
    assert.equal(new Set(AI_CRAWLERS).size, AI_CRAWLERS.length);
  });
});

describe("robots.txt host rule", () => {
  it("names the studio for the studio host", () => {
    assert.equal(namesStudio({ host: "studio.rahfi.pro", forwardedHost: null }), true);
  });

  it("names the studio when only x-forwarded-host carries it", () => {
    assert.equal(namesStudio({ host: null, forwardedHost: "studio.rahfi.pro" }), true);
    assert.equal(namesStudio({ host: "rahfi.pro", forwardedHost: "studio.rahfi.pro" }), true);
  });

  for (const host of ["rahfi.pro", "www.rahfi.pro", "consulting.rahfi.pro"]) {
    it(`does not name the studio for ${host}`, () => {
      assert.equal(namesStudio({ host, forwardedHost: null }), false);
      assert.equal(namesStudio({ host: null, forwardedHost: host }), false);
    });
  }
});

describe("crawler names match exactly", () => {
  // A dot inside a name is a literal dot, not a wildcard.
  for (const [name, exact, lookalike] of [
    ["bigsur.ai", "bigsur.ai/1", "bigsurXai/1"],
    ["quillbot.com", "quillbot.com/1", "quillbotXcom/1"],
  ]) {
    it(`blocks ${name} and allows ${lookalike}, where another character stands in for the dot`, () => {
      assert.equal(isBlockedCrawler(exact), true);
      assert.equal(isBlockedCrawler(lookalike), false);
    });
  }
});
