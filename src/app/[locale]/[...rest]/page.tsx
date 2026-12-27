import { notFound } from "next/navigation";

// Catches every address no other page matches, so the 404 page keeps the site's
// navigation and language. Without it Next shows its own plain 404.
export default function UnknownPage() {
  notFound();
}
