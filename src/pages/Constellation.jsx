import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3 } from "three";
import { supabase } from "../lib/supabaseClient";

const ForceGraph3D = lazy(() => import("react-force-graph-3d"));
const TOPIC = "lbv-constellation";
const REFRESH_MS = 30000;
const PALETTE = {
  film: { color: "#FFB800", label: "Films" },
  realisation: { color: "#0096FF", label: "Réalisation" },
  interpretation: { color: "#00C49A", label: "Interprétation" },
  production: { color: "#FF0054", label: "Production" },
  technique: { color: "#C83CB9", label: "Autres métiers" },
};
const ROLE_LABELS = {
  realisation: "Réalisation",
  interpretation: "Interprétation",
  scenario: "Scénario",
  production: "Production",
  image: "Image",
  son: "Son",
  montage: "Montage",
  musique: "Musique",
  etalonnage: "Étalonnage",
  animation: "Animation",
  decors: "Décors",
  costumes: "Costumes",
  maquillage: "Maquillage",
  effets_visuels: "Effets visuels",
};

function normalize(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/\s+/g, " ");
}
function roleLabel(role) {
  return Object.prototype.hasOwnProperty.call(ROLE_LABELS, role)
    ? ROLE_LABELS[role]
    : String(role || "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
}
function category(role) {
  return ["realisation", "interpretation", "production"].includes(role) ? role : "technique";
}
function escapeHtml(text) {
  return String(text || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

async function paginated(query, signal) {
  const rows = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    if (signal.aborted) throw new DOMException("Abandon", "AbortError");
    const { data, error } = await query().range(offset, offset + pageSize - 1).abortSignal(signal);
    if (error) throw error;
    if (signal.aborted) throw new DOMException("Abandon", "AbortError");
    rows.push(...(data || []));
    if ((data || []).length < pageSize) return rows;
  }
}

async function fetchSnapshot(signal) {
  const [films, credits] = await Promise.all([
    paginated(() => supabase.from("films")
      .select("id, titre, slug, annee, miniature_url, genre, created_at")
      .eq("is_published", true).order("id"), signal),
    paginated(() => supabase.from("film_credits")
      .select("id, film_id, person_id, role, position, people(id, name), films!inner(is_published)")
      .eq("films.is_published", true).order("id"), signal),
  ]);
  return { films, credits };
}

// Les données de la figure ne proviennent que du catalogue publié.
// Une connexion film/personne peut contenir plusieurs fonctions.
// Les liens profonds utilisent l'UUID du générique, jamais le nom affiché.
function resolvePersonLink(network, value) {
  const id=String(value||"").trim().toLowerCase();
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return null;
  return network.nodes.find(node=>node.type==="personne" && String(node.dbId).toLowerCase()===id)||null;
}

function buildNetwork(snapshot, roleFilter = "") {
  const films = new Map((snapshot?.films || []).map(film => [film.id, film]));
  const people = new Map();
  const pairs = new Map();
  const connectedFilms = new Set();

  for (const credit of snapshot?.credits || []) {
    if (!films.has(credit.film_id) || !credit.person_id || !credit.people?.name || !credit.role) continue;
    if (roleFilter && credit.role !== roleFilter) continue;
    const filmId = `film:${credit.film_id}`;
    const personId = `personne:${credit.person_id}`;
    const key = `${filmId}|${personId}`;
    connectedFilms.add(credit.film_id);
    if (!people.has(personId)) {
      people.set(personId, {
        id: personId, dbId: credit.person_id, name: credit.people.name,
        type: "personne", roles: new Set(), films: new Set(), categories: new Map(),
      });
    }
    const person = people.get(personId);
    person.roles.add(credit.role);
    person.films.add(filmId);
    const group = category(credit.role);
    person.categories.set(group, (person.categories.get(group) || 0) + 1);
    if (!pairs.has(key)) pairs.set(key, { id: key, source: filmId, target: personId, roles: new Set(), position: Number(credit.position) || 0 });
    const pair = pairs.get(key);
    pair.roles.add(credit.role);
    pair.position = Math.min(pair.position, Number(credit.position) || 0);
  }

  const links = [...pairs.values()].map(link => ({ ...link, roles: [...link.roles].sort() }));
  const counts = new Map();
  for (const link of links) counts.set(link.source, (counts.get(link.source) || 0) + 1);
  const nodes = [];
  for (const film of films.values()) {
    if (roleFilter && !connectedFilms.has(film.id)) continue;
    const id = `film:${film.id}`;
    nodes.push({
      id, dbId: film.id, type: "film", name: film.titre || "Film sans titre",
      slug: film.slug, year: film.annee, genre: film.genre, createdAt: film.created_at,
      image: film.miniature_url, group: "film",
      color: PALETTE.film.color, degree: counts.get(id) || 0, roles: [],
    });
  }
  for (const person of people.values()) {
    const group = [...person.categories.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    nodes.push({
      id: person.id, dbId: person.dbId, type: person.type, name: person.name,
      roles: [...person.roles].sort(), group, color: PALETTE[group].color,
      degree: person.films.size,
    });
  }
  return { nodes, links };
}

// Une personne peut appartenir à plusieurs constellations : elle reste
// un seul nœud, et on ne choisit pas arbitrairement l'un de ses films.
function filmsByPerson(network) {
  const result = new Map();
  for (const link of network.links) {
    if (!result.has(link.target)) result.set(link.target, []);
    result.get(link.target).push(link.source);
  }
  return result;
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x-a.x)*dx + (p.y-a.y)*dy) / length)) : 0;
  return Math.hypot(p.x - (a.x + t*dx), p.y - (a.y + t*dy));
}

function convexHull(points) {
  if (points.length <= 1) return points;
  const sorted = [...points].sort((a,b) => a.x-b.x || a.y-b.y);
  const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);
  const half = list => {
    const hull = [];
    for (const p of list) {
      while (hull.length >= 2 && cross(hull[hull.length-2], hull[hull.length-1], p) <= 0) hull.pop();
      hull.push(p);
    }
    return hull;
  };
  const lower = half(sorted), upper = half([...sorted].reverse());
  return lower.slice(0,-1).concat(upper.slice(0,-1));
}

function distanceToHull(point, hull) {
  if (!hull.length) return Infinity;
  if (hull.length === 1) return Math.hypot(point.x-hull[0].x, point.y-hull[0].y);
  let inside = false, distance = Infinity;
  for (let i=0, j=hull.length-1; i<hull.length; j=i++) {
    const a=hull[j], b=hull[i];
    distance = Math.min(distance, distanceToSegment(point,a,b));
    if ((a.y > point.y) !== (b.y > point.y) &&
      point.x < (b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x) {
      inside = !inside;
    }
  }
  return hull.length >= 3 && inside ? 0 : distance;
}

// Zone cliquable 2D projetée autour du film et de ses participants exclusifs.
// Les participants partagés ne gonflent pas l'enveloppe d'un autre nuage.
function pickCloud(point, clusters) {
  const candidates = clusters.map(cluster => ({
    id: cluster.id,
    centerDistance: Math.hypot(point.x-cluster.center.x, point.y-cluster.center.y),
    distance: distanceToHull(point, convexHull([cluster.center, ...cluster.members])),
  })).filter(item => item.distance <= 19)
    .sort((a,b) => a.distance-b.distance || a.centerDistance-b.centerDistance);
  if (!candidates.length) return null;
  const [first, second] = candidates;
  // Deux enveloppes superposées : mieux vaut laisser choisir un point
  // ou un lien précis plutôt que sélectionner le mauvais film.
  if (second && Math.abs(first.distance-second.distance) < 6
      && Math.abs(first.centerDistance-second.centerDistance) < 15) return null;
  return first.id;
}

function useLiveNetwork() {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const refreshRef = useRef(() => {});

  useEffect(() => {
    let alive = true;
    let active = false;
    let queued = false;
    let debounce = null;
    let lastStarted = 0;
    let previous = "";
    let controller = null;
    let channel = null;

    // Un message Realtime est une simple demande de rafraîchissement.
    // Aucun contenu du message ne devient un nœud ou une connexion.
    async function refresh() {
      if (!alive || document.hidden) return;
      if (active) { queued = true; return; }
      const elapsed = Date.now() - lastStarted;
      if (elapsed < 2500) {
        clearTimeout(debounce);
        debounce = setTimeout(refresh, 2500 - elapsed);
        return;
      }
      active = true;
      lastStarted = Date.now();
      controller = new AbortController();
      const request = controller;
      const timeout = setTimeout(() => request.abort(), 20000);
      setRefreshing(true);
      try {
        const data = await fetchSnapshot(request.signal);
        if (!alive) return;
        const fingerprint = JSON.stringify(data);
        if (fingerprint !== previous) {
          previous = fingerprint;
          setSnapshot(data);
        }
        setError("");
      } catch (e) {
        request.abort();
        if (alive) setError("Impossible d’actualiser le réseau pour le moment.");
        console.error("Constellation :", e);
      } finally {
        clearTimeout(timeout);
        active = false;
        if (alive) {
          setRefreshing(false);
          if (queued) {
            queued = false;
            schedule();
          }
        }
      }
    }

    function schedule() {
      if (!alive || document.hidden) return;
      clearTimeout(debounce);
      debounce = setTimeout(refresh, 450);
    }

    refreshRef.current = refresh;
    refresh();
    // Public : seuls des signaux vides sont diffusés, pas les données des films.
    try {
      channel = supabase.channel(TOPIC, { config: { private: false } })
        .on("broadcast", { event: "refresh" }, schedule)
        .subscribe(status => {
          if (!alive) return;
          setConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") schedule();
        });
    } catch (e) {
      console.warn("Constellation : diffusion directe indisponible.", e);
    }

    const interval = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      alive = false;
      refreshRef.current = () => {};
      clearTimeout(debounce);
      clearInterval(interval);
      controller?.abort();
      document.removeEventListener("visibilitychange", schedule);
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return { snapshot, error, connected, refreshing, refresh: () => refreshRef.current() };
}

function useGraphSize(enabled) {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const update = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, size];
}

function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class GraphBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error("Constellation 3D :", error); }
  render() {
    if (this.state.failed) return <GraphFallback onList={this.props.onList} />;
    return this.props.children;
  }
}

function GraphFallback({ onList }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#08090b] p-6 text-center">
      <p className="max-w-sm text-sm text-white/65">La visualisation 3D n’est pas disponible sur cet appareil.</p>
      <button type="button" onClick={onList} className="border border-white/40 px-4 py-2 text-sm font-bold hover:bg-white hover:text-black">
        Explorer le réseau en liste
      </button>
    </div>
  );
}

// Disques lisses et halo très discret, dans la même grammaire que la carte mobile.
function celestialDiscAlpha(x,y) {
  const r=Math.hypot(x,y);
  return Math.max(0,Math.min(1,(1-r)/0.10));
}
function celestialHaloAlpha(x,y) {
  const r=Math.hypot(x,y);
  return Math.exp(-r*r*5.7)*Math.max(0,1-r*r)**2;
}
function celestialRingAlpha(x,y) {
  const r=Math.hypot(x,y);
  return Math.max(0,1-Math.abs(r-0.87)/0.065);
}

function useLightTexture(profile, enabled = true) {
  const [texture, setTexture] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const canvas = document.createElement("canvas");
    const size = 256;
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) return;
    const image = context.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - size / 2) / (size / 2);
        const dy = (y + 0.5 - size / 2) / (size / 2);
        const alpha = profile(dx, dy);
        const i = (y * size + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
        image.data[i + 3] = Math.round(alpha * 255);
      }
    }
    context.putImageData(image, 0, 0);
    const map = new CanvasTexture(canvas);
    setTexture(map);
    return () => map.dispose();
  }, [profile, enabled]);
  return texture;
}

