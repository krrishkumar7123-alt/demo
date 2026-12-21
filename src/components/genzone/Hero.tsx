import {
  DEFAULT_HERO_SCROLL3D_CONFIG,
  Scroll3D,
  Scroll3DStage,
  Scroll3DTrack,
  useOptionalScroll3D,
} from "@/components/genzone/Scroll3D";
import { Scene1Hero } from "@/components/genzone/scene1/Scene1Hero";

function HeroInner({
  ready,
  overlayOpen = false,
}: {
  ready: boolean;
  overlayOpen?: boolean | undefined;
}) {
  return (
    <Scroll3DTrack id="home" className="relative z-20">
      <Scroll3DStage ariaLabel="Hero">
        <Scene1Hero ready={ready} overlayOpen={overlayOpen} />
      </Scroll3DStage>
    </Scroll3DTrack>
  );
}

export function Hero({
  ready,
  overlayOpen = false,
}: {
  ready: boolean;
  overlayOpen?: boolean | undefined;
}) {
  const existingCtx = useOptionalScroll3D();
  if (existingCtx) {
    return <HeroInner ready={ready} overlayOpen={overlayOpen} />;
  }
  return (
    <Scroll3D config={DEFAULT_HERO_SCROLL3D_CONFIG} ready={ready}>
      <HeroInner ready={ready} overlayOpen={overlayOpen} />
    </Scroll3D>
  );
}
