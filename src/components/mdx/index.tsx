import type { ComponentProps, ComponentType } from "react";
import type { MDXComponents } from "next-mdx-remote-client/rsc";
import { VideoPlayer } from "./VideoPlayer";
import { MDXImage } from "./MDXImage";
import { ImageFrame } from "./ImageFrame";
import { TrustTiers } from "./TrustTiers";
import { ScrollImage } from "./ScrollImage";
import { JourneyMap } from "./JourneyMap";
import { ZoomSequence } from "./ZoomSequence";
import { PullQuote } from "./PullQuote";
import { ScrollZoomImage } from "./ScrollZoomImage";
import { ScreenSet } from "./ScreenSet";
import { Brief } from "./Brief";
import { PaymentSlider } from "./PaymentSlider";
import { ZetoChat } from "./ZetoChat";
import { StepFlow } from "./diagrams/StepFlow";
import { PhaseFunnel } from "./diagrams/PhaseFunnel";
import { CompareBars } from "./diagrams/CompareBars";
import { PhotoGrid } from "./PhotoGrid";
import { MacbookFrame } from "./MacbookFrame";
import { QuoteCarousel } from "./QuoteCarousel";
import { Highlighter } from "./Highlighter";
import { ProjectMeta } from "./ProjectMeta";
import { Gallery } from "./Gallery";
import { ExperienceItem } from "./ExperienceItem";
import { AwardItem } from "./AwardItem";
import { BioCard, ContactItem } from "./BioCard";
import { RevealBlock } from "./RevealBlock";

// What each figure is made of on the paper pages; see paper/pages.css. Off those
// pages the class names do nothing.
const PRINT = "pg-print";
const BOARD = "pg-print pg-board"; // a drawing on white, tinted to the paper
const PRINTS = "pg-prints"; // several pictures side by side
const LOOSE = "pg-loose"; // cut-outs on a sheet of plain paper
const SAID = "pg-said"; // someone else's words, on yellow

const on = <P extends object>(material: string, Component: ComponentType<P>) =>
  function Material(props: P) {
    return (
      <div className={material}>
        <Component {...props} />
      </div>
    );
  };

const Image = (props: ComponentProps<typeof MDXImage>) => (
  <div className={props.background ? BOARD : PRINT}>
    <RevealBlock as="div">
      <MDXImage {...props} />
    </RevealBlock>
  </div>
);

