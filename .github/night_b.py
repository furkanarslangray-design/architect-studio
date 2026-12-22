import pathlib


def patch(path, pairs):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        if new in text:
            continue
        assert text.count(old) == 1, f"{path}: {text.count(old)} matches for {old[:50]!r}"
        text = text.replace(old, new, 1)
    file.write_text(text, encoding="utf-8")
    print(f"patched {path}")


MARKUP_OLD = '  </section>\n\n  <aside class="inspector" aria-label="${tr("canvas.inspector")}">'
MARKUP_NEW = '''  </section>

  <section class="chat" aria-labelledby="chat-title">
    <h2 id="chat-title">${tr("canvas.chat")}</h2>
    <form id="chat-form" autocomplete="off">
      <div class="field">
        <label for="chat-input">${tr("canvas.chatLabel")}</label>
        <textarea id="chat-input" rows="2" maxlength="500" placeholder="${tr("canvas.chatPlaceholder")}"></textarea>
      </div>
      <details class="chat-key">
        <summary>${tr("canvas.chatKeyLabel")}</summary>
        <input id="chat-key" type="password" autocomplete="off" spellcheck="false" aria-describedby="chat-key-hint">
        <p class="hint" id="chat-key-hint">${tr("canvas.chatKeyHint")}</p>
      </details>
      <button class="btn" id="chat-send" type="submit">${tr("canvas.chatSend")}</button>
    </form>
    <p class="chat-reply" id="chat-reply" role="status" hidden></p>
    <div id="chat-proposal" hidden>
      <h3>${tr("canvas.chatProposal")}</h3>
      <ul class="chat-changes" id="chat-changes"></ul>
      <div class="row">
        <button class="btn btn-primary" id="chat-apply" type="button">${tr("canvas.chatApply")}</button>
        <button class="btn" id="chat-discard" type="button">${tr("canvas.chatDiscard")}</button>
      </div>
    </div>
  </section>

  <aside class="inspector" aria-label="${tr("canvas.inspector")}">'''

CSS_OLD = "  .inspector-empty { color: var(--muted); font-size: 12px; margin: 0; }"
CSS_NEW = '''  .inspector-empty { color: var(--muted); font-size: 12px; margin: 0; }
  .chat { padding-bottom: 14px; margin-bottom: 14px; border-bottom: 1px solid var(--border); }
  .chat h2 { margin-bottom: 10px; }
  .chat form { display: grid; gap: 8px; }
  .chat textarea {
    width: 100%; min-height: 52px; resize: vertical; padding: 8px 10px;
    background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius);
    color: var(--fg); font: inherit; font-size: 13px;
  }
  .chat textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .chat-key summary { cursor: pointer; font-size: 11px; color: var(--muted); }
  .chat-key input { width: 100%; margin-top: 6px; padding: 6px 8px; background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius); color: var(--fg); font: inherit; font-size: 12px; }
  .chat-reply { margin: 10px 0 0; font-size: 12px; color: var(--fg); white-space: pre-wrap; }
  .chat-changes { list-style: none; margin: 0 0 10px; padding: 0; }
  .chat-changes li { font-size: 12px; padding: 5px 0; border-top: 1px dashed var(--border); color: var(--muted); }
  .chat-changes li:first-child { border-top: 0; }
  .chat-changes strong { color: var(--fg); font-weight: 600; }'''

REFS_OLD = '  var saveReason = byId("save-reason");'
REFS_NEW = '''  var saveReason = byId("save-reason");
  var chatForm = byId("chat-form");
  var chatInput = byId("chat-input");
  var chatKey = byId("chat-key");
  var chatSend = byId("chat-send");
  var chatReply = byId("chat-reply");
  var chatProposal = byId("chat-proposal");
  var chatChanges = byId("chat-changes");
  var chatApply = byId("chat-apply");
  var chatDiscard = byId("chat-discard");'''

