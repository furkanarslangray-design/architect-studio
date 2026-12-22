import pathlib


def patch(path, pairs):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        if new in text:
            continue
        assert text.count(old) == 1, f"{path}: {text.count(old)} matches"
        text = text.replace(old, new, 1)
    file.write_text(text, encoding="utf-8")
    print(f"patched {path}")


TASK_OLD_A = '''    `## ${t(locale, "docs.packet.goal")}`,
    t(locale, "docs.packet.goalLine", { title: packet.title.toLowerCase() }),
    "",
    `## ${t(locale, "common.files")}`,'''
TASK_NEW_A = '''    `## ${t(locale, "docs.packet.goal")}`,
    t(locale, "docs.packet.goalLine", { title: packet.title.toLowerCase() }),
    "",
    `## ${t(locale, "docs.packet.role")}`,
    t(locale, "docs.packet.roleLine"),
    "",
    `## ${t(locale, "docs.packet.output")}`,
    t(locale, "docs.packet.outputLine"),
    t(locale, "docs.packet.outputRule"),
    "",
    `## ${t(locale, "common.files")}`,'''

TASK_OLD_B = '''    `- ${t(locale, "docs.rules.rule6")}`,
    "",
  ].join("\\n");
}'''
TASK_NEW_B = '''    `- ${t(locale, "docs.rules.rule6")}`,
    "",
    `## ${t(locale, "docs.packet.avoid")}`,
    `- ${t(locale, "docs.packet.avoid1")}`,
    `- ${t(locale, "docs.packet.avoid2")}`,
    `- ${t(locale, "docs.packet.avoid3")}`,
    `- ${t(locale, "docs.packet.avoid4")}`,
    "",
    `## ${t(locale, "docs.packet.example")}`,
    ...exampleLines(packet),
    "",
  ].join("\\n");
}

/**
 * A few lines, not a whole file: the shape of one answer (path first, then the
 * code body) for the first file the packet asks for. The fence follows the
 * file extension so a schema example is not shown as TypeScript.
 */
function exampleLines(packet: TaskPacket): string[] {
  const file = packet.files[0] ?? "src/index.ts";
  const extension = file.split(".").pop() ?? "ts";
  const fence = extension === "ts" || extension === "tsx" ? "ts" : extension;
  const body =
    extension === "sql"
      ? ["-- " + file, "CREATE TABLE items (id uuid PRIMARY KEY);"]
      : ["// " + file, "export function health() {", "  return { ok: true };", "}"];
  return ["```" + fence, ...body, "```"];
}'''

patch("packages/core/src/task-packet.ts", [(TASK_OLD_A, TASK_NEW_A), (TASK_OLD_B, TASK_NEW_B)])

