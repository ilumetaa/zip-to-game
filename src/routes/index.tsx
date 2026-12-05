import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { SMASHDOWN_MARKUP } from "../game/markup";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SMASHDOWN - Voxel Demolition" },
      {
        name: "description",
        content:
          "Smash Wen's House to pieces in a first-person voxel demolition sandbox. Sledgehammer, shotgun, rockets, fire and TNT, right in your browser.",
      },
      { property: "og:title", content: "SMASHDOWN - Voxel Demolition" },
      {
        property: "og:description",
        content:
          "Smash Wen's House to pieces in a first-person voxel demolition sandbox. Sledgehammer, shotgun, rockets, fire and TNT, right in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

let mounted = false;

function Index() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mounted) return;
    mounted = true;
    el.innerHTML = SMASHDOWN_MARKUP;
    void import("../game/smashdown").then(({ bootSmashdown }) => {
      bootSmashdown();
    });
  }, []);

  return <div ref={containerRef} style={{ position: "fixed", inset: 0 }} />;
}
