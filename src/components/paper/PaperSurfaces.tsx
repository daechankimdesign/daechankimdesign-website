"use client";

import { useEffect } from "react";
import { paintSurfaces } from "./surface";

/** Paints the paper and mat textures once the page is idle. Renders nothing. */
export function PaperSurfaces() {
  useEffect(paintSurfaces, []);
  return null;
}
