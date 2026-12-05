import { TRACKS, type TrackId } from "@/data/types";

export function TrackBadge({ track }: { track: TrackId }) {
  return (
    <span className="inline-flex shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
      {TRACKS.find((t) => t.id === track)?.label}
    </span>
  );
}
