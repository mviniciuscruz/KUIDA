import { defineTool } from "@lovable.dev/mcp-js";
import { buildSeed } from "@/data/seed";

export default defineTool({
  name: "list_instruments",
  title: "Catálogo de instrumentos",
  description: "Lista apenas os nomes dos instrumentos do caderno da psicóloga, sem itens, correção ou resultados.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const instruments = buildSeed().instruments.map((i) => ({ name: i.name }));
    return { content: [{ type: "text", text: instruments.map((i) => i.name).join(", ") }], structuredContent: { instruments } };
  },
});
