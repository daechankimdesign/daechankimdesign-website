import type { ReactNode } from "react";
import { CardTape } from "@/components/paper/CardTape";
import { RevealBlock } from "./RevealBlock";

/**
 * The top of the About page: name, role, bio, and contact links on one taped
 * 5 by 3 index card. `title` and `summary` come from the page's frontmatter.
 */
export function BioCard({
  title,
  summary,
  text,
  children,
}: {
  title: string;
  summary?: string;
  text: string;
  /** ContactItems. */
  children?: ReactNode;
}) {
  return (
    <RevealBlock as="div" className="pg-bio">
      <CardTape />
      <h1 className="text-display">{title}</h1>
      {summary ? <p className="text-body text-fg-muted">{summary}</p> : null}
      <p className="text-body">{text}</p>
      {children ? <dl className="pg-links text-body">{children}</dl> : null}
    </RevealBlock>
  );
}

/** One contact row on the card. A mailto stays in-page; a URL opens a new tab. */
export function ContactItem({ label, value, href }: { label: string; value: string; href: string }) {
  const external = !href.startsWith("mailto:");
  return (
    <>
      <dt>{label}</dt>
      <dd>
        <a
          href={href}
          className="link"
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {value}
        </a>
      </dd>
    </>
  );
}