LOCALE_BLOCKS = {
    "en": [
        ("Role", "You are a senior TypeScript architect. You turn this architecture slice into runnable code."),
        ("Output format", "Reply with one fenced code block per file in the Files list, in that order."),
        (
            "Only code and file paths: no prose, no placeholders, no unchanged files.",
            "Do not",
            "Add dependencies that Context does not list.",
            "Hard-code secrets or keys; read them from environment variables.",
            "Delete, skip or weaken tests, or change the verification command.",
            "Invent files, routes or fields that this packet does not list.",
            "Example",
        ),
    ],
    "tr": [
        ("Rol", "Kıdemli bir TypeScript mimarısın. Bu mimari dilimini çalışan koda çevirirsin."),
        ("Çıktı biçimi", "Dosyalar listesindeki her dosya için, o sırayla tek bir kod bloğu döndür."),
        (
            "Yalnızca kod ve dosya yolu: açıklama, yer tutucu veya değişmeyen dosya yok.",
            "Yapma",
            "Context'te listelenmeyen bağımlılık ekleme.",
            "Sırları veya anahtarları koda gömme; ortam değişkeninden oku.",
            "Testleri silme, atlama veya zayıflatma; doğrulama komutunu değiştirme.",
            "Bu pakette olmayan dosya, güzergah veya alan uydurma.",
            "Örnek",
        ),
    ],
    "de": [
        ("Rolle", "Du bist ein leitender TypeScript-Architekt. Du setzt diesen Architekturabschnitt in lauffähigen Code um."),
        ("Ausgabeformat", "Antworte mit einem Codeblock pro Datei aus der Dateiliste, in dieser Reihenfolge."),
        (
            "Nur Code und Dateipfade: kein Fließtext, keine Platzhalter, keine unveränderten Dateien.",
            "Nicht tun",
            "Abhängigkeiten hinzufügen, die Context nicht nennt.",
            "Secrets oder Schlüssel hart kodieren; aus Umgebungsvariablen lesen.",
            "Tests löschen, überspringen oder abschwächen oder den Prüfbefehl ändern.",
            "Dateien, Routen oder Felder erfinden, die dieses Paket nicht nennt.",
            "Beispiel",
        ),
    ],
    "es": [
        ("Rol", "Eres un arquitecto TypeScript sénior. Conviertes este fragmento de arquitectura en código ejecutable."),
        ("Formato de salida", "Responde con un bloque de código por archivo de la lista, en ese orden."),
        (
            "Solo código y rutas de archivo: sin texto, sin marcadores, sin archivos sin cambios.",
            "No hagas",
            "Añadir dependencias que Context no lista.",
            "Escribir secretos o claves en el código; léelos de variables de entorno.",
            "Borrar, omitir o debilitar pruebas, ni cambiar el comando de verificación.",
            "Inventar archivos, rutas o campos que este paquete no lista.",
            "Ejemplo",
        ),
    ],
    "fr": [
        ("Rôle", "Vous êtes un architecte TypeScript senior. Vous transformez ce fragment d'architecture en code exécutable."),
        ("Format de sortie", "Répondez avec un bloc de code par fichier de la liste, dans cet ordre."),
        (
            "Uniquement du code et des chemins de fichiers : pas de texte, pas de valeurs fictives, pas de fichiers inchangés.",
            "À ne pas faire",
            "Ajouter des dépendances absentes de Context.",
            "Écrire des secrets ou des clés dans le code ; lisez-les dans les variables d'environnement.",
            "Supprimer, ignorer ou affaiblir les tests, ou changer la commande de vérification.",
            "Inventer des fichiers, des routes ou des champs absents de ce paquet.",
            "Exemple",
        ),
    ],
    "pt": [
        ("Papel", "Você é um arquiteto TypeScript sênior. Você transforma este trecho de arquitetura em código executável."),
        ("Formato de saída", "Responda com um bloco de código por arquivo da lista, nessa ordem."),
        (
            "Apenas código e caminhos de arquivo: sem texto, sem marcadores, sem arquivos inalterados.",
            "Não faça",
            "Adicionar dependências que o Context não lista.",
            "Gravar segredos ou chaves no código; leia-os de variáveis de ambiente.",
            "Apagar, pular ou enfraquecer testes, ou mudar o comando de verificação.",
            "Inventar arquivos, rotas ou campos que este pacote não lista.",
            "Exemplo",
        ),
    ],
    "ja": [
        ("役割", "あなたはシニア TypeScript アーキテクトです。このアーキテクチャの断片を動作するコードにします。"),
        ("出力形式", "Files の各ファイルについて、その順番で 1 つのコードブロックで返します。"),
        (
            "コードとファイルパスのみ。説明、プレースホルダー、変更しないファイルは含めません。",
            "禁止事項",
            "Context にない依存関係を追加しない。",
            "シークレットやキーをコードに書かない。環境変数から読む。",
            "テストを削除・スキップ・弱体化しない。検証コマンドを変えない。",
            "このパケットにないファイル、ルート、フィールドを作らない。",
            "例",
        ),
    ],
    "zh": [
        ("角色", "你是一名资深 TypeScript 架构师。你把这段架构变为可运行的代码。"),
        ("输出格式", "对文件列表中的每个文件，按该顺序返回一个代码块。"),
        (
            "只有代码和文件路径：不要说明文字、不要占位符、不要未改动的文件。",
            "禁止",
            "添加 Context 中未列出的依赖。",
            "把密钥写入代码；从环境变量读取。",
            "删除、跳过或弱化测试，或修改验证命令。",
            "编造此任务包未列出的文件、路由或字段。",
            "示例",
        ),
    ],
}

