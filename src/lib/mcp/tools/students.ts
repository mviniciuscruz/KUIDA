import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { buildSeed } from "@/data/seed";

export default defineTool({
  name: "list_class_students",
  title: "Alunos da turma",
  description: "Lista os nomes dos alunos fictícios de uma turma (sem avaliações, apoio nem relatos).",
  inputSchema: { classId: z.string().min(1).describe("Id da turma, obtido em get_school_overview.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ classId }) => {
    const db = buildSeed();
    const klass = db.classes.find((k) => k.id === classId);
    if (!klass) throw new ToolError(`Turma não encontrada: ${classId}`);
    const students = db.students
      .filter((s) => s.klassId === classId)
      .map((s) => ({ id: s.id, name: s.name }));
    return {
      content: [{ type: "text", text: JSON.stringify({ class: klass.name, students }) }],
      structuredContent: { className: klass.name, students },
    };
  },
});