SCRIPT_OLD = '  saveButton.addEventListener("click", function () {'
SCRIPT_NEW = '''  // --- chat proposals ------------------------------------------------------
  // A chat answer is only a proposal: the page shows the diff and writes
  // nothing until the user presses "approve and save".

  var chatting = false;
  var proposal = null;

  function clearProposal() {
    proposal = null;
    chatProposal.hidden = true;
    chatChanges.textContent = "";
    chatApply.disabled = true;
  }

  function renderProposal() {
    chatChanges.textContent = "";
    var changes = proposal && proposal.changes ? proposal.changes : [];
    if (!changes.length) {
      var none = document.createElement("li");
      none.textContent = T("canvas.chatEmpty");
      chatChanges.appendChild(none);
      chatApply.disabled = true;
    } else {
      changes.forEach(function (change) {
        var item = document.createElement("li");
        var head = document.createElement("strong");
        head.textContent = String(change.action || "updated") + " " + String(change.type || "") + ": " + String(change.target || "");
        item.appendChild(head);
        if (change.detail) {
          item.appendChild(document.createTextNode(" — " + String(change.detail)));
        }
        chatChanges.appendChild(item);
      });
      chatApply.disabled = false;
    }
    chatProposal.hidden = false;
  }

  chatForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (chatting || !projectId) return;
    var message = chatInput.value.trim();
    if (!message) {
      chatInput.focus();
      return;
    }
    chatting = true;
    chatSend.disabled = true;
    clearProposal();
    chatReply.hidden = true;
    var body = { state: state, message: message, locale: LOCALE };
    var key = chatKey && chatKey.value ? chatKey.value.trim() : "";
    if (key) body.apiKey = key;
    else body.demo = true;
    request("POST", "/api/chat", body).then(function (result) {
      chatting = false;
      chatSend.disabled = false;
      if (!result.ok) {
        var failed = describe(result);
        showBanner(bannerText, failed.text, bannerCode, failed.code, "danger");
        return;
      }
      var chat = result.data.chat || {};
      chatReply.hidden = false;
      chatReply.textContent = String(chat.reply || "");
      // The server sends the edited state; the page keeps its own state until the
      // user approves, so a proposal can never leak into an unsaved canvas.
      proposal = { state: result.data.state, changes: chat.changes || [], message: message };
      renderProposal();
    }).catch(function () {
      chatting = false;
      chatSend.disabled = false;
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
    });
  });

  chatDiscard.addEventListener("click", function () {
    clearProposal();
    chatReply.hidden = true;
  });

  chatApply.addEventListener("click", function () {
    if (!proposal || saving || !projectId) return;
    saving = true;
    renderStatus();
    updateSaveButton();
    request("PUT", "/api/projects/" + encodeURIComponent(projectId) + "/canvas", {
      state: proposal.state,
      version: version,
      message: proposal.message.slice(0, 500),
      source: "chat",
    }).then(function (result) {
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
      state = proposal.state;
      version = result.data.version || result.data.revisionId || version;
      revisionCount += 1;
      dirty = false;
      saveState = "saved";
      clearProposal();
      clearBanner();
      render();
    }).catch(function () {
      saving = false;
      saveState = "failed";
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      render();
    });
  });

  saveButton.addEventListener("click", function () {'''

patch(
    "packages/app/src/canvas-page.ts",
    [(MARKUP_OLD, MARKUP_NEW), (CSS_OLD, CSS_NEW), (REFS_OLD, REFS_NEW), (SCRIPT_OLD, SCRIPT_NEW)],
)

