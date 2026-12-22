import pathlib

page = pathlib.Path("packages/app/src/canvas-page.ts")
text = page.read_text(encoding="utf-8")

CHAT_APPLY = '''  chatApply.addEventListener("click", function () {
    if (!proposal || saving || !projectId) return;
    var approved = proposal;
    writeCanvas(
      {
        state: approved.state,
        version: version,
        message: approved.message.slice(0, 500),
        source: "chat",
      },
      function () {
        state = approved.state;
        clearProposal();
      },
    );
  });

  saveButton.addEventListener("click", function () {
    if (saving || blockers().length > 0) return;
    writeCanvas({ state: state, version: version, message: T("canvas.messageSaved"), source: "canvas" });
  });
'''

WRITER = '''  // One write path for canvas saves and approved chat proposals: the same
  // version check and the same 409 conflict branch.
  function writeCanvas(change, onSaved) {
    saving = true;
    renderStatus();
    updateSaveButton();
    request("PUT", "/api/projects/" + encodeURIComponent(projectId) + "/canvas", change).then(function (result) {
      saving = false;
      if (!result.ok) {
        saveState = "failed";
        var described = describe(result);
        if (result.status === 409) {
          conflictMode = true;
          showBanner(bannerText, T("canvas.conflict"), bannerCode, described.code, "danger");
          reloadLatest.hidden = false;
        } else {
          showBanner(bannerText, described.text, bannerCode, described.code, "danger");
        }
        render();
        return;
      }
      if (onSaved) onSaved(result.data);
      version = result.data.version || result.data.revisionId || version;
      saveState = "saved";
      dirty = false;
      revisionCount += 1;
      clearBanner();
      render();
    }).catch(function () {
      saving = false;
      saveState = "failed";
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      render();
    });
  }

'''

if "function writeCanvas" not in text:
    start = text.index('  chatApply.addEventListener("click", function () {')
    end = text.index('  saveButton.addEventListener("click", function () {')
    tail = text.index("\n  });\n", end) + len("\n  });\n")
    text = text[:start] + CHAT_APPLY + text[tail:]
    marker = "  // --- chat proposals ---"
    text = text.replace(marker, WRITER + marker, 1)
    page.write_text(text, encoding="utf-8")
    print("canvas-page.ts write path shared")

# --- tests: one helper instead of three copies ----------------------------
tests = pathlib.Path("packages/app/tests/canvas-page.test.ts")
source = tests.read_text(encoding="utf-8")

HELPERS = '''  function chatAnswer(source: string) {
    return {
      ...PREVIEW_BODY,
      chat: {
        reply: "Cache eklendi.",
        changes: [{ type: "node", action: "added", target: "Cache", detail: "database/cache" }],
        source,
        intent: "add-cache",
        notes: [],
      },
    };
  }

  function chatRoutes(source = "deterministic") {
    return { "POST /api/chat": () => response(200, chatAnswer(source)) };
  }

  async function askChat(window: DOMWindow) {
    (window.document.getElementById("chat-input") as HTMLTextAreaElement).value = "Redis cache ekle";
    window.document
      .getElementById("chat-form")!
      .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await wait();
  }

  it("shows a chat proposal and writes nothing until it is approved", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes() });
    const { window } = dom;
    await wait();
    await askChat(window);

    const body = calls.find((call) => call.method === "POST" && call.url === "/api/chat")?.body as {
      demo?: boolean;
      message: string;
      apiKey?: string;
    };
    expect(body.message).toBe("Redis cache ekle");
    expect(body.demo).toBe(true);
    expect(body.apiKey).toBeUndefined();
    expect(window.document.getElementById("chat-reply")?.textContent).toBe("Cache eklendi.");
    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(false);
    expect(window.document.getElementById("chat-changes")?.textContent).toContain("Cache");
    // A proposal is not a write: nothing reached the canvas or the revisions.
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedilmedi");
    dom.window.close();
  });

  it("saves an approved chat proposal as a chat revision", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes("llm") });
    const { window } = dom;
    await wait();
    await askChat(window);

    const apply = window.document.getElementById("chat-apply") as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    apply.click();
    await wait();

    const body = calls.find((call) => call.method === "PUT" && call.url.includes("/canvas"))?.body as {
      source: string;
      message: string;
      version: string | null;
      state: unknown;
    };
    expect(body.source).toBe("chat");
    expect(body.message).toBe("Redis cache ekle");
    expect(body.version).toBeNull();
    expect(body.state).toEqual(PREVIEW_BODY.state);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    dom.window.close();
  });

  it("drops a discarded proposal without writing", async () => {
    const { dom, calls } = renderCanvas({ routes: chatRoutes() });
    const { window } = dom;
    await wait();
    await askChat(window);

    (window.document.getElementById("chat-discard") as HTMLButtonElement).click();
    await wait();

    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    dom.window.close();
  });

'''

if "function chatRoutes" not in source:
    source = source.replace(
        'import { JSDOM } from "jsdom";',
        'import { JSDOM } from "jsdom";\nimport type { DOMWindow } from "jsdom";',
        1,
    )
    start = source.index('  it("shows a chat proposal and writes nothing until it is approved"')
    end = source.index('  it("shows a 409 conflict banner when another tab saved first"')
    source = source[:start] + HELPERS + source[end:]
    tests.write_text(source, encoding="utf-8")
    print("canvas-page.test.ts compacted")
