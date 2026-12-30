# Showcase

A live view of the product, the canvas and runnable examples.

![Real Architect Studio screens in the dark emerald theme: /giris sign-in and /workspace workspace list, captured from the running app](assets/demo.svg)

![Live canvas screenshot](screenshots/canvas-1440.png)

- Live demo: <https://architect-studio.onrender.com> (free Render instance; first request can take 30-60 s)
- API reference: <https://architect-studio.onrender.com/api/docs> · published OpenAPI: [`reference/openapi.yaml`](reference/openapi.yaml) (<https://furkanarslangray-design.github.io/architect-studio/reference/openapi.yaml>)
- Screens: [sign-in](screenshots/giris-1440.png), [workspace](screenshots/workspace-1440.png),
  [plan](screenshots/plan-1440.png), [settings](screenshots/ayarlar-1440.png),
  [mobile canvas](screenshots/canvas-390.png)

## Try it locally in three ways

```bash
bash examples/cli/run.sh          # CLI, offline, no API key
pnpm dev                          # then: node examples/http-api/run.mjs
node examples/mcp/run.mjs         # MCP stdio: lists the four tools
```

More sample states and the audit trail live in [`../examples/README.md`](../examples/README.md).