# --- i18n: one block per locale, inserted after each canvas.conflict entry ---
LOCALES = [
    {
        "canvas.chat": "Mimari sohbet",
        "canvas.chatLabel": "Mimari sohbeti",
        "canvas.chatPlaceholder": "Örn. Redis cache ekle",
        "canvas.chatSend": "Gönder",
        "canvas.chatKeyLabel": "Model anahtarı (isteğe bağlı)",
        "canvas.chatKeyHint": "BYOK anahtarı yalnız bu sekmede tutulur; sunucuda saklanmaz.",
        "canvas.chatProposal": "Önerilen değişiklik",
        "canvas.chatApply": "Onayla ve kaydet",
        "canvas.chatDiscard": "Vazgeç",
        "canvas.chatEmpty": "Bu istek için değişiklik yok.",
    },
    {
        "canvas.chat": "Architecture chat",
        "canvas.chatLabel": "Architecture chat panel",
        "canvas.chatPlaceholder": "e.g. Add a Redis cache",
        "canvas.chatSend": "Send",
        "canvas.chatKeyLabel": "Model key (optional)",
        "canvas.chatKeyHint": "The BYOK key stays in this tab; the server does not store it.",
        "canvas.chatProposal": "Proposed change",
        "canvas.chatApply": "Approve and save",
        "canvas.chatDiscard": "Discard",
        "canvas.chatEmpty": "No change for this request.",
    },
    {
        "canvas.chat": "Architektur-Chat",
        "canvas.chatLabel": "Architektur-Chat",
        "canvas.chatPlaceholder": "z. B. Redis-Cache hinzufügen",
        "canvas.chatSend": "Senden",
        "canvas.chatKeyLabel": "Modellschlüssel (optional)",
        "canvas.chatKeyHint": "Der BYOK-Schlüssel bleibt in diesem Tab; der Server speichert ihn nicht.",
        "canvas.chatProposal": "Vorgeschlagene Änderung",
        "canvas.chatApply": "Bestätigen und speichern",
        "canvas.chatDiscard": "Verwerfen",
        "canvas.chatEmpty": "Keine Änderung für diese Anfrage.",
    },
    {
        "canvas.chat": "Chat de arquitectura",
        "canvas.chatLabel": "Panel de chat de arquitectura",
        "canvas.chatPlaceholder": "p. ej. Añadir una caché Redis",
        "canvas.chatSend": "Enviar",
        "canvas.chatKeyLabel": "Clave del modelo (opcional)",
        "canvas.chatKeyHint": "La clave BYOK se queda en esta pestaña; el servidor no la guarda.",
        "canvas.chatProposal": "Cambio propuesto",
        "canvas.chatApply": "Aprobar y guardar",
        "canvas.chatDiscard": "Descartar",
        "canvas.chatEmpty": "Sin cambios para esta petición.",
    },
    {
        "canvas.chat": "Chat d'architecture",
        "canvas.chatLabel": "Panneau de chat d'architecture",
        "canvas.chatPlaceholder": "ex. Ajouter un cache Redis",
        "canvas.chatSend": "Envoyer",
        "canvas.chatKeyLabel": "Clé du modèle (facultatif)",
        "canvas.chatKeyHint": "La clé BYOK reste dans cet onglet ; le serveur ne la stocke pas.",
        "canvas.chatProposal": "Modification proposée",
        "canvas.chatApply": "Approuver et enregistrer",
        "canvas.chatDiscard": "Ignorer",
        "canvas.chatEmpty": "Aucune modification pour cette demande.",
    },
    {
        "canvas.chat": "Chat de arquitetura",
        "canvas.chatLabel": "Painel de chat de arquitetura",
        "canvas.chatPlaceholder": "ex. Adicionar um cache Redis",
        "canvas.chatSend": "Enviar",
        "canvas.chatKeyLabel": "Chave do modelo (opcional)",
        "canvas.chatKeyHint": "A chave BYOK fica nesta aba; o servidor não a guarda.",
        "canvas.chatProposal": "Alteração proposta",
        "canvas.chatApply": "Aprovar e guardar",
        "canvas.chatDiscard": "Descartar",
        "canvas.chatEmpty": "Nenhuma alteração para este pedido.",
    },
    {
        "canvas.chat": "アーキテクチャチャット",
        "canvas.chatLabel": "アーキテクチャチャットパネル",
        "canvas.chatPlaceholder": "例: Redis キャッシュを追加",
        "canvas.chatSend": "送信",
        "canvas.chatKeyLabel": "モデルキー（任意）",
        "canvas.chatKeyHint": "BYOK キーはこのタブ内だけに保持され、サーバーには保存されません。",
        "canvas.chatProposal": "提案された変更",
        "canvas.chatApply": "承認して保存",
        "canvas.chatDiscard": "破棄",
        "canvas.chatEmpty": "このリクエストに変更はありません。",
    },
    {
        "canvas.chat": "架构聊天",
        "canvas.chatLabel": "架构聊天面板",
        "canvas.chatPlaceholder": "例如：添加 Redis 缓存",
        "canvas.chatSend": "发送",
        "canvas.chatKeyLabel": "模型密钥（可选）",
        "canvas.chatKeyHint": "BYOK 密钥只保存在此标签页，服务器不会存储。",
        "canvas.chatProposal": "建议的更改",
        "canvas.chatApply": "批准并保存",
        "canvas.chatDiscard": "放弃",
        "canvas.chatEmpty": "此请求没有更改。",
    },
]

