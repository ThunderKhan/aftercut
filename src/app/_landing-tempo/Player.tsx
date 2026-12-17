"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { Maximize, Pause, Play, RotateCcw, X } from "./icons";
import { usePaused } from "./MotionProvider";
import { mediaFor, type MotionMedia } from "./films";

type Props = Readonly<{ id: string; hover?: boolean; expanded?: boolean; start?: number; reel?: boolean; hold?: boolean }>;
type PlayableMedia = MotionMedia & { video: string };

export function Player(props: Props) {
  const media = mediaFor(props.id);
  if (!media?.video) {
    return (
      <div className="player player-unavailable">
        {media?.poster && <Image className="player-still" src={media.poster} alt="" fill unoptimized sizes="(max-width: 640px) 86vw, 44vw" />}
        <p className="player-status">
          <strong>{media?.name ?? "Release study"}</strong>
          <span>{media?.poster ? "Editorial still · No clip" : "Media unavailable"}</span>
        </p>
      </div>
    );
  }
  return <Playback key={props.id} {...props} media={{ ...media, video: media.video }} />;
}

function Playback({ id, hover = false, expanded = false, start = 0, hold = false, media }: Props & { media: PlayableMedia }) {
  const paused = usePaused();
  const ref = useRef<HTMLVideoElement>(null);
  const expandTrigger = useRef<HTMLButtonElement>(null);
  const [on, setOn] = useState(false), [over, setOver] = useState(false), [playing, setPlaying] = useState(false);
  const [manual, setManual] = useState<boolean | null>(null), [time, setTime] = useState(start), [enlarge, setEnlarge] = useState(false);
  const [error, setError] = useState(false);
  const { name, video: src, poster, duration } = media;
  const active = on && !hold && !enlarge && (manual ?? ((expanded || !paused) && (!hover || over)));

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let visible = false;
    const sync = () => setOn(!document.hidden && visible);
    const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? false; sync(); }, { threshold: 0.01 });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (active) void video.play().catch(cause => { if (cause?.name !== "AbortError") setPlaying(false); });
    else video.pause();
  }, [active]);
  useEffect(() => { if (paused && !expanded) ref.current?.pause(); }, [paused, expanded]);

  function seek(value: number) {
    const video = ref.current;
    if (!video) return;
    video.currentTime = value;
    setTime(value);
  }

  function toggle() {
    const video = ref.current;
    if (!video) return;
    if (video.paused) {
      setManual(true);
      void video.play().catch(() => setError(true));
    } else {
      setManual(false);
      video.pause();
    }
  }

  return (
    <div className={"player" + (hover ? " hover-play" : "")} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}>
      <video ref={ref} aria-label={name + " silent editorial study"} poster={poster ?? undefined} src={src}
        muted loop playsInline preload="none" onLoadedMetadata={() => { if (start) seek(start); }}
        onError={() => setError(true)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={event => setTime(event.currentTarget.currentTime)} onClick={toggle} />
      {error ? <a className="player-error" href={src}>Open MP4</a> : (
        <div className="player-bar">
          <button type="button" aria-label={(playing ? "Pause " : "Play ") + name} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <input type="range" min={0} max={duration} step={0.01} value={time} aria-label={"Seek " + name}
            onChange={event => seek(+event.target.value)}
            style={{ background: "linear-gradient(to right, white " + time / duration * 100 + "%, #ffffff52 0)" }} />
          <span>0:{String(Math.floor(time)).padStart(2, "0")}</span>
          {expanded ? (
            <button type="button" aria-label={"Replay " + name} onClick={() => { seek(0); setManual(true); }}><RotateCcw /></button>
          ) : (
            <button type="button" ref={expandTrigger} aria-label={"Expand " + name} onClick={() => setEnlarge(true)}><Maximize /></button>
          )}
        </div>
      )}
      {enlarge && <Screen id={id} start={time} triggerRef={expandTrigger} close={() => setEnlarge(false)} />}
    </div>
  );
}

type ScreenProps = { id: string; close: () => void; start?: number; triggerRef?: RefObject<HTMLButtonElement | null> };

export function Screen({ id, close, start = 0, triggerRef }: ScreenProps) {
  const media = mediaFor(id);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  function dismiss() {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    const trigger = triggerRef?.current;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    close();
  }

  return (
    <dialog className="cinema" aria-label={media?.name ?? "Release study"} ref={dialogRef}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <button className="close" type="button" aria-label={id === "reel" ? "Close reel" : "Close study"} onClick={dismiss}><X /></button>
      <Player id={id} reel={id === "reel"} expanded start={start} />
    </dialog>
  );
}
