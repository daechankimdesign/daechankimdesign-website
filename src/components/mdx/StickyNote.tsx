import { Children, isValidElement, type ReactNode } from "react";
import { RevealBlock } from "./RevealBlock";

/** The text of `**Name**, role`. On the note the two sit on lines of their own, so
 *  the comma between them goes. It stays in the content, where translations match. */
function speaker(children: ReactNode): ReactNode {
  return Children.map(children, (part, i) =>
    i > 0 && typeof part === "string" ? part.replace(/^\s*[,，、]\s*/, "") : part,
  );
}

/**
 * An MDX blockquote as a sticky note: the quote, then who said it. The last
 * paragraph is the speaker. The note is 5 by 3 with the speaker on the right, and a
 * square with the speaker below where the column is too narrow (paper/pages.css).
 */
export function StickyNote({ children }: { children?: ReactNode }) {
  const parts = Children.toArray(children).filter(isValidElement<{ children?: ReactNode }>);
  const by = parts.length > 1 ? parts.pop() : undefined;
  return (
    <div className="pg-said pg-note">
      <RevealBlock as="blockquote" className="my-6">
        <div className="pg-note-in">
          <div className="pg-note-quote">{parts}</div>
          {by ? <p className="pg-note-by">{speaker(by.props.children)}</p> : null}
        </div>
      </RevealBlock>
    </div>
  );
}
