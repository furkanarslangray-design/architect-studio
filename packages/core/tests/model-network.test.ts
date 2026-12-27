import { describe, expect, it } from "vitest";

import {
  isPrivateAddress,
  parseAllowedHosts,
  requestModelCompletion,
  validateModelEndpoint,
} from "../src/prompt";

const okResponse = () =>
  new Response(
    JSON.stringify({ choices: [{ message: { content: "{\"summary\":\"ok\",\"findings\":[]}" } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );

const input = { system: "Analyse.", user: "Read the files." };

describe("private network classification", () => {
  it("blocks loopback, RFC1918, link-local, CGNAT, ULA, IPv4-mapped and reserved space", () => {
    for (const address of [
      "127.0.0.1",
      "10.0.0.1",
      "172.16.5.4",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "::1",
      "::",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.2",
    ]) {
      expect(isPrivateAddress(address), address).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const address of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "100.63.0.1", "2606:4700::1111"]) {
      expect(isPrivateAddress(address), address).toBe(false);
    }
  });
});

describe("model endpoint validation", () => {
  it("rejects file://, embedded credentials, non-web ports and private literals", () => {
    expect(() => validateModelEndpoint("file:///etc/passwd")).toThrowError(/http or https/);
    expect(() => validateModelEndpoint("http://user:pass@api.example.com/v1")).toThrowError(
      /must not embed credentials/,
    );
    expect(() => validateModelEndpoint("http://api.example.com:8080/v1")).toThrowError(/port 80 or 443/);
    expect(() => validateModelEndpoint("http://169.254.169.254/latest/meta-data")).toThrowError(
      /must not target a private network address/,
    );
    expect(() => validateModelEndpoint("http://[::1]:80/v1")).toThrowError(/private network address/);
  });

  it("parses the host allowlist and enforces it when present", () => {
    expect(parseAllowedHosts(" API.Example.com , ,api.openai.com. ")).toEqual([
      "api.example.com",
      "api.openai.com",
    ]);
    expect(() =>
      validateModelEndpoint("https://api.openai.com/v1", { allowedHosts: ["llm.example.com"] }),
    ).toThrowError(/host is not allowed/);
    expect(validateModelEndpoint("https://api.openai.com/v1", { allowedHosts: ["api.openai.com"] }).hostname).toBe(
      "api.openai.com",
    );
  });
});

describe("requestModelCompletion network guard", () => {
  it("refuses a hostname that DNS resolves to a private address", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return okResponse();
    }) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://llm.example.com/v1",
        fetchImpl,
        resolveHost: async () => [{ address: "10.0.0.8", family: 4 }],
      }),
    ).rejects.toThrowError(/private network address/);
    expect(called).toBe(false);
  });

  it("refuses an unresolvable hostname", async () => {
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://missing.example.com/v1",
        fetchImpl: (async () => okResponse()) as unknown as typeof fetch,
        resolveHost: async () => [],
      }),
    ).rejects.toThrowError(/could not be resolved/);
  });

  it("sends redirect: error and accepts a public host that resolves publicly", async () => {
    let redirect: RequestRedirect | undefined;
    const fetchImpl = (async (_url: string | URL | Request, init?: RequestInit) => {
      redirect = init?.redirect;
      return okResponse();
    }) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://llm.example.com/v1",
        fetchImpl,
        resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
      }),
    ).resolves.toContain("ok");
    expect(redirect).toBe("error");
  });

  it("reads LLM_ALLOWED_HOSTS and refuses a host outside it before calling fetch", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return okResponse();
    }) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://other.example.com/v1",
        fetchImpl,
        env: { LLM_ALLOWED_HOSTS: "llm.example.com" } as NodeJS.ProcessEnv,
      }),
    ).rejects.toThrowError(/host is not allowed/);
    expect(called).toBe(false);

    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://llm.example.com/v1",
        fetchImpl,
        env: { LLM_ALLOWED_HOSTS: "llm.example.com" } as NodeJS.ProcessEnv,
        resolveHost: async () => [{ address: "93.184.216.34" }],
      }),
    ).resolves.toContain("ok");
  });

  it("only reaches a private address when LLM_ALLOW_PRIVATE_NETWORK=1 (local model escape)", async () => {
    const fetchImpl = (async () => okResponse()) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "http://127.0.0.1:11434/v1",
        fetchImpl,
        allowPrivateNetwork: true,
      }),
    ).rejects.toThrowError(/port 80 or 443/);

    let endpoint = "";
    const localFetch = (async (url: string | URL | Request) => {
      endpoint = String(url);
      return okResponse();
    }) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "http://127.0.0.1/v1",
        fetchImpl: localFetch,
        env: { LLM_ALLOW_PRIVATE_NETWORK: "1" } as NodeJS.ProcessEnv,
      }),
    ).resolves.toContain("ok");
    expect(endpoint).toBe("http://127.0.0.1/v1/chat/completions");
  });

  it("rejects a response body above the configured byte limit", async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: "x".repeat(2_000) } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as unknown as typeof fetch;
    await expect(
      requestModelCompletion(input, {
        apiKey: "sk-test",
        baseUrl: "https://llm.example.com/v1",
        fetchImpl,
        resolveHost: async () => [{ address: "93.184.216.34" }],
        maxResponseBytes: 100,
      }),
    ).rejects.toThrowError(/invalid response payload/);
  });
});
