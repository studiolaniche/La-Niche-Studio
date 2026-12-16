import { useEffect, useRef, useState, useCallback } from "react";
import Player from "@vimeo/player";
import { Link } from "react-router-dom";

function formatTime(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor(n / 60) % 60;
  const s = String(n % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function Icon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "play" && <path d="M8 4 20 12 8 20Z" fill="currentColor" stroke="none" />}
    {name === "pause" && <path d="M9 5v14M15 5v14" strokeWidth="3" />}
    {(name === "volume" || name === "mute") && <><path d="M3 9h4l5-4v14l-5-4H3Z" />{name === "mute" ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />}</>}
    {name === "full" && <path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6" />}
    {name === "exit" && <path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6" />}
  </svg>;
}

function EndScreen({ recommendations, loading, onReplay, onNavigate }) {
  return (
    <section
      aria-label="Suggestions de films"
      className="absolute inset-0 z-30 flex flex-col overflow-y-auto bg-black p-4 text-white sm:p-8 lg:p-12"
    >
      <div className="mx-auto my-auto w-full max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center gap-3 sm:mb-6">
          <span aria-hidden="true" className="grid h-8 w-8 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 border-2 border-[#FFB800] p-0.5 sm:h-10 sm:w-10">
            <span className="border border-[#FFB800]" />
            <span className="border border-[#FFB800]" />
            <span className="border border-[#FFB800]" />
            <span className="border border-[#FFB800]" />
          </span>
          <h2 className="text-xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Et si on ouvrait une autre fenêtre ?
          </h2>
        </div>

        {loading ? (
          <p role="status" className="py-4 text-sm text-white/65">Recherche de films…</p>
        ) : recommendations.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {recommendations.map(film => (
              <Link
                key={film.id}
                to={`../${encodeURIComponent(film.slug)}`}
                relative="path"
                onClick={onNavigate}
                className="group min-w-0 border border-white/20 text-left transition-colors hover:border-[#FFB800] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800]"
              >
                <div className="relative aspect-video overflow-hidden bg-white/10">
                  <img
                    src={film.thumbnail}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                    onError={e => {
                      if (!e.currentTarget.src.endsWith("/miniatures/placeholder.jpg")) {
                        e.currentTarget.src = "/miniatures/placeholder.jpg";
                      }
                    }}
                  />
                  <span aria-hidden="true" className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center bg-[#FFB800] text-black sm:h-8 sm:w-8">
                    <Icon name="play" size={16} />
                  </span>
                </div>
                <div className="p-2 sm:p-3">
                  {film.reason && <p className="mb-1 text-[9px] font-bold uppercase text-[#FFB800] sm:text-xs">{film.reason}</p>}
                  <h3 className="break-words text-xs font-bold leading-tight sm:text-base">{film.titre}</h3>
                  <p className="mt-1 break-words text-[10px] leading-tight text-white/65 sm:text-xs">
                    {[film.realisateur_1, film.realisateur_2].filter(Boolean).join(" & ")}
                    {film.annee ? ` · ${film.annee}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/20 pt-4 sm:mt-8 sm:pt-5">
          <button type="button" onClick={onReplay} className="flex items-center gap-2 bg-[#FFB800] px-3 py-2 text-xs font-bold text-black hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white sm:px-5 sm:py-3 sm:text-sm">
            <Icon name="play" size={16} /> Revoir le film
          </button>
          <Link to="/catalogue" onClick={onNavigate} className="border border-white/30 px-3 py-2 text-xs font-bold hover:bg-white hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] sm:px-5 sm:py-3 sm:text-sm">
            Explorer le catalogue ↗
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function VimeoCustomPlayer({
  vimeoId, vimeoHash = "", poster, title = "Vidéo",
  recommendations = [], recommendationsLoading = false,
}) {
  const wrapper = useRef(null);
  const host = useRef(null);
  const player = useRef(null);
  const timer = useRef(null);
  const lastVolume = useRef(1);
  const dragging = useRef(false);
  const seekVersion = useRef(0);
  const pendingSeek = useRef(false);
  const queuedSeek = useRef(null);
  const seekWorker = useRef(null);
  const seekSpinner = useRef(null);
  const pointerStart = useRef(0);
  const pointerMoved = useRef(false);
  const [seeking, setSeeking] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [visible, setVisible] = useState(true);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [draft, setDraft] = useState(null);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const reveal = useCallback(() => {
    clearTimeout(timer.current);
    setVisible(true);
    if (playing && !buffering) timer.current = setTimeout(() => {
      if (!dragging.current) setVisible(false);
    }, 2800);
  }, [playing, buffering]);
  useEffect(() => { reveal(); return () => clearTimeout(timer.current); }, [reveal]);
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === wrapper.current || document.webkitFullscreenElement === wrapper.current);
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("webkitfullscreenchange", update);
    return () => { document.removeEventListener("fullscreenchange", update); document.removeEventListener("webkitfullscreenchange", update); };
  }, []);
  useEffect(() => {
    if (!started || !host.current) return;
    let alive = true;
    seekVersion.current++; pendingSeek.current = false; dragging.current = false;
    queuedSeek.current = null; seekWorker.current = null; clearTimeout(seekSpinner.current); setSeeking(false);
    setReady(false); setBuffering(true); setError(""); setPlaying(false); setTime(0); setDuration(0); setDraft(null);
    const params = new URLSearchParams({ autoplay: "1", controls: "0", muted: "0", loop: "0", dnt: "1", title: "0", byline: "0", portrait: "0", badge: "0", pip: "0" });
    if (vimeoHash) params.set("h", vimeoHash);
    const iframe = document.createElement("iframe");
    iframe.src = `https://player.vimeo.com/video/${encodeURIComponent(vimeoId)}?${params}`;
    iframe.title = title;
    iframe.allow = "autoplay; fullscreen; encrypted-media";
    iframe.allowFullscreen = true;
    iframe.className = "absolute inset-0 h-full w-full border-0";
    host.current.appendChild(iframe);
    const p = new Player(iframe);
    player.current = p;
    const on = (event, fn) => p.on(event, data => { if (alive) fn(data); });
    on("play", () => { setPlaying(true); setBuffering(false); setError(""); });
    on("pause", () => { setPlaying(false); setBuffering(false); });
    on("ended", () => {
      // Masquer immédiatement toute interface native de fin de vidéo.
      iframe.style.visibility = "hidden";
      iframe.style.pointerEvents = "none";
      if (document.fullscreenElement === iframe) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitFullscreenElement === iframe) {
        document.webkitExitFullscreen?.();
      }

      alive = false;
      clearTimeout(timeout);
      clearTimeout(timer.current);
      clearTimeout(seekSpinner.current);
      seekVersion.current++;
      queuedSeek.current = null;
      pendingSeek.current = false;
      dragging.current = false;
      setPlaying(false);
      setBuffering(false);
      setSeeking(false);
      setReady(false);
      setError("");
      setEnded(true);
      // Le nettoyage de l'effet détruit l'iframe Vimeo.
      setStarted(false);
    });
    on("bufferstart", () => setBuffering(true));
    on("bufferend", () => setBuffering(false));
    on("timeupdate", d => { if (!pendingSeek.current && !dragging.current) setTime(d.seconds); setDuration(d.duration); });
    on("volumechange", d => { setVolume(d.volume); setMuted(d.muted ?? d.volume === 0); if (d.volume > 0) lastVolume.current = d.volume; });
    on("error", () => { setBuffering(false); setError("La lecture a rencontré un problème."); });
    const timeout = setTimeout(() => { if (alive) { setBuffering(false); setError("Le lecteur met trop de temps à répondre."); } }, 15000);
    p.ready().then(async () => {
      if (!alive) return;
      clearTimeout(timeout); setReady(true); setBuffering(false); setError("");
      const results = await Promise.allSettled([p.getDuration(), p.getVolume(), p.getMuted(), p.getPaused()]);
      if (!alive) return;
      if (results[0].status === "fulfilled") setDuration(results[0].value);
      if (results[1].status === "fulfilled") setVolume(results[1].value);
      if (results[2].status === "fulfilled") setMuted(results[2].value);
      if (results[3].status === "fulfilled") setPlaying(!results[3].value);
    }).catch(() => { if (alive) { clearTimeout(timeout); setBuffering(false); setError("Impossible de charger le lecteur Vimeo."); } });
    return () => { alive = false; clearTimeout(timeout); clearTimeout(seekSpinner.current); queuedSeek.current = null; seekWorker.current = null; player.current = null; p.destroy().catch(() => {}); iframe.remove(); };
  }, [started, vimeoId, vimeoHash, title, attempt]);
  async function run(fn) {
    if (!player.current || !ready) return;
    reveal();
    try { await fn(player.current); } catch (e) { console.error("Vimeo :", e); setError("Commande indisponible. Réessayez."); }
  }
  const togglePlay = () => run(async p => { if (await p.getPaused()) { if (await p.getEnded()) await p.setCurrentTime(0); await p.play(); } else await p.pause(); });
  async function seek(value) {
    const p = player.current;
    if (!p || !ready || !duration) return;
    const target = Math.max(0, Math.min(duration, Number(value)));
    queuedSeek.current = { target, version: ++seekVersion.current };
    pendingSeek.current = true;
    setDraft(target);
    reveal();
    if (seekWorker.current === p) return;
    seekWorker.current = p;
    seekSpinner.current = setTimeout(() => setSeeking(true), 180);
    try {
      while (player.current === p && queuedSeek.current) {
        const job = queuedSeek.current;
        queuedSeek.current = null;
        try {
          const actual = await p.setCurrentTime(job.target);
          if (player.current === p && job.version === seekVersion.current) setTime(actual);
        } catch (e) {
          if (player.current === p && job.version === seekVersion.current) {
            console.error("Vimeo seek :", e);
            setError("Impossible de déplacer la lecture. Réessayez.");
          }
        }
      }
    } finally {
      if (player.current === p && seekWorker.current === p) {
        seekWorker.current = null;
        pendingSeek.current = false;
        clearTimeout(seekSpinner.current);
        setSeeking(false);
        if (!dragging.current) setDraft(null);
        reveal();
      }
    }
  }
  function pointerTime(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * duration;
  }
  const skip = amount => seek((draft ?? time) + amount);
  const toggleMute = () => run(async p => { if (muted || volume === 0) { await p.setMuted(false); if (volume === 0) await p.setVolume(lastVolume.current || 1); } else await p.setMuted(true); });
  const changeVolume = value => run(async p => { const v = Number(value); await p.setVolume(v); await p.setMuted(v === 0); });
  async function toggleFullscreen() {
    try {
      const el = wrapper.current;
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) await document.webkitExitFullscreen();
      else if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      else if (player.current) await player.current.requestFullscreen();
    } catch (e) { console.error(e); try { await player.current?.requestFullscreen(); } catch { setError("Plein écran indisponible sur ce navigateur."); } }
  }
  function replay() {
    setEnded(false);
    setReady(false);
    setTime(0);
    setDraft(null);
    setError("");
    setBuffering(true);
    setStarted(true);
    wrapper.current?.focus();
  }

  function exitFullscreenForNavigation() {
    if (document.fullscreenElement === wrapper.current) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitFullscreenElement === wrapper.current) {
      document.webkitExitFullscreen?.();
    }
  }

  function keyboard(e) {
    if (e.target !== wrapper.current || !ready || e.altKey || e.ctrlKey || e.metaKey) return;
    const actions = { " ": togglePlay, ArrowLeft: () => skip(-10), ArrowRight: () => skip(10), f: toggleFullscreen, m: toggleMute };
    const action = actions[e.key]; if (action) { e.preventDefault(); action(); }
  }
  const position = draft ?? time;
  const percent = duration ? Math.min(100, position / duration * 100) : 0;
  const button = "flex h-10 min-w-9 shrink-0 items-center justify-center px-1 text-white hover:text-[#FFB800] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] disabled:opacity-40";
  return (
    <div ref={wrapper} tabIndex={0} role="region" aria-label={`Lecteur : ${title}`} onKeyDown={e => { reveal(); keyboard(e); }} onPointerMove={reveal} onPointerDown={reveal} onFocus={reveal} className={`relative aspect-video w-full overflow-hidden bg-black outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] ${fullscreen ? "h-full" : ended ? "min-h-[320px] sm:min-h-[380px] md:min-h-0" : ""}`}>
      {ended ? (
        <EndScreen
          recommendations={recommendations}
          loading={recommendationsLoading}
          onReplay={replay}
          onNavigate={exitFullscreenForNavigation}
        />
      ) : !started ? <button type="button" aria-label={`Regarder ${title}`} onClick={() => { setStarted(true); setBuffering(true); wrapper.current?.focus(); }} className="group absolute inset-0 flex h-full w-full items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#FFB800]">
        {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <span className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-black/20" />
        <span className="relative flex h-14 w-14 items-center justify-center bg-[#FFB800] text-black transition-colors group-hover:bg-white sm:h-20 sm:w-20"><Icon name="play" size={32} /></span>
      </button> : <>
        <div ref={host} className="absolute inset-0" />
        <button type="button" tabIndex={-1} aria-label={playing ? "Pause" : "Lire"} onClick={() => { if (playing && !visible) reveal(); else togglePlay(); }} className={`absolute inset-0 z-10 flex items-center justify-center ${playing && !visible ? "cursor-none" : "cursor-pointer"}`}>
          {!playing && ready && !buffering && !error && <span className="flex h-14 w-14 items-center justify-center bg-[#FFB800] text-black sm:h-20 sm:w-20"><Icon name="play" size={32} /></span>}
        </button>
        {(buffering || seeking) && !error && <div role="status" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20"><svg viewBox="0 0 80 80" className="h-16 w-16 motion-reduce:hidden" fill="none" stroke="#FFB800" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 18H60V62H20Z" />
              <path d="M20 18L40 18V62L20 62Z M20 40H40">
                <animate attributeName="d" values="M20 18L40 18V62L20 62Z M20 40H40;M20 18L7 24V56L20 62Z M20 40H7;M20 18L40 18V62L20 62Z M20 40H40" dur="0.85s" repeatCount="indefinite" />
              </path>
              <path d="M60 18L40 18V62L60 62Z M60 40H40">
                <animate attributeName="d" values="M60 18L40 18V62L60 62Z M60 40H40;M60 18L73 24V56L60 62Z M60 40H73;M60 18L40 18V62L60 62Z M60 40H40" dur="0.85s" repeatCount="indefinite" />
              </path>
            </svg><svg viewBox="0 0 80 80" className="hidden h-16 w-16 motion-reduce:block" fill="none" stroke="#FFB800" strokeWidth="2.5" aria-hidden="true"><path d="M20 18H60V62H20Z M40 18V62 M20 40H60" /></svg><span className="sr-only">Chargement du film</span></div>}
        {error && <div role="status" className="absolute inset-x-3 top-3 z-40 flex flex-wrap items-center justify-between gap-2 bg-black/90 p-3 text-xs text-white"><span>{error}</span><button type="button" className="bg-[#FFB800] px-3 py-2 font-bold text-black" onClick={() => { if (!ready) setAttempt(n => n + 1); else { setError(""); togglePlay(); } }}>Réessayer</button></div>}
        <div onKeyDown={reveal} className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-1 pt-6 transition-opacity duration-200 sm:px-5 sm:pb-3 ${visible || !playing || buffering || seeking ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <input type="range" min={0} max={duration || 1} step={0.1} value={position} disabled={!ready || !duration} aria-label="Position de lecture" aria-valuetext={formatTime(position)} onPointerDown={e => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; pointerStart.current = e.clientX; pointerMoved.current = false; seek(pointerTime(e)); }} onPointerMove={e => { if (dragging.current && (pointerMoved.current || Math.abs(e.clientX - pointerStart.current) > 3)) { pointerMoved.current = true; setDraft(pointerTime(e)); } }} onChange={e => { if (!dragging.current) seek(e.target.value); }} onPointerUp={e => { if (!dragging.current) return; dragging.current = false; if (pointerMoved.current) seek(pointerTime(e)); else { if (!pendingSeek.current) setDraft(null); reveal(); } }} onPointerCancel={() => { dragging.current = false; if (!pendingSeek.current) setDraft(null); reveal(); }} onLostPointerCapture={() => { if (dragging.current) { dragging.current = false; if (!pendingSeek.current) setDraft(null); reveal(); } }} className="block h-5 w-full touch-none cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,#FFB800_var(--progress),#ffffff55_var(--progress))] [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#FFB800] [&::-moz-range-track]:h-1 [&::-moz-range-track]:bg-white/30 [&::-moz-range-progress]:h-1 [&::-moz-range-progress]:bg-[#FFB800] [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-[#FFB800]" style={{ "--progress": `${percent}%` }} />
          <div className="flex items-center gap-1 sm:gap-3">
            <button type="button" disabled={!ready} className={button} onClick={togglePlay} aria-label={playing ? "Pause" : "Lire"}><Icon name={playing ? "pause" : "play"}/></button>
            <button type="button" disabled={!ready} className={`${button} text-xs`} onClick={() => skip(-10)} aria-label="Reculer de 10 secondes">−10</button>
            <button type="button" disabled={!ready} className={`${button} text-xs`} onClick={() => skip(10)} aria-label="Avancer de 10 secondes">+10</button>
            <span className="whitespace-nowrap text-[10px] tabular-nums text-white/85 sm:text-xs">{formatTime(position)} / {formatTime(duration)}</span>
            <div className="flex-1" />
            <button type="button" disabled={!ready} className={button} onClick={toggleMute} aria-label={muted ? "Activer le son" : "Couper le son"}><Icon name={muted || volume === 0 ? "mute" : "volume"}/></button>
            <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={e => changeVolume(e.target.value)} disabled={!ready} aria-label="Volume" className="hidden w-20 accent-[#FFB800] md:block" />
            <button type="button" disabled={!ready} className={button} onClick={toggleFullscreen} aria-label={fullscreen ? "Quitter le plein écran" : "Plein écran"}><Icon name={fullscreen ? "exit" : "full"}/></button>
          </div>
        </div>
      </>}
    </div>
  );
}
