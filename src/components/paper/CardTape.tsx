import { Tape } from "@/components/hero/art";

/** The strip of blue tape that holds an index card (pages.css). */
export function CardTape() {
  return (
    <span className="pg-tape" aria-hidden>
      <Tape seed={4} />
    </span>
  );
}