// Passed explicitly on every RSC evaluate() call (MDXProvider is effectless in
// the App Router). Custom tags used in MDX must exist here or rendering throws.
//
// Block-level elements are wrapped in RevealBlock so long-form content fades up
// as it scrolls into view — the hero's entrance motion, continued through the
// body. Inline elements (a, li) stay plain; li rides along inside its list.
export const mdxComponents: MDXComponents = {
  VideoPlayer: (props) => (
    <div className={PRINT}>
      <RevealBlock as="div">
        <VideoPlayer {...props} />
      </RevealBlock>
    </div>
  ),
  MDXImage: Image,
  // NOT wrapped in RevealBlock: ImageFrame runs its own scroll-triggered
  // choreography, and RevealBlock's y-rise would compound with each card's
  // entrance direction — turning a "slide right" into a diagonal. The panel is
  // the stage and stays put; the cards animate into it.
  ImageFrame: on(LOOSE, ImageFrame),
  // NOT wrapped in RevealBlock (like ImageFrame): runs its own phone-then-
  // components reveal.
  ScreenSet: (props) => <ScreenSet {...props} />,
  // The case-study opening: static, so it takes the standard block fade-up.
  Brief: (props) => (
    <RevealBlock as="div">
      <Brief {...props} />
    </RevealBlock>
  ),
  // Diagrams: NOT wrapped in RevealBlock; each builds itself part by part on
  // scroll-in (diagrams/diagram.css), and a RevealBlock rise would compound.
  StepFlow: (props) => <StepFlow {...props} />,
  // A static figure, so it takes the standard block fade-up.
  JourneyMap: (props) => (
    <div className={BOARD}>
      <RevealBlock as="div">
        <JourneyMap {...props} />
      </RevealBlock>
    </div>
  ),
  // Plays itself on scroll-in; no RevealBlock (its rise would fight the track).
  PaymentSlider: (props) => <PaymentSlider {...props} />,
  // Plays itself on scroll-in, like PaymentSlider.
  ZetoChat: (props) => <ZetoChat {...props} />,
  // Plays itself in view; a static frame around it, so the standard fade-up.
  ZoomSequence: (props) => (
    <div className={BOARD}>
      <RevealBlock as="div">
        <ZoomSequence {...props} />
      </RevealBlock>
    </div>
  ),
  PhaseFunnel: (props) => <PhaseFunnel {...props} />,
  CompareBars: (props) => <CompareBars {...props} />,
  // NOT wrapped in RevealBlock (like ImageFrame): runs its own staggered card
  // reveal, so a RevealBlock y-rise would compound with each card's entrance.
  TrustTiers: on(LOOSE, TrustTiers),
  // NOT wrapped in RevealBlock: ScrollImage owns its own scroll-linked pan, and a
  // transformed ancestor (RevealBlock) would offset the useScroll measurement.
  ScrollImage: (props) => (
    <div className={props.background ? BOARD : PRINT}>
      <ScrollImage {...props} />
    </div>
  ),
  // NOT wrapped in RevealBlock: QuoteCarousel pins with position: sticky, and a
  // transformed ancestor (which RevealBlock is) breaks sticky's viewport anchor.
  QuoteCarousel: (props) => <QuoteCarousel {...props} />,
  // Wrapped like MDXImage: PhotoGrid is static, so it takes the standard block
  // fade-up. Flat, borderless documentary photos as one editorial unit.
  PhotoGrid: (props) => (
    <div className={PRINTS}>
      <RevealBlock as="div">
        <PhotoGrid {...props} />
      </RevealBlock>
    </div>
  ),
  // Wrapped, unlike ImageFrame: the MacBook frame is static (no motion of its
  // own), so it takes the same quiet block fade-up every other image gets rather
  // than popping in while the surrounding prose fades.
  MacbookFrame: (props) => (
    <RevealBlock as="div">
      <MacbookFrame {...props} />
    </RevealBlock>
  ),
  ProjectMeta: (props) => (
    <RevealBlock as="div">
      <ProjectMeta {...props} />
    </RevealBlock>
  ),
  Gallery: (props) => (
    <div className={PRINTS}>
      <RevealBlock as="div">
        <Gallery {...props} />
      </RevealBlock>
    </div>
  ),
  ExperienceItem: (props) => (
    <RevealBlock as="div">
      <ExperienceItem {...props} />
    </RevealBlock>
  ),
  AwardItem: (props) => (
    <RevealBlock as="div">
      <AwardItem {...props} />
    </RevealBlock>
  ),
  // Opens the About page; it carries its own reveal.
  BioCard: (props) => <BioCard {...props} />,
  ContactItem: (props) => <ContactItem {...props} />,
  img: (props) => (
    <Image src={String(props.src ?? "")} alt={props.alt ?? ""} />
  ),
  h1: (props) => <RevealBlock as="h1" className="text-h1 mt-12 mb-4" {...props} />,
  h2: (props) => <RevealBlock as="h2" className="text-h2 mt-10 mb-3" {...props} />,
  h3: (props) => <RevealBlock as="h3" className="text-h3 mt-8 mb-2" {...props} />,
  // Zoom tied to the scroll; a RevealBlock rise would fight it.
  ScrollZoomImage: on("pg-print pg-ui", ScrollZoomImage),
  // A participant's words, set as the section's largest line.
  PullQuote: (props) => (
    <div className={SAID}>
      <RevealBlock as="div">
        <PullQuote {...props} />
      </RevealBlock>
    </div>
  ),
  // Section dek — a quiet one-line summary that sits just under an h2, briefing
  // the section. Muted and body-sized so it reads as a subtitle, not a heading.
  Dek: (props) => (
    <RevealBlock
      as="p"
      className="text-body text-fg-muted measure-lede mt-0 mb-6"
      {...props}
    />
  ),
  p: (props) => <RevealBlock as="p" className="text-body my-4 measure" {...props} />,
  ul: (props) => (
    <RevealBlock as="ul" className="text-body my-4 list-dash" {...props} />
  ),
  ol: (props) => (
    <RevealBlock as="ol" className="text-body my-4 list-decimal pl-6" {...props} />
  ),
  li: (props) => <li className="my-1" {...props} />,
  blockquote: (props) => (
    <div className={SAID}>
      <RevealBlock
        as="blockquote"
        className="hairline-l text-body my-6 pl-6 text-fg-muted"
        {...props}
      />
    </div>
  ),
  a: (props) => <a className="link" {...props} />,
  // Explicit inline highlighter, if ever wanted in place of **…** for one phrase.
  Highlighter: (props) => <Highlighter {...props} />,
  hr: () => <RevealBlock as="hr" className="hairline-b my-12 border-0" />,
};

/**
 * Component set for long-form WORK documents (case studies). Identical to the
 * base, except every **bold** (`strong`) renders with the scroll-triggered
 * highlighter behind it — the same mark as the work-tile hover. Non-work pages
 * (About) keep `mdxComponents`, so a bold NAME in the endorsement stays a plain
 * <strong> and isn't marked.
 */
export const workMdxComponents: MDXComponents = {
  ...mdxComponents,
  strong: ({ children }) => <Highlighter>{children}</Highlighter>,
};