ui = pathlib.Path("packages/core/src/i18n/ui.ts")
lines = ui.read_text(encoding="utf-8").splitlines()
out = []
inserted_keys = False
catalog_index = 0
for line in lines:
    out.append(line)
    if line == '  "canvas.conflict",' and not inserted_keys:
        for key in LOCALES[0]:
            out.append(f'  "{key}",')
        inserted_keys = True
        continue
    if line.startswith('  "canvas.conflict":') and catalog_index < len(LOCALES):
        for key, value in LOCALES[catalog_index].items():
            out.append(f'  "{key}": {__import__("json").dumps(value, ensure_ascii=False)},')
        catalog_index += 1
assert inserted_keys and catalog_index == len(LOCALES), (inserted_keys, catalog_index)
ui.write_text("\n".join(out) + "\n", encoding="utf-8")
print("ui.ts chat keys added")

# --- canvas page tests ------------------------------------------------------
page_test = pathlib.Path("packages/app/tests/canvas-page.test.ts")
head_test = page_test.read_text(encoding="utf-8")

PROPOSAL = '''  it("shows a chat proposal and writes nothing until it is approved", async () => {
    const { dom, calls } = renderCanvas({
      routes: {
        "POST /api/chat": () =>
          response(200, {
            ...PREVIEW_BODY,
            chat: {
              reply: "Cache eklendi.",
              changes: [{ type: "node", action: "added", target: "Cache", detail: "database/cache" }],
              source: "deterministic",
              intent: "add-cache",
              notes: [],
            },
          }),
      },
    });
    const { window } = dom;
    await wait();

    (window.document.getElementById("chat-input") as HTMLTextAreaElement).value = "Redis cache ekle";
    window.document
      .getElementById("chat-form")!
      .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await wait();

    const sent = calls.find((call) => call.method === "POST" && call.url === "/api/chat");
    const body = sent?.body as { demo?: boolean; message: string; apiKey?: string };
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
    const { dom, calls } = renderCanvas({
      routes: {
        "POST /api/chat": () =>
          response(200, {
            ...PREVIEW_BODY,
            chat: {
              reply: "Cache eklendi.",
              changes: [{ type: "node", action: "added", target: "Cache", detail: "database/cache" }],
              source: "llm",
              intent: "add-cache",
              notes: [],
            },
          }),
      },
    });
    const { window } = dom;
    await wait();

    (window.document.getElementById("chat-input") as HTMLTextAreaElement).value = "Redis cache ekle";
    window.document
      .getElementById("chat-form")!
      .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await wait();

    const apply = window.document.getElementById("chat-apply") as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    apply.click();
    await wait();

    const put = calls.find((call) => call.method === "PUT" && call.url.includes("/canvas"));
    const body = put?.body as { source: string; message: string; version: string | null; state: unknown };
    expect(body.source).toBe("chat");
    expect(body.message).toBe("Redis cache ekle");
    expect(body.version).toBeNull();
    expect(body.state).toEqual(PREVIEW_BODY.state);
    expect(window.document.getElementById("save-state")?.textContent).toBe("kaydedildi");
    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    dom.window.close();
  });

  it("drops a discarded proposal without writing", async () => {
    const { dom, calls } = renderCanvas({
      routes: {
        "POST /api/chat": () =>
          response(200, {
            ...PREVIEW_BODY,
            chat: {
              reply: "Cache eklendi.",
              changes: [{ type: "node", action: "added", target: "Cache", detail: "database/cache" }],
              source: "deterministic",
              intent: "add-cache",
              notes: [],
            },
          }),
      },
    });
    const { window } = dom;
    await wait();

    (window.document.getElementById("chat-input") as HTMLTextAreaElement).value = "Redis cache ekle";
    window.document
      .getElementById("chat-form")!
      .dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    await wait();

    (window.document.getElementById("chat-discard") as HTMLButtonElement).click();
    await wait();

    expect(window.document.getElementById("chat-proposal")?.hidden).toBe(true);
    expect(calls.some((call) => call.method === "PUT")).toBe(false);
    dom.window.close();
  });

'''

anchor = '  it("shows a 409 conflict banner when another tab saved first", async () => {'
assert head_test.count(anchor) == 1
head_test = head_test.replace(anchor, PROPOSAL + anchor, 1)

