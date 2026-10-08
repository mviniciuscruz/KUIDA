import { defineTool } from "@lovable.dev/mcp-js";
import { buildSeed } from "@/data/seed";

export default defineTool({
  name: "get_school_overview",
  title: "Visão geral da escola",
  description: "Mostra os dados fictícios da Escola Girassol: cidade, turmas, número de alunos e professoras.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const db = buildSeed();
    const school = {
      name: db.school.name,
      city: db.school.city,
      students: db.students.length,
      teachers: db.teachers.length,
      classes: db.classes.map((k) => ({ id: k.id, name: k.name, stage: k.stage, ageRange: k.ageRange })),
      notice: "Demonstração com dados fictícios.",
    };
    return { content: [{ type: "text", text: JSON.stringify(school) }], structuredContent: { school } };
  },
});
