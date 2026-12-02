import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import type { AudioClip } from "@/content/types";
import { Button } from "@/ui/components/ui/button";
import { t } from "@/strings";

type Props = { cue: AudioClip; models?: never; speaking?: boolean } | { models: AudioClip[]; cue?: never; speaking?: never };

export function PracticeAudio({ cue, models, speaking }: Props) {
  const ref = useRef<HTMLAudioElement>(null);
  const [revealed, setRevealed] = useState(false);
  const modelButton = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const player = ref.current;
    return () => player?.pause();
  }, []);
  function play(clip: AudioClip) {
    const player = ref.current;
    if (!player) return;
    setFailed(false);
    player.src = clip.src;
    void player.play().catch((error: unknown) => {
      if (player === ref.current && !(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    });
  }
  if (speaking) return <section className="practice-audio speaking-practice">
    <audio ref={ref} preload="none" />
    {revealed && <p lang="en" className="speaking-example">{cue.text}</p>}
    <div>
      <Button ref={modelButton} type="button" variant="outline" aria-expanded={revealed} onClick={() => {
        setRevealed(true);
        play(cue);
      }}>
        <Volume2 size={18} aria-hidden="true" />{revealed ? t.hearModelAgain : t.hearModel}
      </Button>
      {revealed && <Button type="button" variant="outline" onClick={() => {
        ref.current?.pause();
        setFailed(false);
        setRevealed(false);
        modelButton.current?.focus();
      }}>{t.retrySpeaking}</Button>}
    </div>
    {failed && <p role="status">{t.audioError}</p>}
  </section>;
  return <section className="practice-audio">
    <audio ref={ref} preload="none" />
    {models && <h2>{t.modelAudio}</h2>}
    <div>{(models ?? [cue]).map((clip) => <Button key={clip.src} type="button" variant="outline" onClick={() => play(clip)}>
      <Volume2 size={18} aria-hidden="true" />{cue ? t.listenToCue : <span lang="en">{clip.text}</span>}
    </Button>)}</div>
    {cue && <details><summary>{t.readCue}</summary><p lang="en">{cue.text}</p></details>}
    {failed && <p role="status">{t.audioError}</p>}
  </section>;
}
