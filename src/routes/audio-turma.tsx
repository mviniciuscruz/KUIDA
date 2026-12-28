import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { ClassAudioFlow } from "@/components/classaudio/ClassAudio";

export const Route = createFileRoute("/audio-turma")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Áudio da turma — Kuida" },
      { name: "description", content: "Um áudio só para contar o dia de várias crianças. O Kuida separa por criança, confere com o Guardião e pergunta quando tem dúvida." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Áudio da turma — Kuida" },
      { property: "og:description", content: "Um áudio só para várias crianças. Na dúvida, o Kuida pergunta. Ele nunca adivinha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AudioTurmaPage,
});

function AudioTurmaPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Áudio da turma" description="Um áudio só para contar o dia de várias crianças. O Kuida separa por criança e a coordenação confere antes de qualquer coisa seguir." />
      <ClassAudioFlow />
    </div>
  );
}
