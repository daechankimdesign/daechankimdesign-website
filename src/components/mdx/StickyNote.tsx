import { Children, isValidElement, type ReactNode } from "react";
import { RevealBlock } from "./RevealBlock";
import { StuckPaper } from "./StuckPaper";

/** The text of `**Name**, role`. The two sit on lines of their own, so
 *  the comma between them goes. It stays in the content, where translations match. */
function speaker(children: ReactNode): ReactNode {
  return Children.map(children, (part, i) =>
    i > 0 && typeof part === "string" ? part.replace(/^\s*[,，、]\s*/, "") : part,
  );
}

/**
 * An MDX blockquote as a sticky note, with who said it on the page before it. The
 * last paragraph is the speaker. The speaker is at the top left with the square note
 * on the right, or above the note where the column is too narrow (paper/pages.css).
 */
export function StickyNote({ children }: { children?: ReactNode }) {
  const parts = Children.toArray(children).filter(isValidElement<{ children?: ReactNode }>);
  const by = parts.length > 1 ? parts.pop() : undefined;
  return (
    <div className="pg-note">
      <RevealBlock as="div" className="my-6">
        <div className="pg-note-in">
          {by ? <p className="pg-note-by text-fg-muted">{speaker(by.props.children)}</p> : null}
          <div className="pg-said">
            <StuckPaper>
              <blockquote>{parts}</blockquote>
            </StuckPaper>
          </div>
        </div>
      </RevealBlock>
    </div>
  );
}
