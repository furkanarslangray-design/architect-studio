import pathlib


file = pathlib.Path("packages/db/drizzle/meta/_journal.json")
text = file.read_text(encoding="utf-8")
old = '''    {
      "idx": 9,
      "version": "7",
      "when": 1797540000000,
      "tag": "0009_user_locale",
      "breakpoints": true
    }
  ]'''
new = '''    {
      "idx": 9,
      "version": "7",
      "when": 1797540000000,
      "tag": "0009_user_locale",
      "breakpoints": true
    },
    {
      "idx": 10,
      "version": "7",
      "when": 1797630000000,
      "tag": "0010_rate_limit",
      "breakpoints": true
    }
  ]'''
assert text.count(old) == 1, text.count(old)
file.write_text(text.replace(old, new), encoding="utf-8")

pathlib.Path("packages/db/drizzle/0010_rate_limit.sql").write_text(
    '''-- Shared rate limit counters, so two app instances count one window instead of
-- each keeping its own. Deliberately outside tenant isolation: the key is an
-- address plus a token hash, and no row names a user.
CREATE TABLE IF NOT EXISTS "rate_limit_hits" (
  "key" text NOT NULL,
  "window_start" timestamptz NOT NULL,
  "hits" integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("key", "window_start")
);
''',
    encoding="utf-8",
)
print("extra applied")
