import { defineMcp } from "@lovable.dev/mcp-js";
import schoolTool from "./tools/school";
import studentsTool from "./tools/students";
import instrumentsTool from "./tools/instruments";

export default defineMcp({
  name: "kuida",
  title: "KUIDA",
  version: "0.1.0",
  instructions:
    "Ferramentas de leitura da demonstração Kuida (Escola Girassol, dados fictícios). Nunca compare nem ranqueie crianças e não sugira diagnósticos.",
  tools: [schoolTool, studentsTool, instrumentsTool],
});