// Fond lointain, sans aucun nœud décoratif ajouté aux données.
// Le panorama tourne naturellement avec le regard, sans clic ni collision.
function spaceRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Deux couches de poussière à de vraies profondeurs dans la scène.
// Ne font pas partie du graphe, ne créent aucun film ni connexion et ne capturent aucun clic.
const DUST_VERTEX = `
  attribute float aSize;
  attribute float aBrightness;
  uniform float pixelRatio;
  varying float vAlpha;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position,1.0);
    float depth = -viewPosition.z;
    float nearFade = smoothstep(25.0,90.0,depth);
    float farFade = 1.0 - smoothstep(850.0,1500.0,depth);
    vAlpha = aBrightness * nearFade * farFade;
    float perspective = clamp(240.0 / max(1.0,depth),0.6,1.95);
    gl_PointSize = clamp(aSize*perspective,0.65,3.8)*pixelRatio;
    gl_Position = projectionMatrix * viewPosition;
  }
`;
const DUST_FRAGMENT = `
  uniform vec3 tint;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord*2.0-1.0);
    float fog = exp(-r*r*3.5) * (1.0-smoothstep(0.55,1.0,r));
    gl_FragColor = vec4(tint,vAlpha*fog);
    #include <colorspace_fragment>
  }
`;
function dustData(count, near, far, seed, brightness) {
  const random = spaceRandom(seed);
  const position = new Float32Array(count*3);
  const sizes = new Float32Array(count);
  const light = new Float32Array(count);
  for (let i=0;i<count;i++) {
    // Répartition volumique uniforme, sans couronne artificielle.
    const u = random()*2-1;
    const angle = random()*Math.PI*2;
    const r = Math.cbrt(near**3+random()*(far**3-near**3));
    const ring = Math.sqrt(1-u*u);
    position[i*3] = r*ring*Math.cos(angle);
    position[i*3+1] = r*u;
    position[i*3+2] = r*ring*Math.sin(angle);
    sizes[i] = 0.9+Math.pow(random(),2)*1.6;
    light[i] = brightness*(0.25+Math.pow(random(),1.7)*0.75);
  }
  return {position,sizes,light};
}
function createDustLayer({count, near, far, seed, brightness, tint}) {
  const data = dustData(count,near,far,seed,brightness);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(data.position,3));
  geometry.setAttribute("aSize",new Float32BufferAttribute(data.sizes,1));
  geometry.setAttribute("aBrightness",new Float32BufferAttribute(data.light,1));
  const material = new ShaderMaterial({
    uniforms:{pixelRatio:{value:1},tint:{value:new Color(tint)}},
    vertexShader:DUST_VERTEX,fragmentShader:DUST_FRAGMENT,
    transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
  });
  const points = new Points(geometry,material);
  points.name = "LBV ambient dust";
  points.renderOrder = -20;
  points.frustumCulled = false;
  points.raycast = () => {};
  points.onBeforeRender = renderer => {
    material.uniforms.pixelRatio.value = Math.min(2,renderer.getPixelRatio());
  };
  return points;
}

// Atlas céleste — texture monochrome, calculée une seule fois.
// Aucun objet graphique décoratif ne fait partie du réseau ou de son hit-test.
const ATLAS_ROTATION_SECONDS = 600;