KEYS = [
    "docs.packet.role",
    "docs.packet.roleLine",
    "docs.packet.output",
    "docs.packet.outputLine",
    "docs.packet.outputRule",
    "docs.packet.avoid",
    "docs.packet.avoid1",
    "docs.packet.avoid2",
    "docs.packet.avoid3",
    "docs.packet.avoid4",
    "docs.packet.example",
]

import json

for code, block in LOCALE_BLOCKS.items():
    path = f"packages/core/src/i18n/locales/{code}.ts"
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    if '"docs.packet.role"' in text:
        continue
    lines = text.splitlines()
    index = next(i for i, line in enumerate(lines) if line.startswith('  "docs.packet.rules":'))
    inserted = [f"  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}," for key, value in zip(KEYS, block)]
    lines[index + 1 : index + 1] = inserted
    file.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"localized {path}")

TEST_IMPORTS_OLD = 'import { describe, expect, it } from "vitest";\nimport type { ArchState } from "../src/state";'
TEST_IMPORTS_NEW = '''import { countTokens } from "gpt-tokenizer";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../src/i18n";
import { estimateTokens, percentile } from "../src/metrics";
import type { ArchState } from "../src/state";'''

TEST_ANCHOR = '''    expect(taskMarkdown).toContain("Do not read the whole repository");
  });'''

NEW_TESTS = '''    expect(taskMarkdown).toContain("Do not read the whole repository");
  });

  it("carries a role, an output format, a do-not list and a small example", () => {
    const packet = buildTaskPackets(fixture())[0];
    const markdown = renderTaskMarkdown(packet);

    expect(markdown).toContain("## Role");
    expect(markdown).toContain("senior TypeScript architect");
    expect(markdown).toContain("## Output format");
    expect(markdown).toContain("Only code and file paths");
    expect(markdown).toContain("## Do not");
    expect(markdown).toContain("Hard-code secrets or keys");
    expect(markdown).toContain("## Example");

    // The example shows the first requested file and a few lines, not a whole file.
    const example = markdown.slice(markdown.indexOf("## Example"));
    expect(example).toContain(packet.files[0]);
    expect(example.trimEnd().split("\\n").length).toBeLessThanOrEqual(10);
  });

  it("keeps the rendered prompt inside the token budget in every locale", () => {
    for (const locale of LOCALES) {
      const packets = buildTaskPackets(fixture(), { locale });
      const promptTokens = packets.map((packet) => estimateTokens(renderTaskMarkdown(packet, { locale })));
      expect(percentile(promptTokens, 95), `${locale} p95`).toBeLessThanOrEqual(1500);
      expect(Math.max(...promptTokens), `${locale} max`).toBeLessThanOrEqual(2500);
    }
  });

  it("counts prompt tokens with the real BPE tokenizer", () => {
    const prompt = renderTaskMarkdown(buildTaskPackets(fixture())[0]);
    // Not a characters/4 estimate: the same text through the tokenizer gives this count.
    expect(estimateTokens(prompt)).toBe(countTokens(prompt));
    const japanese = "アーキテクチャ";
    expect(estimateTokens(japanese)).toBeGreaterThan(Math.ceil(japanese.length / 4));
  });'''

patch(
    "packages/core/tests/task-packet.test.ts",
    [(TEST_IMPORTS_OLD, TEST_IMPORTS_NEW), (TEST_ANCHOR, NEW_TESTS)],
)
print("tests extended")
