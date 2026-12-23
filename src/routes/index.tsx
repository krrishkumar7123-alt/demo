import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Intro } from "@/components/genzone/Intro";
import { Nav } from "@/components/genzone/Nav";
import { Hero } from "@/components/genzone/Hero";
import { mergeHeroScroll3DConfig, Scroll3D, Scroll3DEmerge } from "@/components/genzone/Scroll3D";
import { About, Events, Gallery, Panel } from "@/components/genzone/Sections";
import { Scene2Section } from "@/components/genzone/scene2/Scene2Section";
import { NewspaperSection } from "@/components/newspaper/NewspaperSection";
import { normalizeEventRow, type NewspaperEvent } from "@/components/newspaper/types";
import { supabase } from "@/lib/supabase";
import { Feedback, Footer } from "@/components/genzone/Feedback";
import { SiteConfigProvider, useSiteConfig } from "@/lib/config-context";

export const SCENE2_ENABLED = true;
export const EVENTS_NEWSPAPER_ENABLED = true;

export const Route = createFileRoute("/")({
  loader: async (): Promise<{ initialEvents: NewspaperEvent[] }> => {
    try {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        return {
          initialEvents: data.map((r) => normalizeEventRow(r as Record<string, unknown>)),
        };
      }
    } catch {
      // Safe fallback to client fetch
    }
    return { initialEvents: [] };
  },
  head: () => ({
    meta: [
      { title: "GenZone — Not Another Club" },
      {
        name: "description",
        content:
          "GenZone is a college creative and technical club where creativity gets louder and ideas get bolder.",
      },
      { property: "og:title", content: "GenZone — Not Another Club" },
      {
        property: "og:description",
        content:
          "Where creativity gets louder, ideas get bolder, and possibilities have no limits.",
      },
    ],
  }),
  component: Index,
});

function HomeHeroWithAbout({ ready, overlayOpen }: { ready: boolean; overlayOpen: boolean }) {
  const siteConfig = useSiteConfig();
  const scroll3dConfig = mergeHeroScroll3DConfig(siteConfig["hero.scroll3d"]);

  return (
    <Scroll3D config={scroll3dConfig} ready={ready}>
      <Hero ready={ready} overlayOpen={overlayOpen} />
      {SCENE2_ENABLED ? (
        <Scene2Section />
      ) : (
        <Scroll3DEmerge>
          <About />
        </Scroll3DEmerge>
      )}
    </Scroll3D>
  );
}

function Index() {
  const { initialEvents } = Route.useLoaderData();
  const [ready, setReady] = useState(false);
  const [cardOverlayOpen, setCardOverlayOpen] = useState(false);
  return (
    <SiteConfigProvider>
      <div className="grain">
        <Intro onDone={() => setReady(true)} />
        <Nav />
        <main>
          <HomeHeroWithAbout ready={ready} overlayOpen={cardOverlayOpen} />
          <div className="relative z-30 bg-background">
            {EVENTS_NEWSPAPER_ENABLED ? (
              <NewspaperSection initialEvents={initialEvents} />
            ) : (
              <Events />
            )}
            <Gallery />
            <Panel onOverlayOpenChange={setCardOverlayOpen} />
            <Feedback />
          </div>
        </main>
        <div className="relative z-30 bg-background">
          <Footer />
        </div>
      </div>
    </SiteConfigProvider>
  );
}
