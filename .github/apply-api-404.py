import pathlib

edits = [
    (
        "packages/app/src/server.ts",
        '      const tenant = async (): Promise<TenantProjectStore> => {',
        '''      /**
       * Project, workspace and revision ids are uuids in every store. Text in
       * another shape cannot name a row, and Postgres answers a query on a uuid
       * column with `22P02`; such an id must read as "not found", not as 500.
       */
      const uuidId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const missingShape = (id: string | undefined): boolean => id !== undefined && !uuidId.test(id);
      const tenant = async (): Promise<TenantProjectStore> => {''',
    ),
    (
        "packages/app/src/server.ts",
        '        // 403 for another account\'s project, 404 only when nobody owns the id.',
        '''        if (missingShape(projectId)) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
        // 403 for another account\'s project, 404 only when nobody owns the id.''',
    ),
    (
        "packages/app/src/server.ts",
        '        if (!section && request.method === "GET") {',
        '''        // The owner check above must stay first, so a stranger sees 403, not 404.
        if (section === "restore" && missingShape(revisionId)) {
          throw new HttpError(404, { key: "error.notFound", code: "not_found" });
        }

        if (!section && request.method === "GET") {''',
    ),
    (
        "packages/app/src/server.ts",
        '        if (!(await projectOwned(projects, workspaceId))) {',
        '''        if (missingShape(workspaceId)) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
        if (!(await projectOwned(projects, workspaceId))) {''',
    ),
    (
        "packages/db/src/auth-store.ts",
        '''    async revokeUserSession(userId, sessionId, at) {
      if (!sessionId) return false;''',
        '''    async revokeUserSession(userId, sessionId, at) {
      // A path segment that is not a UUID cannot name a row; asking Postgres
      // would raise a cast error instead of the 404 the caller expects.
      if (!UUID_PATTERN.test(sessionId ?? "")) return false;''',
    ),
    (
        "packages/app/tests/projects.test.ts",
        'import type { AddressInfo } from "node:net";',
        'import { randomUUID } from "node:crypto";\nimport type { AddressInfo } from "node:net";',
    ),
    (
        "packages/app/tests/projects.test.ts",
        '''    expect(errorEnvelopeSchema.parse(await missingRevision.json()).code).toBe("not_found");
  });''',
        '''    expect(errorEnvelopeSchema.parse(await missingRevision.json()).code).toBe("not_found");
  });

  it("treats a malformed project id as missing, not as a server error", async () => {
    // `projects.id` is a uuid column: a text id used to reach Postgres and raise
    // `22P02`, which surfaced as 500. It must read as any other unknown id.
    for (const id of ["yok-boyle-proje", "123", "a9e9d11"]) {
      const response = await fetch(`${baseUrl}/api/projects/${id}`);
      expect(response.status).toBe(404);
      expect(errorEnvelopeSchema.parse(await response.json()).code).toBe("not_found");
    }

    const absent = await fetch(`${baseUrl}/api/projects/${randomUUID()}`);
    expect(absent.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await absent.json()).code).toBe("not_found");

    const projectId = await createProject("Shape check");
    const malformedRevision = await post(`/api/projects/${projectId}/restore/yok-boyle-revizyon`);
    expect(malformedRevision.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await malformedRevision.json()).code).toBe("not_found");

    const live = await fetch(`${baseUrl}/api/projects/${projectId}`);
    expect(live.status).toBe(200);
    expect(projectDetailSchema.parse(await live.json()).project.id).toBe(projectId);
  });''',
    ),
    (
        "packages/app/tests/workspaces.test.ts",
        '    expect((await request(bob, "GET", "/api/workspaces/no-such-workspace")).status).toBe(404);',
        '''    const malformed = await request(bob, "GET", "/api/workspaces/no-such-workspace");
    expect(malformed.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await malformed.json()).code).toBe("not_found");''',
    ),
    (
        "FRONTEND.md",
        '''  revizyon.
- Liste her açılışta sunucudan gelir;''',
        '''  revizyon.
- Kimlikler uuid'dir. Biçimi bozuk kimlik (`/api/projects/yok-boyle-proje`) de `404 not_found`
  döner, `500` değil; sunucu bu kimliği veritabanına hiç göndermez.
- Liste her açılışta sunucudan gelir;''',
    ),
    (
        "FRONTEND.md",
        '- **İki sekme çakışması:**',
        '''- Biçimi bozuk proje ya da revizyon kimliği `404 not_found` döner; `500` dönmez ve veritabanına
  gitmez.
- **İki sekme çakışması:**''',
    ),
    (
        "AGENTS.md",
        've GRANT ları verir.',
        "ve GRANT'ları verir.",
    ),
]

for path, old, new in edits:
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    assert text.count(old) == 1, (path, text.count(old), old[:70])
    file.write_text(text.replace(old, new, 1), encoding="utf-8")
print("applied", len(edits), "edits")