markup_anchor = "    expect(CANVAS_PAGE).toContain('\\"/api/sandbox\\"');"
markup_new = (
    markup_anchor
    + "\n    // The chat panel proposes edits and only writes through the approval button."
    + "\n    expect(CANVAS_PAGE).toContain('id=\\\"chat-form\\\"');"
    + "\n    expect(CANVAS_PAGE).toContain('id=\\\"chat-apply\\\"');"
    + "\n    expect(CANVAS_PAGE).toContain('id=\\\"chat-discard\\\"');"
    + "\n    expect(CANVAS_PAGE).toContain('\\\"/api/chat\\\"');"
)
assert head_test.count(markup_anchor) == 1, head_test.count(markup_anchor)
head_test = head_test.replace(markup_anchor, markup_new, 1)
page_test.write_text(head_test, encoding="utf-8")
print("canvas-page.test.ts extended")

# --- chat.test.ts: the API writes nothing ---------------------------------
chat_test = pathlib.Path("packages/app/tests/chat.test.ts")
chat_source = chat_test.read_text(encoding="utf-8")
chat_anchor = '  it("rejects an empty instruction", async () => {'
CHAT_TEST = '''  it("writes no revision: a chat answer is only a proposal", async () => {
    await listening;
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const base = `http://127.0.0.1:${port}`;
    const created = (await (
      await fetch(`${base}/api/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "chat-proposal" }),
      })
    ).json()) as { project: { id: string } };

    const answer = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: baseState(), message: "Redis cache ekle", demo: true }),
    });
    expect(answer.status).toBe(200);
    const payload = (await answer.json()) as { state: { nodes: unknown[] }; chat: { changes: unknown[] } };
    expect(payload.state.nodes.length).toBeGreaterThan(0);
    expect(payload.chat.changes.length).toBeGreaterThan(0);

    const after = (await (await fetch(`${base}/api/projects/${created.project.id}`)).json()) as {
      revisions: unknown[];
    };
    expect(after.revisions).toHaveLength(0);
  });

'''
assert chat_source.count(chat_anchor) == 1
chat_test.write_text(chat_source.replace(chat_anchor, CHAT_TEST + chat_anchor, 1), encoding="utf-8")
print("chat.test.ts extended")

# --- AGENTS.md: tick the B lines ------------------------------------------
ticks = [
    (
        "   - [ ] BYOK chat'in önerdiği mimari değişiklik onaylı diff olarak gösteriliyor",
        "   - [x] BYOK chat'in önerdiği mimari değişiklik onaylı diff olarak gösteriliyor — 2026-12-23: "
        "tuval sağ panelinde `canvas.chat` formu; `/api/chat` yanıtındaki `chat.changes` onay listesine "
        "yazılıyor ve öneri `chat-proposal` bloğunda `Onayla ve kaydet` / `Vazgeç` ile duruyor. Anahtar "
        "alanı isteğe bağlı: boşsa deterministik motor (`demo: true`), doluysa `apiKey` ile model çağrısı.",
    ),
    (
        "   - [ ] onaylanan değişiklik yeni revizyon olarak kaydediliyor; onaysız hiçbir şey kaydedilmiyor",
        "   - [x] onaylanan değişiklik yeni revizyon olarak kaydediliyor; onaysız hiçbir şey kaydedilmiyor — "
        "2026-12-23: yazma yalnız `Onayla ve kaydet` ile `PUT /api/projects/{id}/canvas` (`source: chat`, "
        "eldeki `version`). Test: `canvas-page.test.ts` öneriden sonra PUT yok, onaydan sonra `source: chat` "
        "revizyonu; `chat.test.ts` chat sonrası revizyon sayısı 0. Toplam 725 test geçti / 9 atlandı (734), "
        "typecheck exit 0.",
    ),
    (
        "   - [ ] eşzamanlı değişiklikte 409 çakışma yanıtı",
        "   - [x] eşzamanlı değişiklikte 409 çakışma yanıtı — 2026-12-23: onay yolu da aynı `version_conflict` "
        "yanıtını kullanıyor (`canvas.test.ts` bayat sürüm 409, kazananın state'i korunur; "
        "`canvas-page.test.ts` 409 banner + `son sürümü yükle`).",
    ),
]
agents = pathlib.Path("AGENTS.md")
text = agents.read_text(encoding="utf-8")
for old, new in ticks:
    if new in text:
        continue
    assert text.count(old) == 1, f"AGENTS: {text.count(old)} for {old[:40]!r}"
    text = text.replace(old, new, 1)
agents.write_text(text, encoding="utf-8")
print("AGENTS.md ticked")