function createAtlasTexture() {
  const size = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Noir charbon et grain argentique fixe : pas de bruit animé ni de clignotement.
  const random = spaceRandom(25369);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = (y / size - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size - 0.5) * 2;
      const grain = (random() + random() + random() - 1.5) * 5.2;
      const softLight = 1.9 * Math.exp(-4.3 * (u*u + v*v));
      const tone = 8.5 + softLight + grain;
      const i = (y * size + x) * 4;
      image.data[i] = tone;
      image.data[i + 1] = tone + 0.6;
      image.data[i + 2] = tone + 1.4;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const px = n => (n + 1) * size / 2;

  // Deux familles de courbes de projection. Pas de cercle autour des films,
  // ni de coordonnées fictives attribuées aux personnes.
  const parallel = (t, offset) => ({
    x: t,
    y: offset + 0.30 * t*t - 0.15 * t * (1 - 0.2 * offset),
  });
  const meridian = (t, offset) => ({
    x: offset - 0.30 * t*t + 0.19 * t * (1 + 0.18 * offset),
    y: t,
  });

  function trace(curve, offset, major) {
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const t = -1.55 + 3.10 * i / 180;
      const p = curve(t, offset);
      if (i === 0) ctx.moveTo(px(p.x), px(p.y));
      else ctx.lineTo(px(p.x), px(p.y));
    }
    ctx.lineWidth = major ? 1.2 : 0.85;
    ctx.strokeStyle = major ? "rgba(199,207,214,0.17)" : "rgba(199,207,214,0.065)";
    ctx.stroke();
    if (!major) return;

    // Graduations perpendiculaires au tracé, peu nombreuses et sans labels.
    for (let i = -5; i <= 5; i++) {
      const t = i * 0.23 + 0.035;
      const p = curve(t, offset);
      const next = curve(t + 0.002, offset);
      const dx = next.x - p.x, dy = next.y - p.y;
      const length = Math.hypot(dx, dy) || 1;
      const tick = i % 2 === 0 ? 5 : 3;
      const nx = -dy / length * tick, ny = dx / length * tick;
      ctx.beginPath();
      ctx.moveTo(px(p.x) - nx, px(p.y) - ny);
      ctx.lineTo(px(p.x) + nx, px(p.y) + ny);
      ctx.strokeStyle = "rgba(205,211,217,0.18)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  [-0.98, -0.61, -0.24, 0.13, 0.50, 0.87, 1.24].forEach((offset, i) => {
    trace(parallel, offset, i % 2 === 0);
  });
  [-1.12, -0.69, -0.26, 0.17, 0.60, 1.03, 1.46].forEach((offset, i) => {
    trace(meridian, offset, i % 2 === 1);
  });

  // Quelques poussières photographiques lointaines. Elles restent
  // monochromes et beaucoup plus petites que les vrais nœuds de données.
  for (let i = 0; i < 135; i++) {
    const x = random() * size, y = random() * size;
    const r = 0.30 + Math.pow(random(), 3) * 0.85;
    const alpha = 0.085 + Math.pow(random(), 2) * 0.17;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(218,222,225,${alpha})`;
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const ATLAS_VERTEX = `
  varying vec2 vAtlasUv;
  void main() {
    vAtlasUv = uv;
    // Quad plein écran indépendant de l'orbite et du zoom du réseau.
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;
const ATLAS_FRAGMENT = `
  uniform sampler2D atlasMap;
  uniform vec2 atlasScale;
  uniform float atlasAngle;
  varying vec2 vAtlasUv;
  void main() {
    vec2 p = (vAtlasUv - vec2(0.5)) * atlasScale;
    float c = cos(atlasAngle);
    float s = sin(atlasAngle);
    vec2 sampleUv = mat2(c, s, -s, c) * p + vec2(0.5);
    gl_FragColor = texture2D(atlasMap, sampleUv);
    #include <colorspace_fragment>
  }
`;

function createAtlasBackdrop(clock) {
  const texture = createAtlasTexture();
  if (!texture) return null;
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    uniforms: {
      atlasMap: { value: texture },
      atlasScale: { value: new Vector2(0.84, 0.42) },
      atlasAngle: { value: 0.17 },
    },
    vertexShader: ATLAS_VERTEX,
    fragmentShader: ATLAS_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: false,
  });
  const plane = new Mesh(geometry, material);
  plane.name = "LBV atlas celestial backdrop";
  // Dessiné sous tous les nœuds et liens, jamais soumis au clipping du layout.
  plane.renderOrder = -1000;
  plane.frustumCulled = false;
  plane.raycast = () => {};
  const viewport = new Vector2();
  plane.onBeforeRender = renderer => {
    renderer.getSize(viewport);
    const diagonal = Math.hypot(viewport.x, viewport.y) || 1;
    // Une marge circulaire garantit qu'aucun bord de texture n'apparaît,
    // même en plein écran ou lorsque le panneau Explorer change la largeur.
    material.uniforms.atlasScale.value.set(
      0.94 * viewport.x / diagonal,
      0.94 * viewport.y / diagonal
    );
    const elapsed = readMotionClock(clock, performance.now());
    material.uniforms.atlasAngle.value =
      0.17 + (elapsed / 1000 / ATLAS_ROTATION_SECONDS) * Math.PI * 2;
  };
  return {
    plane,
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}

function networkFrame(nodes, fov, aspect, padding=1.00) {
  const finite = nodes.filter(node => [node.x,node.y,node.z].every(Number.isFinite));
  if (!finite.length) return null;
  let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
  for (const n of finite) {
    minX=Math.min(minX,n.x); minY=Math.min(minY,n.y); minZ=Math.min(minZ,n.z);
    maxX=Math.max(maxX,n.x); maxY=Math.max(maxY,n.y); maxZ=Math.max(maxZ,n.z);
  }
  const center = {x:(minX+maxX)/2,y:(minY+maxY)/2,z:(minZ+maxZ)/2};
  let radius = 0;
  for (const n of finite) radius=Math.max(radius,Math.hypot(n.x-center.x,n.y-center.y,n.z-center.z));
  const vertical = Math.min(85, Math.max(12,Number(fov)||50))*Math.PI/360;
  const horizontal = Math.atan(Math.tan(vertical)*Math.max(0.25,Number(aspect)||1));
  // Garder les étoiles cadrées pendant une orbite complète et laisser de l'air aux halos.
  const halfAngle=Math.min(vertical,horizontal)*0.94;
  return {center,distance:Math.max(92,(radius+9)*padding/Math.sin(halfAngle))};
}
function frameNetwork(graph,nodes,size,duration,padding=1.00) {
  if(!graph)return false;
  const camera=graph.camera();
  const controls=graph.controls();
  if(!camera?.position)return false;
  const fov=camera.getEffectiveFOV?.() || camera.fov;
  const aspect=size.width>0&&size.height>0?size.width/size.height:camera.aspect;
  const fit=networkFrame(nodes,fov,aspect,padding);
  if(!fit)return false;
  const direction=new Vector3().copy(camera.position).sub(controls?.target||new Vector3());
  if(direction.lengthSq()<0.0001)direction.set(0,0,1);
  direction.normalize().multiplyScalar(fit.distance);
  graph.cameraPosition({
    x:fit.center.x+direction.x,y:fit.center.y+direction.y,z:fit.center.z+direction.z
  },fit.center,duration);
  return true;
}

// Environ 3,27 degrés par seconde : perceptible, mais sans effet manège.
const DRIFT_PERIOD_SECONDS = 155;
const DRIFT_IDLE_MS = 1800;
const DRIFT_RAMP_MS = 1200;
const DRIFT_SWAY_PERIOD_MS = 29000;
const DRIFT_SWAY_AMPLITUDE = 0.075; // ±4,3 degrés de tangage.

function orbitAngle(deltaMs) {
  // Limiter les grands sauts après une suspension d'onglet.
  return Math.PI * 2 * Math.max(0, Math.min(80, deltaMs)) / (DRIFT_PERIOD_SECONDS * 1000);
}

// Orbite autour de la cible d'OrbitControls, indépendante de la fréquence d'écran.
// Le layout et les positions de données ne sont jamais modifiés.
function useCameraDrift(graph, enabled, blocked) {
  const pauseUntil = useRef(0);
  const dragging = useRef(false);
  // Horloge de dérive : la phase reste stable lors des pauses et reprises.
  const driftClock = useRef(0);
  const hold = useCallback((delay = DRIFT_IDLE_MS) => {
    pauseUntil.current = Math.max(pauseUntil.current, performance.now() + delay);
  }, []);

  useEffect(() => {
    if (!graph) return;
    const controls = graph.controls();
    if (!controls) return;
    dragging.current = false;
    hold();
    const start = () => { dragging.current = true; hold(); };
    const end = () => { dragging.current = false; hold(); };
    const visibility = () => { dragging.current = false; hold(); };
    controls.addEventListener?.("start", start);
    controls.addEventListener?.("end", end);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      dragging.current = false;
      controls.removeEventListener?.("start", start);
      controls.removeEventListener?.("end", end);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [graph, hold]);

  useEffect(() => {
    if (!graph || !enabled || blocked) return;
    const controls = graph.controls();
    const camera = graph.camera();
    if (!controls?.target || !camera?.position) return;
    let frame;
    let last = performance.now();
    const offset = new Vector3();
    const axis = new Vector3();
    const side = new Vector3();
    let stopped = false;
    function tick(now) {
      if (stopped) return;
      const delta = now - last;
      last = now;
      if (!document.hidden && !dragging.current && now >= pauseUntil.current) {
        const target = controls.target;
        axis.copy(camera.up).normalize();
        offset.copy(camera.position).sub(target);
        if (offset.lengthSq() > 0.0001) {
          const ramp = Math.min(1, Math.max(0, (now - pauseUntil.current) / DRIFT_RAMP_MS));
          const effectiveDelta = Math.max(0, Math.min(80, delta)) * ramp * ramp * (3 - 2 * ramp);
          const phaseBefore = driftClock.current / DRIFT_SWAY_PERIOD_MS * Math.PI * 2;
          driftClock.current += effectiveDelta;
          const phaseAfter = driftClock.current / DRIFT_SWAY_PERIOD_MS * Math.PI * 2;

          // Orbite horizontale continue autour de la cible. Une lente variation
          // verticale ajoute la sensation de flotter, sans déplacer les données.
          offset.applyAxisAngle(axis, orbitAngle(effectiveDelta));
          side.crossVectors(axis, offset);
          const polarAngle = Math.acos(Math.max(-1, Math.min(1, offset.dot(axis) / offset.length())));
          const tilt = DRIFT_SWAY_AMPLITUDE * (Math.sin(phaseAfter) - Math.sin(phaseBefore));
          const minPolarAngle = Math.max(0.06, controls.minPolarAngle ?? 0);
          const maxPolarAngle = Math.min(Math.PI - 0.06, controls.maxPolarAngle ?? Math.PI);
          // Ne pas pousser la caméra au-delà des limites choisies par l'utilisateur.
          if (side.lengthSq() > 0.0001 && polarAngle > minPolarAngle && polarAngle < maxPolarAngle) {
            const safeTilt = Math.min(maxPolarAngle - polarAngle, Math.max(minPolarAngle - polarAngle, tilt));
            offset.applyAxisAngle(side.normalize(), safeTilt);
          }
          camera.position.copy(offset.add(target));
          camera.lookAt(target);
          camera.updateMatrixWorld?.();
          // L'état interne du contrôle reste cohérent avec la caméra.
          controls.update?.();
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => { stopped = true; cancelAnimationFrame(frame); };
  }, [graph, enabled, blocked]);
  return hold;
}

function readMotionClock(clock, now) {
  return clock.elapsed + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
}

function surfaceMotion(node, elapsedMs, seed = planetSeed(node.id)) {
  const rotation = ((elapsedMs / 1000) * (0.009 + (seed % 5) * 0.002)) % (Math.PI * 2);
  // Deux rythmes lents propres à chaque étoile : aucune pulsation synchrone.
  const wave = Math.sin((elapsedMs / (7800 + (seed % 4) * 1620)) * Math.PI * 2 + seed * 1.73);
  const overtone = Math.sin((elapsedMs / (13700 + (seed % 5) * 1350)) * Math.PI * 2 + seed * 2.19);
  const breath = 0.7 * wave + 0.3 * overtone;
  return { rotation, coreBreath: 1 + 0.055 * breath,
    haloBreath: 1 + (node.type === "film" ? 0.10 : 0.085) * breath };
}

// Une force de rappel maintient les groupes indépendants à une distance
// raisonnable du centre, sans inventer des liens entre les films.
function centerAttraction() {
  let nodes = [];
  function force(alpha) {
    for (const n of nodes) {
      n.vx -= (n.x || 0) * alpha * 0.016;
      n.vy -= (n.y || 0) * alpha * 0.016;
      n.vz -= (n.z || 0) * alpha * 0.016;
    }
  }
  force.initialize = value => { nodes = value || []; };
  return force;
}

function NodeDot({ node }) {
  return <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: node.color }} />;
}
// Le nombre de connexions repose sur les liens uniques film/personne,
// et non sur le nombre de lignes de générique (une personne peut cumuler des rôles).
const BROWSE_SORTS = {
  all: [
    ["connections", "Nombre de connexions"],
    ["alpha", "Ordre alphabétique"],
  ],
  film: [
    ["connections", "Nombre de connexions"],
    ["alpha", "Titre (A–Z)"],
    ["year", "Année de réalisation"],
    ["recent", "Derniers films ajoutés"],
  ],
  personne: [
    ["connections", "Nombre de connexions"],
    ["alpha", "Nom (A–Z)"],
    ["role", "Métier (A–Z)"],
  ],
};

const browseCollator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });

function browseRoles(node) {
  return (node.roles || []).map(roleLabel).sort(browseCollator.compare);
}

function browseMatches(nodes, query, kind, sort) {
  const q = normalize(query);
  const alphabetic = (a, b) => browseCollator.compare(a.name, b.name)
    || browseCollator.compare(a.id, b.id);
  const year = node => {
    const value = Number(node.year);
    return Number.isFinite(value) && value > 0 ? value : -Infinity;
  };
  const date = node => {
    const value = Date.parse(node.createdAt || "");
    return Number.isFinite(value) ? value : -Infinity;
  };
  const descending = (a, b) => a === b ? 0 : a > b ? -1 : 1;

  return nodes.filter(node =>
    (kind === "all" || node.type === kind) &&
    (!q || normalize(node.name).includes(q))
  ).sort((a, b) => {
    let order = 0;
    if (sort === "connections") {
      order = descending(Number(a.degree) || 0, Number(b.degree) || 0);
    } else if (sort === "year") {
      order = descending(year(a), year(b));
    } else if (sort === "recent") {
      order = descending(date(a), date(b));
    } else if (sort === "role") {
      const firstA = browseRoles(a)[0];
      const firstB = browseRoles(b)[0];
      order = firstA && firstB ? browseCollator.compare(firstA, firstB)
        : firstA ? -1 : firstB ? 1 : 0;
    }
    return order || alphabetic(a, b);
  });
}

function connectionLabel(node) {
  const count = Number(node.degree) || 0;
  return node.type === "film"
    ? count + (count === 1 ? " personne créditée" : " personnes créditées")
    : count + (count === 1 ? " film associé" : " films associés");
}

function BrowseList({ nodes, selectedId, onSelect, query, role, expanded, setExpanded,
  kind, onKindChange, sort, onSortChange, compact = false }) {
  const listRef = useRef(null);
  const matches = useMemo(() => browseMatches(nodes, query, kind, sort), [nodes, query, kind, sort]);
  const shown = expanded ? matches : matches.slice(0, 12);
  const options = BROWSE_SORTS[kind] || BROWSE_SORTS.all;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [kind, sort, query, role]);

  return (
    <div className="min-w-0">
      {query&&<div role="status" className="mb-3 text-xs text-white/55">{matches.length} {matches.length === 1 ? "résultat" : "résultats"}</div>}
      <div className="mb-3 flex flex-wrap gap-1">
        {[["all","Tout"],["film","Films"],["personne","Personnes"]].map(([value,label]) => (
          <button type="button" key={value} aria-pressed={kind === value}
            onClick={() => { onKindChange(value); setExpanded(false); }}
            className={`rounded px-3 ${compact?"min-h-[44px]":"py-1.5"} text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] ${kind === value ? "bg-white text-black" : "text-white/60 hover:bg-white/10 hover:text-white"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-3 border-b border-white/10 pb-3">
        <label htmlFor="constellation-browse-sort" className="sr-only">Trier par</label>
        <select id="constellation-browse-sort" value={sort}
          onChange={event => onSortChange(event.target.value)}
          className={`min-w-0 flex-1 rounded border border-white/15 bg-[#111113] px-2.5 py-2 ${compact?"min-h-[44px] text-base":"text-xs"} font-medium text-white/90 hover:border-white/30 focus:border-[#FFB800] focus:outline-none`}>
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {!matches.length ? <p className="px-2 py-4 text-sm text-white/55">Aucun résultat.</p> : (
        <ul ref={listRef} className="space-y-0.5"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#3d3d47 transparent" }}>
          {shown.map(node => (
            <li key={node.id}>
              <button type="button" onClick={() => onSelect(node.id)}
                className={`group flex w-full items-center gap-3 rounded-sm px-2.5 py-2.5 text-left transition-colors hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] ${selectedId === node.id ? "bg-white/[0.08] text-[#FFB800]" : "text-white/90"}`}
                aria-pressed={selectedId === node.id}>
                <NodeDot node={node} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium leading-tight">{node.name}</span>
                  <span className="mt-1 block truncate text-[11px] leading-tight text-white/50">
                    {node.type === "film" ? [node.genre, node.year].filter(Boolean).join(" · ") || "Film" : browseRoles(node).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[11px] tabular-nums text-white/55" title={connectionLabel(node)}>
                  <span aria-hidden="true">{node.degree || 0} {node.type === "film" ? "pers." : node.degree === 1 ? "film" : "films"}</span>
                  <span className="sr-only">{connectionLabel(node)}</span>
                </span>
                <span aria-hidden="true" className="text-white/25 transition-colors group-hover:text-[#FFB800]">↗</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {matches.length > 12 && <button type="button" className={`mt-3 border-b border-white/25 pb-1 ${compact?"min-h-[44px]":""} text-xs font-medium text-white/70 hover:border-[#FFB800] hover:text-[#FFB800]`} onClick={() => { setExpanded(!expanded); if (expanded && listRef.current) listRef.current.scrollTop = 0; }}>
        {expanded ? "Réduire la liste" : "Voir tous les résultats"}
      </button>}
    </div>
  );
}

function NodeDetails({ node, network, onSelect, onClose, compact = false }) {
  const neighbors = useMemo(() => {
    if (!node) return [];
    const byId = new Map(network.nodes.map(n => [n.id, n]));
    return network.links.filter(link => link.source === node.id || link.target === node.id)
      .map(link => ({
        node: byId.get(link.source === node.id ? link.target : link.source),
        roles: link.roles,
        position: link.position,
      }))
      .filter(item => item.node)
      .sort((a, b) => (node.type === "film" ? a.position - b.position : 0) || a.node.name.localeCompare(b.node.name, "fr"));
  }, [node, network]);

  if (!node) return null;
  const isFilm = node.type === "film";
  const destination = isFilm
    ? node.slug ? `/film/${encodeURIComponent(node.slug)}` : null
    : `/catalogue?personne=${encodeURIComponent(node.dbId)}`;

  return (
    <section className="pb-5" aria-label="Détail du nœud">
      {!compact && <button type="button" onClick={onClose} className="mb-5 text-xs font-medium text-white/65 hover:text-[#FFB800]">← Tout le réseau</button>}
      {!compact && isFilm && node.image && (
        <img src={node.image} alt="" className="mb-4 aspect-video w-full object-cover" loading="lazy"
          onError={e => { e.currentTarget.style.display = "none"; }} />
      )}
      <h2 className="flex items-center gap-2 break-words text-2xl font-bold leading-tight tracking-tight"><NodeDot node={node}/><span className="min-w-0">{node.name}</span></h2>
      <p className="mt-2 text-sm text-white/65">
        {isFilm ? [node.year, node.genre].filter(Boolean).join(" · ") : node.roles.map(roleLabel).join(" · ")}
      </p>
      {destination && <Link to={destination} className="mt-4 flex items-center justify-between gap-2 bg-[#FFB800] px-4 py-3 text-sm font-bold text-black hover:bg-white">
        {isFilm ? "Voir le film" : "Voir la filmographie"} <span aria-hidden="true">↗</span>
      </Link>}
      {isFilm && !neighbors.length && <p className="mt-4 text-sm text-white/50">Le générique de ce film n’est pas encore renseigné.</p>}
      {neighbors.length > 0 && <>
        <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-white/55">{isFilm ? "Générique" : "Films associés"}</h3>
        <ul className="divide-y divide-white/10" style={{ scrollbarWidth: "thin", scrollbarColor: "#3d3d47 transparent" }}>
          {neighbors.map(item => (
            <li key={item.node.id}>
              <button type="button" onClick={() => onSelect(item.node.id)} className={`flex w-full items-start gap-2 ${compact?"min-h-[48px] py-3":"py-2"} text-left hover:text-[#FFB800]`}>
                <span className="mt-1"><NodeDot node={item.node} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium">{item.node.name}</span>
                  <span className="block text-xs text-white/55">{item.roles.map(roleLabel).join(" · ")}</span>
                </span>
                <span aria-hidden="true">↗</span>
              </button>
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}

// Le fondu est porté par l'identifiant du nœud, pas par l'instance Three.js
// qui peut être recréée par le graphe (tri, rafraîchissement, changement de filtre).
const STAR_FADE_MS = 320;

function initialAppearance() {
  return { selectedId: null, hasSelection: false, neighbors: new Set(), q: "", group:"", groups:new Map(), names:new Map() };
}

function starTarget(node, state) {
  const active = state.selectedId === node.id;
  const neighbor = state.hasSelection && state.neighbors.has(node.id);
  const dim = state.group
    ? node.group!==state.group
    : state.hasSelection ? !neighbor : Boolean(state.q && !normalize(node.name).includes(state.q));
  const diameter = (node.type==="film" ? 13.5+Math.min(3,Math.sqrt(node.degree||0)*0.65) : 9+Math.min(2,Math.sqrt(node.degree||0)*0.5))
    * (active ? 1.18 : neighbor ? 1.06 : 1);
  return { opacity: dim ? 0.12 : 1, diameter };
}

function sampleStar(transition, now) {
  const t = transition.duration > 0
    ? Math.max(0, Math.min(1, (now - transition.startedAt) / transition.duration))
    : 1;
  const ease = 1 - Math.pow(1 - t, 3);
  return {
    opacity: transition.from.opacity + (transition.to.opacity - transition.from.opacity) * ease,
    diameter: transition.from.diameter + (transition.to.diameter - transition.from.diameter) * ease,
  };
}

function nextStarTransition(previous, fallback, target, now, duration) {
  if (previous && duration > 0 && previous.to.opacity === target.opacity
      && previous.to.diameter === target.diameter) return previous;
  const from = previous ? sampleStar(previous, now) : fallback;
  const moving = from.opacity !== target.opacity || from.diameter !== target.diameter;
  return { from, to: target, startedAt: now, duration: moving ? duration : 0 };
}

// Accesseurs stables : un changement du tri ne doit pas recréer la géométrie.
function graphNodeValue(node) {
  return node.type === "film" ? 5 : 1.7 + Math.min(3, Math.log2(node.degree + 1));
}
function graphNodeLabel(node) { return escapeHtml(node.name); }

// Filaments lumineux, doux sur les bords, pour matérialiser les vrais crédits.
// Un seul cylindre shader par lien ; pas de doublon de données.
const BEAM_VERTEX = `
  varying vec3 vNormalView;
  varying float vAlong;
  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vAlong = position.y + 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }
`;
const BEAM_FRAGMENT = `
  uniform vec3 tint;
  uniform float power;
  uniform float clock;
  uniform float phase;
  uniform float pulseStrength;
  varying vec3 vNormalView;
  varying float vAlong;
  void main() {
    float face = max(0.0, normalize(vNormalView).z);
    float core = pow(face, 8.0);
    float halo = pow(face, 2.0);
    float ends = smoothstep(0.0,0.06,vAlong) * smoothstep(0.0,0.06,1.0-vAlong);
    vec3 color = mix(tint, vec3(0.92,0.96,1.0), core * 0.13);
    // Une faible onde de lumière parcourt le fil sélectionné uniquement.
    float p = fract(clock/4.5 + phase);
    float pulse = exp(-pow((vAlong-p)/0.105,2.0)) *
                  smoothstep(0.0,0.12,p) * smoothstep(0.0,0.12,1.0-p) * pulseStrength;
    color = mix(color,vec3(1.0,0.98,0.92),0.27*pulse*core);
    float alpha = ((halo * 0.10 + core * 0.80) * power + pulse*core*0.27) * ends;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;
const BEAM_AXIS = new Vector3(0, 1, 0);

function endpointId(endpoint) {
  return typeof endpoint === "object" ? endpoint?.id : endpoint;
}
function beamStyle(link, state) {
  const from = endpointId(link.source), to = endpointId(link.target);
  const active = state.hasSelection && (from===state.selectedId||to===state.selectedId);
  const groupMatch=!state.group||state.groups.get(from)===state.group||state.groups.get(to)===state.group;
  const searchMatch=!state.q||state.hasSelection||[from,to].some(id=>state.names.get(id)?.includes(state.q));
  const dim=state.group?!groupMatch:state.hasSelection?!active:!searchMatch;
  return { tint: active&&!state.group?"#b8c2cd":"#8c99a7",power:dim?0.065:active&&!state.group?0.84:0.43,pulse:0 };
}
function positionBeam(beam, { start, end }) {
  const delta = beam.userData.lbvDelta || (beam.userData.lbvDelta = new Vector3());
  delta.set(end.x-start.x,end.y-start.y,end.z-start.z);
  const length = delta.length();
  beam.visible = Number.isFinite(length) && length > 0.0001;
  if (!beam.visible) return true;
  beam.position.set((start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2);
  beam.quaternion.setFromUnitVectors(BEAM_AXIS,delta.multiplyScalar(1/length));
  beam.scale.set(1,length,1);
  return true;
}


function planetSeed(id) {
  let hash = 0;
  for (const c of String(id)) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) | 0;
  return (hash >>> 0) % 1000 / 71;
}

function ScreenIcon({ exit = false }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5 shrink-0">
    {exit ? <path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5" /> : <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />}
  </svg>;
}

function PanelIcon({ open }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5 shrink-0">
    <rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M15 4v16" />
    {open ? <path d="m8 9 3 3-3 3" /> : <path d="m11 9-3 3 3 3" />}
  </svg>;
}

// Plan 2D indépendant du moteur 3D : les coordonnées restent les mêmes
// pendant une recherche, un filtre métier ou une sélection.
function mobileLayout(network) {
  const adjacency = new Map(network.nodes.map(n => [n.id, []]));
  for (const link of network.links) {
    adjacency.get(link.source)?.push(link.target);
    adjacency.get(link.target)?.push(link.source);
  }
  for(const neighbors of adjacency.values()) neighbors.sort();
  const byId = new Map(network.nodes.map(n => [n.id, n]));
  const visited = new Set();
  const components = [];
  for (const id of [...adjacency.keys()].sort()) {
    if (visited.has(id)) continue;
    const ids = [id];
    visited.add(id);
    for (let i = 0; i < ids.length; i++) {
      for (const next of adjacency.get(ids[i])) {
        if (!visited.has(next)) { visited.add(next); ids.push(next); }
      }
    }
    ids.sort((a,b) => (byId.get(b).degree || 0) - (byId.get(a).degree || 0) || a.localeCompare(b));
    const n = ids.length;
    const radius = Math.max(50, Math.sqrt(n) * 35);
    const points = ids.map((id,i) => {
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const r = n === 1 ? 0 : radius * Math.sqrt(i / Math.max(1,n-1));
      return { id, x: Math.cos(angle)*r, y: Math.sin(angle)*r, fx:0, fy:0 };
    });
    const indexes = new Map(ids.map((id,i) => [id,i]));
    const edges = [];
    ids.forEach((id,i) => {
      for (const target of adjacency.get(id)) {
        const j = indexes.get(target);
        if (j > i) edges.push([i,j]);
      }
    });

    // Forces simples, bornées, sans simulation permanente ni dépendance npm.
    // Les grands composants utilisent un échantillonnage de la répulsion.
    const iterations = n > 140 ? 55 : n > 65 ? 78 : 100;
    for (let tick = 0; tick < iterations; tick++) {
      points.forEach(p => { p.fx = -p.x * 0.007; p.fy = -p.y * 0.007; });
      const stride = n <= 75 ? 1 : Math.max(1, Math.ceil(n / 48));
      for (let i = 0; i < n; i++) {
        const a = points[i];
        for (let j = i + 1 + (tick % stride); j < n; j += stride) {
          const b = points[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const d = Math.max(1, Math.hypot(dx,dy));
          const f = Math.min(20, 2600 / (d*d)) * stride;
          a.fx += dx/d*f; a.fy += dy/d*f;
          b.fx -= dx/d*f; b.fy -= dy/d*f;
        }
      }
      for (const [i,j] of edges) {
        const a=points[i], b=points[j];
        const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
        const f=(d-84)*0.065;
        a.fx+=dx/d*f; a.fy+=dy/d*f; b.fx-=dx/d*f; b.fy-=dy/d*f;
      }
      const step = 0.85 * (1 - 0.72*tick/iterations);
      for (const p of points) {
        p.x += Math.max(-15,Math.min(15,p.fx))*step;
        p.y += Math.max(-15,Math.min(15,p.fy))*step;
      }
    }
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for (const p of points) {
      minX=Math.min(minX,p.x); minY=Math.min(minY,p.y);
      maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y);
    }
    const pad=52;
    const width=maxX-minX+pad*2, height=maxY-minY+pad*2;
    components.push({ points, minX, minY, width, height, pad });
  }
  // Les réseaux indépendants sont rangés sans créer de liens fictifs.
  components.sort((a,b) => b.height*b.width-a.height*a.width || a.points[0].id.localeCompare(b.points[0].id));
  const area=components.reduce((sum,c)=>sum+c.width*c.height,0);
  const targetWidth=Math.max(180,Math.sqrt(area)*0.86,...components.map(c=>c.width));
  const positions=new Map();
  let x=0,y=0,rowHeight=0;
  for (const c of components) {
    if (x && x+c.width>targetWidth) { x=0; y+=rowHeight; rowHeight=0; }
    for (const p of c.points) positions.set(p.id,{ x:x+p.x-c.minX+c.pad, y:y+p.y-c.minY+c.pad });
    x+=c.width; rowHeight=Math.max(rowHeight,c.height);
  }
  return positions;
}

function mobileFit(points, size) {
  if (!points.length || !size.width || !size.height) return { x:0,y:0,k:1 };
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for (const p of points) {
    minX=Math.min(minX,p.x); minY=Math.min(minY,p.y);
    maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y);
  }
  const k=Math.max(0.012,Math.min(2.2,(size.width-96)/Math.max(76,maxX-minX),(size.height-68)/Math.max(76,maxY-minY)));
  return { k,x:(size.width-32)/2-(minX+maxX)/2*k,y:size.height/2-(minY+maxY)/2*k };
}

function MobileMap({ network, layout, selectedId, neighbors, query, group, onSelect, onClear, motionReduced }) {
  const [hostRef,size]=useGraphSize(true);
  const [view,setView]=useState({x:0,y:0,k:1});
  const viewRef=useRef(view);
  const gestures=useRef(new Map());
  const drag=useRef(null);
  const updateView=useCallback(next=>{
    viewRef.current=next;
    setView(next);
  },[]);
  const fit=useCallback((onlySelection=false)=>{
    const points=network.nodes.filter(n=>!onlySelection||neighbors.has(n.id)).map(n=>layout.get(n.id)).filter(Boolean);
    updateView(mobileFit(points,size));
  },[network,layout,neighbors,size,updateView]);
  useLayoutEffect(()=>{
    if (size.width && size.height) fit(Boolean(selectedId));
  },[fit,selectedId,size.width,size.height]);

  const screen=useMemo(()=>{
    const map=new Map();
    for (const node of network.nodes) {
      const p=layout.get(node.id);
      if(p) map.set(node.id,{x:p.x*view.k+view.x,y:p.y*view.k+view.y});
    }
    return map;
  },[network,layout,view]);

  function local(event) {
    const rect=event.currentTarget.getBoundingClientRect();
    return {x:event.clientX-rect.left,y:event.clientY-rect.top};
  }
  function zoomAt(point,factor) {
    const old=viewRef.current;
    const k=Math.max(0.012,Math.min(10,old.k*factor));
    const ratio=k/old.k;
    updateView({k,x:point.x-(point.x-old.x)*ratio,y:point.y-(point.y-old.y)*ratio});
  }
  function start(event) {
    if(event.pointerType==="mouse" && event.button!==0)return;
    const p=local(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    gestures.current.set(event.pointerId,p);
    if(gestures.current.size===1)drag.current={start:p,moved:false};
    else if(drag.current)drag.current.moved=true;
  }
  function move(event) {
    const before=gestures.current.get(event.pointerId);
    if(!before)return;
    const points=[...gestures.current.values()];
    const p=local(event);
    gestures.current.set(event.pointerId,p);
    const after=[...gestures.current.values()];
    const old=viewRef.current;
    if(points.length>=2) {
      const a=points[0],b=points[1],c=after[0],d=after[1];
      const previousDistance=Math.hypot(a.x-b.x,a.y-b.y);
      const distance=Math.hypot(c.x-d.x,c.y-d.y);
      if(previousDistance>0){
        const k=Math.max(0.012,Math.min(10,old.k*distance/previousDistance));
        const ratio=k/old.k;
        updateView({k,x:(c.x+d.x)/2-((a.x+b.x)/2-old.x)*ratio,y:(c.y+d.y)/2-((a.y+b.y)/2-old.y)*ratio});
      }
    } else {
      const d=drag.current;
      if(d && !d.moved && Math.hypot(p.x-d.start.x,p.y-d.start.y)>6) {
        d.moved=true;
        updateView({...old,x:old.x+p.x-d.start.x,y:old.y+p.y-d.start.y});
      } else if(d?.moved) updateView({...old,x:old.x+p.x-before.x,y:old.y+p.y-before.y});
    }
  }
  const q=normalize(query);
  function nodeActive(n) {
    return (!selectedId||neighbors.has(n.id)) && (!q||selectedId||normalize(n.name).includes(q)) && (!group||n.group===group);
  }
  function tap(p) {
    // Hitbox indépendante du rayon dessiné : le doigt n'a pas besoin de viser le pixel.
    const matches=network.nodes.map(node=>({node,p:screen.get(node.id)}))
      .filter(item=>item.p)
      .map(item=>({...item,d:Math.hypot(p.x-item.p.x,p.y-item.p.y)}))
      .filter(item=>item.d<=22)
      .sort((a,b)=>a.d-b.d || Number(nodeActive(b.node))-Number(nodeActive(a.node)));
    if(matches.length){onSelect(matches[0].node.id);return;}
    const link=network.links.map(link=>({link,a:screen.get(link.source),b:screen.get(link.target)}))
      .filter(item=>item.a&&item.b).map(item=>({...item,d:distanceToSegment(p,item.a,item.b)}))
      .filter(item=>item.d<13).sort((a,b)=>a.d-b.d)[0];
    if(link){onSelect(link.link.source);return;}
    const clouds=new Map();
    const counts=filmsByPerson(network);
    for(const n of network.nodes)if(n.type==="film"&&screen.has(n.id))
      clouds.set(n.id,{id:n.id,center:screen.get(n.id),members:[]});
    for(const l of network.links)if((counts.get(l.target)||[]).length===1&&screen.has(l.target))
      clouds.get(l.source)?.members.push(screen.get(l.target));
    const cloud=pickCloud(p,[...clouds.values()]);
    if(cloud)onSelect(cloud);else onClear();
  }
  function end(event,cancelled=false) {
    const existed=gestures.current.has(event.pointerId);
    gestures.current.delete(event.pointerId);
    const d=drag.current;
    if(existed&&!cancelled&&!gestures.current.size&&d&&!d.moved) {
      const p=local(event);
      if(Math.hypot(p.x-d.start.x,p.y-d.start.y)<=6)tap(p);
    }
    if(!gestures.current.size)drag.current=null;
  }

  const byId=useMemo(()=>new Map(network.nodes.map(n=>[n.id,n])),[network]);
  // Les titres apparaissent progressivement au zoom ; priorité au film choisi.
  const labels=[];
  const occupied=[];
  const candidates=network.nodes.filter(n=>screen.has(n.id)&&
    (n.id===selectedId || (selectedId&&neighbors.has(n.id)) || (q&&normalize(n.name).includes(q)) || (!selectedId&&n.type==="film"&&view.k>=0.58)))
    .sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||Number(b.type==="film")-Number(a.type==="film")||b.degree-a.degree);
  for(const node of candidates){
    const p=screen.get(node.id);
    const title=node.name.length>26?node.name.slice(0,25)+"…":node.name;
    const width=Math.min(size.width-16,Math.max(40,title.length*6.4+12));
    const x=Math.max(4,Math.min(size.width-width-4,p.x+12));
    const y=p.y-8;
    if(p.x<0||p.x>size.width||p.y<0||p.y>size.height||y<0||y+18>size.height)continue;
    if(occupied.some(box=>x<box.x+box.w&&x+width>box.x&&y<box.y+18&&y+18>box.y))continue;
    occupied.push({x,y,w:width});labels.push({node,title,x,y,width});
  }
  const transition=motionReduced?"none":"opacity 260ms ease, stroke-opacity 260ms ease";
  return (
    <div ref={hostRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#08090b]">
      <svg width="100%" height="100%" className="absolute inset-0 select-none" role="img"
        aria-label="Carte du réseau. Glisser pour déplacer, pincer pour zoomer. Les résultats sont aussi accessibles dans Explorer."
        style={{touchAction:"none",WebkitUserSelect:"none"}}
        onPointerDown={start} onPointerMove={move} onPointerUp={endEvent=>end(endEvent)}
        onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}
        >
        {network.links.map(link=>{
          const a=screen.get(link.source),b=screen.get(link.target);
          if(!a||!b)return null;
          const related=!selectedId||link.source===selectedId||link.target===selectedId;
          const groupMatch=!group||byId.get(link.source)?.group===group||byId.get(link.target)?.group===group;
          const searchMatch=!q||selectedId||[byId.get(link.source),byId.get(link.target)].some(n=>n&&normalize(n.name).includes(q));
          const active=related&&groupMatch&&searchMatch;
          return <line key={link.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            stroke={selectedId&&related?"#b8c2cd":"#8c99a7"} strokeWidth={selectedId&&related?1.4:0.85}
            opacity={active?(selectedId?0.83:0.37):0.07} style={{transition}}/>;
        })}
        {network.nodes.map(node=>{
          const p=screen.get(node.id);
          if(!p)return null;
          const active=nodeActive(node);
          const chosen=node.id===selectedId;
          const r=node.type==="film"?Math.min(7.5,4.6+Math.sqrt(node.degree||0)*0.55):Math.min(5.5,3.3+Math.sqrt(node.degree||0)*0.4);
          return <g key={node.id} opacity={active?1:0.14} style={{transition}}>
            {chosen&&<circle cx={p.x} cy={p.y} r={r+6} fill="none" stroke={node.color} strokeWidth="1.25" opacity=".8"/>}
            <circle cx={p.x} cy={p.y} r={r} fill={node.color} stroke={chosen?"#fff":"#08090b"} strokeWidth={chosen?1.1:0.7}/>
            {node.type==="film"&&<circle cx={p.x} cy={p.y} r={r*0.34} fill="#fff" opacity=".72"/>}
          </g>;
        })}
        {labels.map(({node,title,x,y,width})=><g key={node.id} pointerEvents="none" opacity={nodeActive(node)?1:.15} style={{transition}}>
          <rect x={x} y={y} width={width} height="18" rx="3" fill="#08090b" fillOpacity=".87"/>
          <text x={x+5} y={y+12.5} fontSize="11" fill={node.id===selectedId?node.color:"#e1e4e9"} fontWeight={node.id===selectedId?700:500}>{title}</text>
        </g>)}
      </svg>
      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <button type="button" onClick={()=>zoomAt({x:size.width/2,y:size.height/2},1.45)} aria-label="Zoom avant" className="h-11 w-11 rounded-lg border border-white/15 bg-[#111317] text-2xl">+</button>
        <button type="button" onClick={()=>zoomAt({x:size.width/2,y:size.height/2},1/1.45)} aria-label="Zoom arrière" className="h-11 w-11 rounded-lg border border-white/15 bg-[#111317] text-2xl">−</button>
        <button type="button" onClick={()=>fit(false)} aria-label="Recentrer tout le réseau" className="h-11 w-11 rounded-lg border border-white/15 bg-[#111317] text-lg">⌖</button>
      </div>
      {selectedId&&<button type="button" onClick={()=>fit(true)} className="absolute left-3 top-3 min-h-[44px] rounded-lg border border-white/15 bg-[#111317] px-3 text-xs font-medium">Cadrer</button>}
    </div>
  );
}

function useCompactConstellation(){
  const [compact,setCompact]=useState(()=>typeof window!=="undefined"&&window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-width: 1023px)").matches);
  useEffect(()=>{
    const media=window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-width: 1023px)");
    const change=()=>setCompact(media.matches);
    change(); media.addEventListener?.("change",change);
    return ()=>media.removeEventListener?.("change",change);
  },[]);
  return compact;
}

// Les labels suivent la projection 3D, pas une position fixe à l'écran.
// Pas de rendu React à chaque image : seules les positions des labels changent.
function DesktopMapLabels({ graph, graphNodes, size, network, selectedId, neighbors, query, group }) {
  const elements=useRef(new Map());
  const q=normalize(query);
  const candidates=useMemo(()=>network.nodes.filter(node=>{
    if(group)return node.group===group&&(node.type==="film"||node.id===selectedId||(q&&normalize(node.name).includes(q)));
    if(selectedId)return node.id===selectedId || (node.type==="film"&&neighbors.has(node.id));
    if(q)return normalize(node.name).includes(q);
    return node.type==="film";
  }).sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||b.degree-a.degree).slice(0,70),
  [network,selectedId,neighbors,q,group]);
  useEffect(()=>{
    if(!graph||!size.width||!size.height)return;
    let frame,last=0;
    const world=new Vector3();
    const nodes=new Map(graphNodes.map(n=>[n.id,n]));
    function paint(now){
      if(now-last>32){
        last=now;
        const camera=graph.camera();
        const occupied=[];
        const width=size.width,height=size.height;
        for(const candidate of candidates){
          const el=elements.current.get(candidate.id);
          const node=nodes.get(candidate.id);
          if(!el)continue;
          if(!camera||!node||![node.x,node.y,node.z].every(Number.isFinite)){
            el.style.visibility="hidden";continue;
          }
          world.set(node.x,node.y,node.z).project(camera);
          if(world.z<-1||world.z>1||Math.abs(world.x)>1||Math.abs(world.y)>1){
            el.style.visibility="hidden";continue;
          }
          const screen=graph.graph2ScreenCoords(node.x,node.y,node.z);
          if(!screen||![screen.x,screen.y].every(Number.isFinite)){
            el.style.visibility="hidden";continue;
          }
          const x=screen.x+12,y=screen.y-10;
          const w=el.offsetWidth,h=el.offsetHeight;
          // Éviter la barre de commandes flottante, le titre et la légende.
          if(x<8||y<85||x+w>width-12||y+h>height-62||(y<305&&x+w>width-66)||
             occupied.some(b=>x<b.x+b.w+4&&x+w+4>b.x&&y<b.y+b.h+3&&y+h+3>b.y)){
            el.style.visibility="hidden";continue;
          }
          occupied.push({x,y,w,h});
          el.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
          el.style.visibility="visible";
        }
      }
      frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);
    return ()=>cancelAnimationFrame(frame);
  },[graph,graphNodes,size,candidates]);
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
    {candidates.map(node=><span key={node.id} ref={el=>{if(el)elements.current.set(node.id,el);else elements.current.delete(node.id);}}
      className="absolute left-0 top-0 max-w-[190px] truncate rounded-sm bg-[#08090b]/80 px-1.5 py-0.5 text-[11px] font-medium"
      style={{visibility:"hidden",color:node.id===selectedId?node.color:"#e1e4e9"}}>{node.name}</span>)}
  </div>;
}


export default function Constellation() {
  const compact = useCompactConstellation();
  const [mobileGroup,setMobileGroup]=useState("");
  const [hoverGroup,setHoverGroup]=useState("");
  const [pinnedGroup,setPinnedGroup]=useState("");
  const desktopGroup=hoverGroup||pinnedGroup;
  const [sheetExpanded,setSheetExpanded]=useState(false);
  const { snapshot, error, refreshing, refresh } = useLiveNetwork();
  const [searchParams,setSearchParams]=useSearchParams();
  const requestedPerson=searchParams.get("personne")||"";
  const handledPerson=useRef(null);
  const pendingPersonFocus=useRef(null);
  const [personLinkNotice,setPersonLinkNotice]=useState("");
  const [role, setRole] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [expanded, setExpanded] = useState(false);
  // Conserver l'onglet et son tri quand on revient d'une fiche.
  const [browseKind, setBrowseKind] = useState("all");
  const [browseSorts, setBrowseSorts] = useState({
    all: "connections", film: "connections", personne: "connections",
  });
  const [listMode, setListMode] = useState(false);
  const [motionReduced, setMotionReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [driftEnabled, setDriftEnabled] = useState(() => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [graphInstance, setGraphInstance] = useState(null);
  const motionClock = useRef({ elapsed: 0, startedAt: null });
  const [panelOpen, setPanelOpen] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState("");
  const screenRef = useRef(null);
  const panelRef = useRef(null);
  const panelToggleRef = useRef(null);
  const canFullscreen = typeof document !== "undefined" && Boolean(document.fullscreenEnabled);

  useEffect(() => {
    const element = screenRef.current;
    const savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Le header/footer du site sont recouverts par cette route immersive :
    // empêcher également leur activation au clavier, puis les restaurer.
    const main = element?.closest("main");
    const siteChrome = Array.from(main?.parentElement?.children || [])
      .filter(el => el !== main && (el.tagName === "HEADER" || el.tagName === "FOOTER"))
      .map(el => ({ el, wasInert: el.inert }));
    siteChrome.forEach(({ el }) => { el.inert = true; });
    element?.focus({ preventScroll: true });
    const updateFullscreen = () => setNativeFullscreen(document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => {
      document.body.style.overflow = savedOverflow;
      siteChrome.forEach(({ el, wasInert }) => { el.inert = wasInert; });
      document.removeEventListener("fullscreenchange", updateFullscreen);
      if (document.fullscreenElement === element) document.exitFullscreen?.().catch(() => {});
    };
  }, []);

  useLayoutEffect(() => {
    if (panelRef.current) panelRef.current.inert = !panelOpen && !listMode;
  }, [panelOpen, listMode, compact]);

  async function toggleFullscreen() {
    setFullscreenNotice("");
    try {
      if (document.fullscreenElement === screenRef.current) {
        await document.exitFullscreen();
      } else if (screenRef.current?.requestFullscreen) {
        await screenRef.current.requestFullscreen();
      }
    } catch (error) {
      console.warn("Constellation : plein écran natif indisponible.", error);
      setFullscreenNotice("Le plein écran du navigateur est indisponible. La carte reste en mode immersif.");
    }
  }

  function closePanel() {
    setPanelOpen(false);
    panelToggleRef.current?.focus();
  }
  const webgl = useMemo(()=>!compact && hasWebGL(),[compact]);
  const starTexture = useLightTexture(celestialHaloAlpha, !compact);
  const discTexture = useLightTexture(celestialDiscAlpha, !compact);
  const ringTexture = useLightTexture(celestialRingAlpha, !compact);
  const [hostRef, size] = useGraphSize(!listMode && !compact);
  const graphRef = useRef(null);
  const graphSceneRef = useRef(null);
  const appearance = useRef(initialAppearance());
  const starTransitions = useRef(new Map());
  const connectGraph = useCallback(instance => {
    graphRef.current = instance;
    if (!instance) {
      // Un wrapper React peut détacher puis rattacher son ref pendant le même commit.
      // Ne démonter les effets de la scène que si le graphe a vraiment disparu.
      queueMicrotask(() => {
        if (!graphRef.current) {
          graphSceneRef.current = null;
          setGraphInstance(null);
        }
      });
      return;
    }
    const scene = instance.scene();
    if (scene && graphSceneRef.current === scene) return;
    graphSceneRef.current = scene;
    setGraphInstance(instance);
    instance.d3Force("charge")?.strength(-34).distanceMax(180);
    instance.d3Force("link")?.distance(48).strength(0.55);
    instance.d3Force("lbv-center", centerAttraction());
    instance.d3ReheatSimulation?.();
  }, []);
  const fitted = useRef(false);
  const previousGraph = useRef(null);
  const reducedMotion = useRef(motionReduced);
  const ambientMotion = !compact && driftEnabled && !motionReduced;

  useEffect(() => {
    const other = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      reducedMotion.current = other.matches;
      setMotionReduced(other.matches);
      if (other.matches) setDriftEnabled(false);
    };
    change();
    other.addEventListener?.("change", change);
    return () => other.removeEventListener?.("change", change);
  }, []);

  useEffect(() => {
    if (!graphInstance) return;
    const scene = graphInstance.scene();
    if (!scene) return;
    const dustLayers = [
      createDustLayer({count:105,near:100,far:410,seed:1627,brightness:0.13,tint:"#A5B9C9"}),
      createDustLayer({count:260,near:420,far:1250,seed:8323,brightness:0.19,tint:"#C6D9E4"}),
    ];
    dustLayers.forEach(layer=>scene.add(layer));

    // La carte mobile et la vue liste n'instancient pas la scène 3D.
    // Le fond partage l'horloge de dérive existante (pause, visibilité,
    // préférence de réduction des animations), sans toucher à la caméra.
    let atlas = null;
    try {
      atlas = createAtlasBackdrop(motionClock.current);
      if (atlas) scene.add(atlas.plane);
    } catch (error) {
      // En cas d'échec de texture, la carte garde son fond noir fonctionnel.
      console.warn("Constellation : fond atlas indisponible.", error);
    }
    return () => {
      dustLayers.forEach(layer=>{scene.remove(layer);layer.geometry.dispose();layer.material.dispose();});
      if (atlas) {
        scene.remove(atlas.plane);
        atlas.dispose();
      }
    };
  }, [graphInstance]);

  useEffect(() => {
    const clock = motionClock.current;
    function sync() {
      const now = performance.now();
      clock.elapsed = readMotionClock(clock, now);
      clock.startedAt = ambientMotion && graphInstance && !document.hidden ? now : null;
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clock.elapsed = readMotionClock(clock, performance.now());
      clock.startedAt = null;
      document.removeEventListener("visibilitychange", sync);
    };
  }, [ambientMotion, graphInstance]);
  const fullNetwork = useMemo(() => buildNetwork(snapshot), [snapshot]);
  const flatLayout = useMemo(()=>compact?mobileLayout(fullNetwork):new Map(),[compact,fullNetwork]);
  const network = useMemo(() => role ? buildNetwork(snapshot, role) : fullNetwork, [role, snapshot, fullNetwork]);
  const personFilms = useMemo(() => filmsByPerson(fullNetwork), [fullNetwork]);
  const roleOptions = useMemo(() => [...new Set(fullNetwork.links.flatMap(link => link.roles))]
    .sort((a, b) => roleLabel(a).localeCompare(roleLabel(b), "fr")), [fullNetwork]);

  useEffect(() => {
    if (role && snapshot && !roleOptions.includes(role)) {
      fitted.current = false;
      setRole("");
    }
  }, [role, roleOptions, snapshot]);

  // Le moteur modifie ses propres objets, jamais les données du catalogue.
  // On préserve les positions existantes à chaque actualisation.
  const graphData = useMemo(() => {
    const old = new Map((previousGraph.current?.nodes || []).map(node => [node.id, node]));
    return {
      nodes: network.nodes.map(node => {
        const prev = old.get(node.id);
        const position = prev && [prev.x, prev.y, prev.z].every(Number.isFinite)
          ? { x: prev.x, y: prev.y, z: prev.z } : {};
        return { ...node, ...position };
      }),
      links: network.links.map(link => ({ ...link })),
    };
  }, [network]);
  useEffect(() => { previousGraph.current = graphData; }, [graphData]);

  const selectedNode = network.nodes.find(node => node.id === selectedId) || null;
  const selectedNeighbors = useMemo(() => {
    const ids = new Set(selectedNode ? [selectedNode.id] : []);
    if (selectedNode) {
      for (const link of network.links) {
        if (link.source === selectedId) ids.add(link.target);
        if (link.target === selectedId) ids.add(link.source);
      }
    }
    return ids;
  }, [selectedId, selectedNode, network]);

  const q = normalize(query);
  // La sélection conserve son fondu, mais n'immobilise plus le ciel.
  // Les interactions et les cadrages relancent le délai de reprise.
  const holdDrift = useCameraDrift(graphInstance, ambientMotion, listMode);

  // L'URL reste partageable. Les actions manuelles remplacent le paramètre
  // sans créer une entrée dans l'historique à chaque clic.
  const updatePersonUrl=useCallback((personId="")=>{
    handledPerson.current=personId;
    pendingPersonFocus.current=null;
    setPersonLinkNotice("");
    if(requestedPerson===personId)return;
    const params=new URLSearchParams(searchParams);
    if(personId)params.set("personne",personId);
    else params.delete("personne");
    setSearchParams(params,{replace:true});
  },[requestedPerson,searchParams,setSearchParams]);

  useEffect(()=>{
    // Attendre le premier chargement réussi du catalogue et des génériques.
    // Ne jamais réimposer une sélection sur chaque rafraîchissement Realtime.
    if(!snapshot||handledPerson.current===requestedPerson)return;
    const previous=handledPerson.current;
    handledPerson.current=requestedPerson;
    pendingPersonFocus.current=null;
    setPersonLinkNotice("");
    if(!requestedPerson){
      if(previous)setSelectedId(null);
      return;
    }
    const node=resolvePersonLink(fullNetwork,requestedPerson);
    if(!node){
      setSelectedId(null);
      setPersonLinkNotice("Cette personne est introuvable dans les génériques publiés.");
      return;
    }
    // Afficher toutes ses collaborations même si un filtre était appliqué.
    if(role)fitted.current=false;
    setRole("");
    setQuery("");
    setSelectedId(node.id);
    setPanelOpen(true);
    holdDrift(2500);
    pendingPersonFocus.current=node.id;
  },[snapshot,requestedPerson,fullNetwork,role,holdDrift]);

  const focusRequestedPerson=useCallback(()=>{
    const id=pendingPersonFocus.current;
    if(!id||selectedId!==id||!selectedNode)return false;
    const graph=graphRef.current;
    const members=graphData.nodes.filter(node=>selectedNeighbors.has(node.id));
    if(!graph||!members.some(node=>node.id===id)||members.some(node=>![node.x,node.y,node.z].every(Number.isFinite)))return false;
    const done=frameNetwork(graph,members,size,reducedMotion.current?0:1050,1.08);
    if(done){
      pendingPersonFocus.current=null;
      holdDrift(2000);
    }
    return done;
  },[selectedId,selectedNode,selectedNeighbors,graphData,size,holdDrift]);
  useEffect(()=>{
    // Une navigation vers un autre lien profond dans une scène déjà chargée.
    // Pour le premier affichage, attendre onEngineStop afin de cadrer le nuage stabilisé.
    if(fitted.current)focusRequestedPerson();
  },[focusRequestedPerson]);

  const paintStar = useCallback((star, node, now) => {
    const transition = starTransitions.current.get(node.id);
    const value = transition ? sampleStar(transition, now) : starTarget(node, appearance.current);
    const radius = value.diameter / 2;
    if (star.scale.x !== radius) star.scale.setScalar(radius);
    const chosen=appearance.current.selectedId===node.id;
    for(const child of star.children){
      if(!child.userData?.lbvHalo)continue;
      const type=child.userData.lbvLayer;
      const strength=type==="ring"?(chosen?0.88:0):type==="halo"?(chosen?0.46:0.16):child.userData.lbvHaloStrength;
      child.material.opacity=value.opacity*strength;
    }
  }, []);

  const makeStar = useCallback(node => {
    // Une petite zone de clic 3D invisible, plus précise que le grand halo.
    const star = new Mesh(new SphereGeometry(1, 12, 8), new MeshBasicMaterial({
      transparent: true, opacity: 0, colorWrite: false, depthWrite: false,
    }));
    star.userData.lbvStarId = node.id;
    star.userData.lbvSeed = planetSeed(node.id);
    const isFilm = node.type === "film";
    const tint = new Color(node.color);
    const white = new Color("#ffffff");
    const layers = [
      { texture:starTexture,scale:isFilm?3.5:3.0,strength:0.16,color:tint,order:-3,type:"halo" },
      { texture:ringTexture,scale:1.75,strength:0,color:tint,order:-2,type:"ring" },
      { texture:discTexture,scale:1.05,strength:1,color:tint,order:-1,type:"disc" },
      ...(isFilm?[{texture:discTexture,scale:0.34,strength:0.76,color:white,order:0,type:"center"}]:[]),
    ];
    for (const layer of layers) {
      if (!layer.texture) continue;
      const sprite = new Sprite(new SpriteMaterial({
        map:layer.texture.clone(),blending:layer.type==="halo"?AdditiveBlending:NormalBlending,
        transparent:true,depthWrite:false,color:layer.color,opacity:layer.strength,toneMapped:false,
      }));
      sprite.material.map.needsUpdate = true;
      sprite.scale.set(layer.scale,layer.scale,1);
      sprite.renderOrder = layer.order;
      sprite.userData.lbvHalo = true;
      sprite.userData.lbvLayer = layer.type;
      sprite.userData.lbvHaloStrength = layer.strength;
      sprite.raycast = () => {};
      star.add(sprite);
    }
    paintStar(star, node, performance.now());
    star.onBeforeRender = () => paintStar(star, node, performance.now());
    return star;
  }, [starTexture, discTexture, ringTexture, paintStar]);

  const makeBeam = useCallback(link => {
    const style = beamStyle(link, appearance.current);
    const material = new ShaderMaterial({
      uniforms: {
        tint: { value: new Color(style.tint) }, power: { value: style.power },
        clock: { value: 0 }, phase: { value: planetSeed(link.id) % 1 },
        pulseStrength: { value: 0 },
      },
      vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT,
      transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
    });
    const beam = new Mesh(new CylinderGeometry(0.85,0.85,1,12,1,true), material);
    beam.renderOrder = -10;
    beam.userData.lbvBeam = true;
    let lastPaint = performance.now();
    const targetTint = new Color(style.tint);
    beam.onBeforeRender = () => {
      const now = performance.now();
      const elapsed = Math.max(0, Math.min(100, now - lastPaint));
      lastPaint = now;
      const current = beamStyle(link, appearance.current);
      const blend = reducedMotion.current ? 1 : 1 - Math.exp(-elapsed / 85);
      material.uniforms.tint.value.lerp(targetTint.set(current.tint), blend);
      material.uniforms.power.value += (current.power - material.uniforms.power.value) * blend;
      const clock = motionClock.current;
      material.uniforms.clock.value = readMotionClock(clock,now)/1000;
      const pulse = !reducedMotion.current && clock.startedAt !== null ? current.pulse : 0;
      material.uniforms.pulseStrength.value += (pulse-material.uniforms.pulseStrength.value)*blend;
    };
    return beam;
  }, []);

  // Réappliquer le fondu aux objets réellement présents dans la scène.
  // La transition continue même lorsque le moteur physique s'est arrêté.
  useLayoutEffect(() => {
    if (compact) return;
    const next = { selectedId, hasSelection: Boolean(selectedNode), neighbors: selectedNeighbors, q, group:desktopGroup,
      groups:new Map(graphData.nodes.map(n=>[n.id,n.group])), names:new Map(graphData.nodes.map(n=>[n.id,normalize(n.name)])) };
    const previous = appearance.current;
    const now = performance.now();
    const duration = reducedMotion.current ? 0 : STAR_FADE_MS;
    const nodes = new Map(graphData.nodes.map(node => [node.id, node]));
    const transitions = new Map();
    for (const [id, node] of nodes) {
      transitions.set(id, nextStarTransition(
        starTransitions.current.get(id), starTarget(node, previous),
        starTarget(node, next), now, duration
      ));
    }
    starTransitions.current = transitions;
    appearance.current = next;
    let frame;
    let stopped = false;
    let end = now;
    if (duration > 0) {
      for (const item of transitions.values()) end = Math.max(end, item.startedAt + item.duration);
    }

    function update(time) {
      if (stopped) return;
      const scene = graphRef.current?.scene();
      scene?.traverse(object => {
        if (!object.isMesh || !object.userData?.lbvStarId) return;
        const node = nodes.get(object.userData.lbvStarId);
        if (node) paintStar(object, node, time);
      });
      if (time < end) frame = requestAnimationFrame(update);
    }
    update(now);
    return () => { stopped = true; if (frame !== undefined) cancelAnimationFrame(frame); };
  }, [selectedId, selectedNode, selectedNeighbors, q, graphData, paintStar, compact, desktopGroup]);

  const hasSelection = Boolean(selectedNode);
  const linkColor = useCallback(link => {
    const source = typeof link.source === "object" ? link.source.id : link.source;
    const target = typeof link.target === "object" ? link.target.id : link.target;
    if (hasSelection) return source === selectedId || target === selectedId ? "#FFB800" : "#101015";
    return "#9092A5";
  }, [hasSelection, selectedId]);
  const zoomToFit = useCallback(() => {
    holdDrift();
    const graph = graphRef.current;
    const duration = reducedMotion.current ? 0 : 950;
    if (!frameNetwork(graph,graphData.nodes,size,duration)) graph?.zoomToFit(duration,24);
  }, [holdDrift,graphData,size]);
  function zoomDesktop(factor){
    const graph=graphRef.current;
    const camera=graph?.camera();
    const controls=graph?.controls();
    if(!camera?.position||!controls?.target)return;
    const offset=new Vector3().copy(camera.position).sub(controls.target);
    const distance=offset.length();
    if(distance<0.0001)return;
    const desired=Math.max(24,Math.min(20000,distance*factor));
    offset.multiplyScalar(desired/distance).add(controls.target);
    holdDrift(1000);
    graph.cameraPosition({x:offset.x,y:offset.y,z:offset.z},controls.target,reducedMotion.current?0:180);
  }
  const clearSelection = useCallback(()=>{
    holdDrift();
    setSelectedId(null);
    updatePersonUrl("");
  },[holdDrift,updatePersonUrl]);

  useEffect(() => {
    if (!selectedId) return;
    const onKey = event => { if (event.key === "Escape") clearSelection(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, clearSelection]);

  function selectNode(id) {
    const node = fullNetwork.nodes.find(n => n.id === id);
    if (!node) return;
    // Un film sélectionné affiche son générique complet, même après un filtre métier.
    if (!network.nodes.some(n => n.id === id) || (node.type === "film" && role)) {
      setRole("");
    }
    holdDrift();
    updatePersonUrl(node.type==="personne"?node.dbId:"");
    setSelectedId(id);
    setPanelOpen(true);
    if (compact) { setListMode(false); setMobileGroup(""); setSheetExpanded(false); return; }
    setHoverGroup("");setPinnedGroup("");
    if(listMode&&webgl){setListMode(false);fitted.current=false;return;}
    // Garder le reste du réseau dans le champ lorsqu'on choisit un film.
    // L'utilisateur peut ensuite cadrer le nuage s'il le souhaite.
    if (node.type === "film") return;
    const positioned = graphData.nodes.find(n => n.id === id);
    if (!positioned || ![positioned.x, positioned.y, positioned.z].every(Number.isFinite)) return;
    // Approche dans la direction courante de la caméra, sans demi-tour brutal.
    frameNetwork(graphRef.current,[positioned],size,reducedMotion.current ? 0 : 950);
  }

  function selectFromGraph(node) {
    if (node.type === "personne") {
      const films = personFilms.get(node.id) || [];
      if (films.length === 1) {
        selectNode(films[0]);
        return;
      }
    }
    selectNode(node.id);
  }

  function selectLink(link) {
    const from = typeof link.source === "object" ? link.source.id : link.source;
    const to = typeof link.target === "object" ? link.target.id : link.target;
    const filmId = [from, to].find(id => typeof id === "string" && id.startsWith("film:"));
    if (filmId) selectNode(filmId);
  }

  function selectCloud(event) {
    const graph = graphRef.current;
    const host = hostRef.current;
    const pointer = event?.changedTouches?.[0] || event;
    if (!graph || !host || !Number.isFinite(pointer?.clientX) || !Number.isFinite(pointer?.clientY)) {
      clearSelection();
      return;
    }
    const rect = host.getBoundingClientRect();
    const point = { x: pointer.clientX - rect.left, y: pointer.clientY - rect.top };
    try {
      const camera = graph.camera();
      const projected = new Map();
      for (const node of graphData.nodes) {
        if (![node.x, node.y, node.z].every(Number.isFinite)) continue;
        const ndc = new Vector3(node.x,node.y,node.z).project(camera);
        if (!Number.isFinite(ndc.z) || ndc.z < -1 || ndc.z > 1) continue;
        const screen = graph.graph2ScreenCoords(node.x,node.y,node.z);
        if (screen && [screen.x,screen.y].every(Number.isFinite)) projected.set(node.id,screen);
      }
      const clusters = new Map();
      for (const node of network.nodes) {
        if (node.type === "film" && projected.has(node.id)) {
          clusters.set(node.id,{ id: node.id, center: projected.get(node.id), members: [] });
        }
      }
      for (const link of network.links) {
        if ((personFilms.get(link.target) || []).length === 1 && projected.has(link.target)) {
          clusters.get(link.source)?.members.push(projected.get(link.target));
        }
      }
      const chosen = pickCloud(point,[...clusters.values()]);
      if (chosen) selectNode(chosen);
      else clearSelection();
    } catch (error) {
      console.warn("Constellation : sélection de zone indisponible.", error);
      clearSelection();
    }
  }

  function focusSelection() {
    if (!selectedNode) return;
    holdDrift();
    const graph = graphRef.current;
    const duration = reducedMotion.current ? 0 : 950;
    if(!frameNetwork(graph,graphData.nodes.filter(node=>selectedNeighbors.has(node.id)),size,duration,1.06)) {
      graph?.zoomToFit(duration,42,node=>selectedNeighbors.has(node.id));
    }
  }
  const changeRole = event => {
    clearSelection();
    fitted.current = false;
    setRole(event.target.value);
  };
  const changeView = () => {
    holdDrift();
    fitted.current = false;
    if (!listMode) { clearSelection(); setExpanded(true); setPanelOpen(true); }
    setHoverGroup("");
    setListMode(value => !value);
  };

  if (compact) {
    const detailsOpen=Boolean(selectedNode && panelOpen && !listMode);
    return (
      <section ref={screenRef} tabIndex={-1} aria-label="La Constellation"
        className="lbv-mobile-constellation fixed inset-0 z-[60] flex h-[100dvh] w-full flex-col overflow-hidden bg-[#08090b] text-white outline-none"
        style={{fontFamily:'"Space Grotesk", sans-serif',paddingTop:"env(safe-area-inset-top)",paddingBottom:"env(safe-area-inset-bottom)"}}>
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/15 bg-[#08090b] px-3 py-2">
          <Link to="/" aria-label="Retour à l’accueil" className="grid h-11 w-9 shrink-0 place-items-center text-xl text-white/75">←</Link>
          <h1 className="min-w-0 flex-1 text-[clamp(1rem,4.4vw,1.55rem)] font-bold uppercase leading-none tracking-[-0.06em]">LA CONSTELLATION</h1>
          <button type="button" ref={panelToggleRef} onClick={()=>{
            setListMode(v=>!v);
            setExpanded(true);
          }} className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border border-white/20 px-3 text-xs font-bold">
            {listMode?"Carte":"Explorer"}
            <span aria-hidden="true">{listMode?"↗":"⌕"}</span>
          </button>
        </header>
        {(error||personLinkNotice)&&<div role="status" className="flex shrink-0 items-center justify-between gap-3 border-b border-white/15 px-4 py-2 text-xs text-white/70">
          <span>{error||personLinkNotice}</span>
          {error?<button type="button" onClick={refresh} className="underline">Réessayer</button>:<button type="button" onClick={()=>updatePersonUrl("")} className="underline">Fermer</button>}
        </div>}
        {listMode ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5" ref={panelRef}>
            <div className="mb-5">
              <label htmlFor="mobile-constellation-search" className="sr-only">Rechercher un film ou une personne</label>
              <div className="relative">
                <input id="mobile-constellation-search" type="search" value={query} onChange={e=>{
                  clearSelection();setQuery(e.target.value);setExpanded(true);
                }} placeholder="Un film, une personne…" className="min-h-[48px] w-full rounded-lg border border-white/20 bg-white/[0.05] px-4 pr-12 text-base text-white placeholder:text-white/45 focus:border-[#FFB800] focus:outline-none [&::-webkit-search-cancel-button]:hidden"/>
                {query&&<button type="button" onClick={()=>setQuery("")} aria-label="Effacer la recherche" className="absolute right-0 top-0 h-12 w-12 text-xl text-white/65">×</button>}
              </div>
              <label htmlFor="mobile-constellation-role" className="sr-only">Métier</label>
              <select id="mobile-constellation-role" value={role} onChange={changeRole} className="mt-3 min-h-[44px] w-full rounded-lg border border-white/20 bg-[#111317] px-3 text-base text-white">
                <option value="">Tous les métiers</option>
                {roleOptions.map(option=><option key={option} value={option}>{roleLabel(option)}</option>)}
              </select>
            </div>
            {snapshot?<BrowseList nodes={network.nodes} selectedId={selectedId} onSelect={selectNode}
              query={query} role={role} expanded={expanded} setExpanded={setExpanded} kind={browseKind}
              onKindChange={setBrowseKind} sort={browseSorts[browseKind]}
              onSortChange={value=>setBrowseSorts(current=>({...current,[browseKind]:value}))} compact/>:<p role="status" className="text-sm text-white/60">{error?"Réseau indisponible.":"Chargement du réseau…"}</p>}
            <div className="mt-6 flex items-center justify-end border-t border-white/15 py-4 text-xs text-white/55">
              <button type="button" onClick={refresh} disabled={refreshing} className="min-h-[44px] underline">{refreshing?"Actualisation…":"Actualiser"}</button>
            </div>
          </div>
        ) : (
          <>
            {(role||query||(selectedNode&&!detailsOpen))&&<div className="flex shrink-0 flex-wrap items-center justify-end gap-2 px-3 py-1 text-xs">
              {(role||query)&&<button type="button" onClick={()=>{setRole("");setQuery("");clearSelection();}} className="min-h-[40px] rounded-lg border border-white/15 bg-[#111317] px-3 text-white">Effacer les filtres ×</button>}
              {selectedNode&&!detailsOpen&&<button type="button" onClick={()=>setPanelOpen(true)} className="min-h-[40px] rounded-lg border border-white/15 bg-[#111317] px-3 text-white">Détails ↗</button>}
            </div>}
            {!snapshot||!network.nodes.length?(
              <div className="grid min-h-0 flex-1 place-items-center px-6 text-center text-sm text-white/55" role="status">{!snapshot?(error?"Réseau indisponible.":"Chargement de la constellation…"):"Aucun film pour ce filtre."}</div>
            ):<MobileMap network={network} layout={flatLayout} selectedId={selectedNode?.id} neighbors={selectedNeighbors} query={query}
              group={mobileGroup} motionReduced={motionReduced} onSelect={selectNode} onClear={clearSelection}/>}
            <div className="flex shrink-0 flex-wrap justify-center gap-x-1 border-t border-white/10 px-2 py-1" role="group" aria-label="Mettre un métier en évidence">
              {Object.entries(PALETTE).map(([key,item])=><button type="button" key={key} aria-pressed={mobileGroup===key}
                onClick={()=>{if(selectedNode)clearSelection();setMobileGroup(current=>current===key?"":key);}}
                className={`flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-1.5 text-[11px] transition-colors ${mobileGroup===key?"bg-white/10 text-white":mobileGroup?"text-white/40":"text-white/75"}`}>
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{backgroundColor:item.color}}/>{item.label}
              </button>)}
            </div>
            {detailsOpen&&<aside key={selectedNode.id} ref={panelRef} aria-label="Détails de la sélection"
              className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-white/20 bg-[#101115]"
              style={{height:sheetExpanded?"min(68%, max(120px, calc(100dvh - 190px)))":"min(44%, max(110px, calc(100dvh - 210px)))"}}>
              <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4">
                <button type="button" onClick={()=>setSheetExpanded(v=>!v)} aria-expanded={sheetExpanded} className="flex min-h-[44px] items-center gap-2 text-xs text-white/70">
                  <span aria-hidden="true">{sheetExpanded?"↓":"↑"}</span>{sheetExpanded?"Réduire":"Agrandir"}
                </button>
                <button type="button" onClick={clearSelection} className="min-h-[44px] text-xs text-white/65">Tout le réseau</button>
                <button type="button" onClick={()=>setPanelOpen(false)} aria-label="Masquer les détails" className="h-11 w-11 text-xl text-white/70">×</button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3">
                <NodeDetails node={selectedNode} network={fullNetwork} onSelect={selectNode} onClose={clearSelection} compact/>
              </div>
            </aside>}
          </>
        )}
      </section>
    );
  }

  // La scène occupe toute la page ; le titre et les commandes flottent au-dessus.
  const toolbarClass="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/15 bg-[#111317]/90 text-white/85 transition-colors hover:border-white/35 hover:bg-[#1b1e23] hover:text-white focus-visible:outline focus-visible:outline-[#FFB800] disabled:opacity-40";
  const explorerClass="flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg border border-white/20 bg-[#111317]/90 px-4 text-sm font-bold transition-colors hover:bg-[#1b1e23] focus-visible:outline focus-visible:outline-[#FFB800]";
  return (
    <section ref={screenRef} tabIndex={-1} aria-label="La Constellation"
      className="fixed inset-0 z-[60] overflow-hidden bg-[#08090b] text-white outline-none"
      style={{fontFamily:'"Space Grotesk", sans-serif'}}>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-5 py-4 lg:px-7">
        <div className="flex min-w-0 items-center gap-3 lg:gap-4">
          <Link to="/" aria-label="Retour à l’accueil" title="Retour à l’accueil"
            className="pointer-events-auto grid h-11 w-11 shrink-0 place-items-center rounded-lg text-xl text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]">←</Link>
          <h1 className="min-w-0 text-[clamp(1.45rem,2.65vw,2.65rem)] font-bold uppercase leading-none tracking-[-0.06em]"
            style={{textShadow:"0 2px 16px #08090b"}}>LA CONSTELLATION</h1>
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          {canFullscreen&&<button type="button" onClick={toggleFullscreen}
            title={nativeFullscreen?"Quitter le plein écran":"Plein écran"} aria-label={nativeFullscreen?"Quitter le plein écran":"Plein écran"}
            className={toolbarClass}><ScreenIcon exit={nativeFullscreen}/></button>}
          <button type="button" ref={panelToggleRef}
            onClick={()=>listMode?changeView():panelOpen?closePanel():setPanelOpen(true)}
            aria-controls="constellation-explorer" aria-expanded={listMode||panelOpen}
            className={explorerClass}>
            {listMode?"Carte":panelOpen?"Fermer":"Explorer"}
            {listMode?<span aria-hidden="true">↗</span>:panelOpen?<span aria-hidden="true" className="text-xl leading-none">×</span>:<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>}
          </button>
        </div>
      </header>

      {(error||fullscreenNotice||personLinkNotice)&&<div role="status" className="absolute left-5 top-[78px] z-30 flex max-w-[calc(100%_-_2.5rem)] items-center gap-3 rounded-lg border border-white/15 bg-[#111317] px-4 py-3 text-xs text-white/80">
        <span>{error||fullscreenNotice||personLinkNotice}</span>
        {error?<button type="button" onClick={refresh} className="shrink-0 underline">Réessayer</button>:<button type="button" onClick={()=>fullscreenNotice?setFullscreenNotice(""):updatePersonUrl("")} className="shrink-0 underline">Fermer</button>}
      </div>}

      {!listMode&&<div ref={hostRef} onPointerDownCapture={()=>holdDrift()} onWheelCapture={()=>holdDrift()} onKeyDownCapture={()=>holdDrift()}
        className={`absolute inset-0 overflow-hidden bg-[#08090b] ${panelOpen?"right-[368px]":""}`}>
        {!snapshot&&!error?<div role="status" className="absolute inset-0 grid place-items-center text-sm text-white/65">Chargement de la constellation…</div>
          :!snapshot&&error?<div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/55">Le réseau est momentanément indisponible.</div>
          :!graphData.nodes.length?<div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/55">Aucun film ne correspond à ce filtre.</div>
          :!webgl?<GraphFallback onList={()=>{setExpanded(true);setPanelOpen(true);setListMode(true);}}/>
          :size.width>0&&size.height>0&&<GraphBoundary onList={()=>{setExpanded(true);setPanelOpen(true);setListMode(true);}}>
            <Suspense fallback={<div role="status" className="absolute inset-0 grid place-items-center text-sm text-white/65">Ouverture de la vue 3D…</div>}>
              <ForceGraph3D ref={connectGraph} graphData={graphData} width={size.width} height={size.height}
                backgroundColor="#08090b" controlType="orbit" showNavInfo={false} nodeColor="color"
                nodeThreeObject={makeStar} nodeRelSize={4} nodeVal={graphNodeValue} nodeOpacity={0.96}
                nodeResolution={32} nodeLabel={graphNodeLabel} linkColor={linkColor}
                linkOpacity={selectedNode?0.72:0.60} linkThreeObject={makeBeam} linkThreeObjectExtend={false}
                linkPositionUpdate={positionBeam} linkWidth={0.5} enableNodeDrag={false} warmupTicks={35}
                cooldownTicks={200} onNodeClick={selectFromGraph} onLinkClick={selectLink} linkHoverPrecision={5}
                onBackgroundClick={selectCloud} onEngineStop={()=>{
                  if(focusRequestedPerson()){fitted.current=true;return;}
                  if(!fitted.current&&graphData.nodes.length){fitted.current=true;zoomToFit();}
                }}/>
              <DesktopMapLabels graph={graphInstance} graphNodes={graphData.nodes} size={size} network={network} selectedId={selectedNode?.id}
                neighbors={selectedNeighbors} query={query} group={desktopGroup}/>
            </Suspense>
          </GraphBoundary>}
      </div>}

      {!listMode&&webgl&&<div className={`absolute top-[88px] z-10 flex flex-col gap-1.5 ${panelOpen?"right-[382px]":"right-5 lg:right-7"}`}>
        <button type="button" className={toolbarClass} onClick={()=>zoomDesktop(1/1.35)} disabled={!graphData.nodes.length}
          title="Zoom avant" aria-label="Zoom avant"><span className="text-2xl">+</span></button>
        <button type="button" className={toolbarClass} onClick={()=>zoomDesktop(1.35)} disabled={!graphData.nodes.length}
          title="Zoom arrière" aria-label="Zoom arrière"><span className="text-2xl">−</span></button>
        <button type="button" className={toolbarClass} onClick={zoomToFit} disabled={!graphData.nodes.length}
          title="Recentrer tout le réseau" aria-label="Recentrer tout le réseau"><span className="text-xl">⌖</span></button>
        <button type="button" aria-pressed={ambientMotion} disabled={motionReduced}
          onClick={()=>{holdDrift();setDriftEnabled(v=>!v);}} className={`${toolbarClass} mt-2`}
          title={motionReduced?"Animations réduites selon vos préférences":ambientMotion?"Mettre la dérive en pause":"Reprendre la dérive"}
          aria-label={ambientMotion?"Mettre la dérive en pause":"Reprendre la dérive"}>
          {ambientMotion?<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 5v14M15 5v14"/></svg>:<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m9 5 10 7-10 7z"/></svg>}
        </button>
      </div>}

      {!listMode&&(selectedNode||query||role)&&<div className={`absolute z-10 left-7 flex flex-wrap items-center gap-2 ${error||fullscreenNotice||personLinkNotice?"top-[132px]":"top-[88px]"} ${panelOpen?"right-[435px]":"right-20"}`}>
        {selectedNode&&<>
          <button type="button" onClick={focusSelection} className="min-h-[40px] rounded-lg border border-white/15 bg-[#111317]/90 px-3 text-xs font-medium hover:bg-white/10">Cadrer</button>
          <button type="button" onClick={clearSelection} className="min-h-[40px] rounded-lg border border-white/15 bg-[#111317]/90 px-3 text-xs font-medium hover:bg-white/10">Tout le réseau</button>
        </>}
        {(query||role)&&<button type="button" onClick={()=>{setRole("");setQuery("");clearSelection();}} className="min-h-[40px] rounded-lg border border-white/15 bg-[#111317]/90 px-3 text-xs font-medium hover:bg-white/10">Effacer les filtres ×</button>}
      </div>}

      {!listMode&&<div className={`pointer-events-none absolute bottom-5 left-5 z-10 lg:left-7 ${panelOpen?"right-[380px]":"right-5"}`}>
        <div className="pointer-events-auto inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-white/10 bg-[#111317]/90 px-2 py-1 backdrop-blur-md" role="group" aria-label="Mettre un métier en évidence"
          onMouseLeave={()=>setHoverGroup("")}>
          {Object.entries(PALETTE).map(([key,item])=><button type="button" key={key} aria-pressed={pinnedGroup===key}
            onMouseEnter={()=>setHoverGroup(key)} onFocus={()=>setHoverGroup(key)} onBlur={()=>setHoverGroup("")}
            onClick={()=>setPinnedGroup(current=>current===key?"":key)}
            className={`flex min-h-[36px] items-center gap-2 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-[#FFB800] ${desktopGroup===key?"bg-white/10 text-white":desktopGroup?"text-white/40":"text-white/75"}`}>
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{backgroundColor:item.color}}/>{item.label}
          </button>)}
        </div>
      </div>}

      <aside ref={panelRef} id="constellation-explorer" aria-label="Explorer le réseau" aria-hidden={!panelOpen&&!listMode}
        className={listMode?"absolute inset-x-0 bottom-0 top-[80px] z-20 overflow-y-auto overscroll-contain bg-[#08090b]"
          :`absolute bottom-4 right-4 top-[84px] z-20 w-[340px] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#101115]/95 shadow-2xl backdrop-blur-xl transition-[transform,opacity] duration-300 motion-reduce:transition-none ${panelOpen?"translate-x-0 opacity-100":"pointer-events-none translate-x-[calc(100%+1rem)] opacity-0"}`}
        style={{scrollbarWidth:"thin",scrollbarColor:"#383b42 transparent"}}>
        <div className={listMode?"mx-auto w-full max-w-3xl px-6 pb-8 pt-5":"w-full p-4"}>
          {!listMode&&<div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">{selectedNode?"Sélection":"Explorer"}</h2>
            <div className="flex items-center gap-1">
              <button type="button" onClick={changeView} title="Ouvrir la vue liste" className="min-h-[36px] rounded-lg border border-white/10 px-2.5 text-xs text-white/70 hover:bg-white/10 hover:text-white">Liste ↗</button>
              <button type="button" onClick={closePanel} aria-label="Fermer le panneau" className="grid h-9 w-9 place-items-center rounded-lg text-xl text-white/60 hover:bg-white/10 hover:text-white">×</button>
            </div>
          </div>}
          {selectedNode?(
            <NodeDetails key={selectedNode.id} node={selectedNode} network={fullNetwork} onSelect={selectNode} onClose={clearSelection}/>
          ):<>
            <div className="mb-4 space-y-2.5">
              <div className="relative">
                <label htmlFor="constellation-search" className="sr-only">Rechercher une personne ou un film</label>
                <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
                <input id="constellation-search" type="search" value={query} onChange={e=>{clearSelection();setQuery(e.target.value);setExpanded(false);}}
                  placeholder="Un film, une personne…" className="min-h-[46px] w-full appearance-none rounded-lg border border-white/15 bg-white/[0.05] pl-10 pr-10 text-sm text-white placeholder:text-white/45 focus:border-[#FFB800] focus:outline-none [&::-webkit-search-cancel-button]:hidden"/>
                {query&&<button type="button" aria-label="Effacer la recherche" onClick={()=>{holdDrift();setQuery("");setExpanded(false);}}
                  className="absolute right-0 top-0 h-[46px] w-10 text-lg text-white/65 hover:text-white">×</button>}
              </div>
              <label htmlFor="constellation-role" className="sr-only">Filtrer par fonction</label>
              <select id="constellation-role" value={role} onChange={changeRole}
                className="min-h-[42px] w-full rounded-lg border border-white/15 bg-[#111317] px-3 text-sm text-white focus:border-[#FFB800] focus:outline-none">
                <option value="">Tous les métiers</option>
                {roleOptions.map(option=><option key={option} value={option}>{roleLabel(option)}</option>)}
              </select>
            </div>
            {snapshot?<BrowseList nodes={network.nodes} selectedId={selectedId} onSelect={selectNode}
              query={query} role={role} expanded={expanded} setExpanded={setExpanded} kind={browseKind}
              onKindChange={setBrowseKind} sort={browseSorts[browseKind]}
              onSortChange={value=>setBrowseSorts(current=>({...current,[browseKind]:value}))}/>
              :<p role="status" className="py-4 text-sm text-white/60">{error?"Réseau indisponible.":"Chargement du réseau…"}</p>}
          </>}
          <div className="mt-4 flex justify-end border-t border-white/10 pt-3">
            <button type="button" onClick={refresh} disabled={refreshing} className="min-h-[36px] text-xs text-white/55 underline-offset-4 hover:text-white hover:underline disabled:opacity-50">{refreshing?"Actualisation…":"Actualiser"}</button>
          </div>
        </div>
      </aside>
    </section>
  );
}
