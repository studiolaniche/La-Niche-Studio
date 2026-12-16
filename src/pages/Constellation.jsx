import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, EquirectangularReflectionMapping, Float32BufferAttribute, Mesh, MeshBasicMaterial, Points, ShaderMaterial, SRGBColorSpace, SphereGeometry, Sprite, SpriteMaterial, Vector3 } from "three";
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
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black p-6 text-center">
      <p className="max-w-sm text-sm text-white/65">La visualisation 3D n’est pas disponible sur cet appareil.</p>
      <button type="button" onClick={onList} className="border border-white/40 px-4 py-2 text-sm font-bold hover:bg-white hover:text-black">
        Explorer le réseau en liste
      </button>
    </div>
  );
}

// Une étoile est constituée d'un cœur de lumière et d'une diffraction douce.
// Ce motif original est généré en code, sans image ni élément d'un autre jeu.
function celestialFlareAlpha(x, y) {
  const r = Math.hypot(x, y);
  const ax = Math.abs(x), ay = Math.abs(y);
  const core = Math.exp(-Math.pow(r / 0.095, 2));
  const inner = 0.62 * Math.exp(-Math.pow(r / 0.19, 1.45));
  const horizontal = 0.56 * Math.exp(-ax / 0.34) * Math.exp(-Math.pow(ay / (0.018 + ax * 0.035), 2));
  const vertical = 0.78 * Math.exp(-ay / 0.46) * Math.exp(-Math.pow(ax / (0.017 + ay * 0.035), 2));
  const diagonal = 0.11 * Math.exp(-r / 0.31) *
    Math.exp(-Math.pow(Math.abs(ax - ay) / 0.025, 2));
  const edge = Math.pow(Math.max(0, 1 - r), 0.7);
  return Math.min(1, (core + inner + horizontal + vertical + diagonal) * edge);
}

function celestialHaloAlpha(x, y) {
  const r = Math.hypot(x, y);
  return Math.exp(-r * 5.2) * Math.max(0, 1 - r * r) ** 2;
}

function useLightTexture(profile) {
  const [texture, setTexture] = useState(null);
  useEffect(() => {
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
  }, [profile]);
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

function skyHash(x, y, z) {
  let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967295;
}
function skyNoise(x, y, z) {
  const ix=Math.floor(x), iy=Math.floor(y), iz=Math.floor(z);
  const dx=x-ix, dy=y-iy, dz=z-iz;
  const u=dx*dx*(3-2*dx), v=dy*dy*(3-2*dy), w=dz*dz*(3-2*dz);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const row=(j,k)=>lerp(skyHash(ix,iy+j,iz+k),skyHash(ix+1,iy+j,iz+k),u);
  return lerp(lerp(row(0,0),row(1,0),v),lerp(row(0,1),row(1,1),v),w);
}
function skyFbm(x,y,z) {
  let total=0, amplitude=0.54;
  for(let i=0;i<5;i++){
    total += skyNoise(x,y,z)*amplitude;
    x=x*2.08+7.13; y=y*2.08+13.71; z=z*2.08+3.83;
    amplitude*=0.49;
  }
  return total;
}
function nebulaColor(x, y, z) {
  const warp=skyFbm(x*3.1+3,y*3.1+7,z*3.1+13)-0.5;
  const fold=y+0.29*Math.sin(x*5+z*2)+warp*0.65+0.14*x;
  const belt=Math.exp(-Math.pow(fold/0.42,2));
  const wisps=skyFbm(x*6.8+warp*3.5,y*8.9+z*2.1,z*6.8);
  const fine=skyFbm(x*17+2,y*19+5,z*17+3);
  const crest=Math.max(0,(wisps+fine*0.24-0.43)*2.1);
  const shadow=Math.min(1,Math.max(0,(skyFbm(x*4.8+4,y*6.9+1,z*5.2+8)-0.30)*3.1));
  const density=Math.min(1,Math.pow(crest,1.35)*belt*(0.30+shadow*0.70));
  const secondary=Math.exp(-Math.pow((x*0.62+y*0.78+warp*0.65)/0.28,2))*
    Math.pow(Math.max(0,wisps-0.2),2.1)*0.46;
  // Détails à plusieurs échelles : filaments et sillons sombres, uniquement
  // là où la nébuleuse est déjà visible. Le ciel noir n'est pas éclairci.
  const threads=skyNoise(x*49+warp*12,y*78+z*9,z*49+2);
  const grain=skyNoise(x*127+11,y*145+3,z*127+17);
  const ridges=Math.pow(1-Math.abs(2*threads-1),5);
  const dust=Math.pow(Math.max(0,0.52-grain)*1.9,1.6);
  const texture=Math.max(0.6,0.83+ridges*0.36+grain*0.19-dust*0.34);
  const luminosity=Math.pow(Math.min(1,(density+secondary)*texture),0.94);
  const violet=0.5+0.5*Math.sin(x*6-z*3.6+warp*3);
  const cool=1-violet;
  // Un ciel bleu-violet spectral ; les noirs restent noirs, sans effet papier peint.
  return [Math.round(luminosity*(48+violet*82)),Math.round(luminosity*(39+cool*25)),
    Math.round(luminosity*(132+violet*40))];
}

async function createSpaceBackground(signal) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const clouds = document.createElement("canvas");
  // Plus de définition sans imposer le même coût aux petits écrans.
  clouds.width = window.innerWidth < 768 ? 640 : 896;
  clouds.height = clouds.width / 2;
  const cloudContext = clouds.getContext("2d");
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (cloudContext) {
    const data = cloudContext.createImageData(clouds.width, clouds.height);
    let sliceStart=performance.now();
    for (let y = 0; y < clouds.height; y++) {
      if(signal.aborted)return null;
      // Fragments de calcul courts : la carte et la recherche restent utilisables.
      if(y%4===0 && performance.now()-sliceStart>12){
        await new Promise(resolve=>window.setTimeout(resolve,0));
        if(signal.aborted)return null;
        sliceStart=performance.now();
      }
      const latitude = (y / (clouds.height - 1) - 0.5) * Math.PI;
      const cy = Math.sin(latitude), radius = Math.cos(latitude);
      for (let x = 0; x < clouds.width; x++) {
        const longitude = x / (clouds.width - 1) * Math.PI * 2;
        const color = nebulaColor(Math.cos(longitude) * radius, cy, Math.sin(longitude) * radius);
        const j = (y * clouds.width + x) * 4;
        data.data[j] = color[0]; data.data[j+1] = color[1]; data.data[j+2] = color[2]; data.data[j+3] = 255;
      }
    }
    cloudContext.putImageData(data, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(clouds, 0, 0, canvas.width, canvas.height);
  }
  if(signal.aborted)return null;
  const random = spaceRandom(28121901);
  for (let i = 0; i < 3600; i++) {
    const x = random() * canvas.width;
    const y = (0.5 + Math.asin(random() * 2 - 1) / Math.PI) * canvas.height;
    const bright = random() > 0.965;
    const radius = bright ? 0.48 + random() * 0.38 : 0.25 + random() * 0.32;
    const alpha = bright ? 0.38 + random() * 0.18 : 0.08 + Math.pow(random(), 2) * 0.24;
    context.fillStyle = `rgba(231,237,255,${alpha})`;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    // Pas de joint brutal sur la carte panoramique.
    if (x < radius || x > canvas.width - radius) {
      context.beginPath();
      context.arc(x < radius ? x + canvas.width : x - canvas.width, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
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
  const halfAngle=Math.min(vertical,horizontal)*0.82;
  return {center,distance:Math.max(125,(radius+11)*padding/Math.sin(halfAngle))};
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
const DRIFT_PERIOD_SECONDS = 110;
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
  return <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: node.color, boxShadow: `0 0 9px ${node.color}80` }} />;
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
  kind, onKindChange, sort, onSortChange }) {
  const listRef = useRef(null);
  const matches = useMemo(() => browseMatches(nodes, query, kind, sort), [nodes, query, kind, sort]);
  const shown = expanded ? matches : matches.slice(0, 12);
  const options = BROWSE_SORTS[kind] || BROWSE_SORTS.all;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [kind, sort, query, role]);

  return (
    <div className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{query ? "Résultats" : "Explorer"}</h2>
        <span aria-live="polite" className="text-xs tabular-nums text-white/55">
          {matches.length} {matches.length === 1 ? "résultat" : "résultats"}
        </span>
      </div>
      <div className="mb-3 flex flex-wrap gap-1">
        {[["all","Tout"],["film","Films"],["personne","Personnes"]].map(([value,label]) => (
          <button type="button" key={value} aria-pressed={kind === value}
            onClick={() => { onKindChange(value); setExpanded(false); }}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] ${kind === value ? "bg-white text-black" : "text-white/60 hover:bg-white/10 hover:text-white"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-3 border-b border-white/10 pb-3">
        <label htmlFor="constellation-browse-sort" className="shrink-0 text-[11px] font-medium text-white/55">Trier par</label>
        <select id="constellation-browse-sort" value={sort}
          onChange={event => onSortChange(event.target.value)}
          className="min-w-0 flex-1 rounded border border-white/15 bg-[#111113] px-2.5 py-2 text-xs font-medium text-white/90 hover:border-white/30 focus:border-[#FFB800] focus:outline-none">
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {!matches.length ? <p className="px-2 py-4 text-sm text-white/55">Aucun résultat.</p> : (
        <ul ref={listRef} className="max-h-[460px] space-y-0.5 overflow-y-auto pr-1"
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
      {matches.length > 12 && <button type="button" className="mt-3 border-b border-white/25 pb-1 text-xs font-medium text-white/70 hover:border-[#FFB800] hover:text-[#FFB800]" onClick={() => { setExpanded(!expanded); if (expanded && listRef.current) listRef.current.scrollTop = 0; }}>
        {expanded ? "Réduire la liste" : "Voir tous les résultats"}
      </button>}
    </div>
  );
}

function NodeDetails({ node, network, onSelect, onClose }) {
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
      <button type="button" onClick={onClose} className="mb-5 text-xs font-medium text-white/65 hover:text-[#FFB800]">← Tout le réseau</button>
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: node.color }}>
          <NodeDot node={node} /> {isFilm ? "Film sélectionné" : "Personne"}
        </span>
      </div>
      {isFilm && node.image && (
        <img src={node.image} alt="" className="mb-4 aspect-video w-full object-cover" loading="lazy"
          onError={e => { e.currentTarget.style.display = "none"; }} />
      )}
      <h2 className="break-words text-2xl font-bold leading-tight tracking-tight">{node.name}</h2>
      <p className="mt-2 text-sm text-white/65">
        {isFilm ? [node.year, node.genre].filter(Boolean).join(" · ") : node.roles.map(roleLabel).join(" · ")}
      </p>
      {destination && <Link to={destination} className="mt-4 flex items-center justify-between gap-2 bg-[#FFB800] px-4 py-3 text-sm font-bold text-black hover:bg-white">
        {isFilm ? "Voir le film" : "Voir la filmographie"} <span aria-hidden="true">↗</span>
      </Link>}
      {isFilm && !neighbors.length && <p className="mt-4 text-sm text-white/50">Le générique de ce film n’est pas encore renseigné.</p>}
      {neighbors.length > 0 && <>
        <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-white/55">{isFilm ? "Générique" : "Films associés"}</h3>
        <ul className="max-h-[420px] divide-y divide-white/10 overflow-y-auto" style={{ scrollbarWidth: "thin", scrollbarColor: "#3d3d47 transparent" }}>
          {neighbors.map(item => (
            <li key={item.node.id}>
              <button type="button" onClick={() => onSelect(item.node.id)} className="flex w-full items-start gap-2 py-2 text-left hover:text-[#FFB800]">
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
  return { selectedId: null, hasSelection: false, neighbors: new Set(), q: "", hoveredGroup: null };
}

function starTarget(node, state) {
  const active = state.selectedId === node.id;
  const neighbor = state.hasSelection && state.neighbors.has(node.id);
  const dim = state.hoveredGroup ? node.group !== state.hoveredGroup : state.hasSelection
    ? !neighbor
    : Boolean(state.q && !normalize(node.name).includes(state.q));
  const diameter = (node.type === "film" ? 16.5 : 10 + Math.min(2.5, node.degree * 0.6))
    * (active ? 1.48 : neighbor ? 1.15 : 1);
  return { opacity: dim ? (state.hoveredGroup ? 0.035 : state.hasSelection ? 0.065 : 0.12) : 1, diameter };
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
    float core = pow(face, 16.0);
    float halo = pow(face, 2.0);
    float ends = smoothstep(0.0,0.06,vAlong) * smoothstep(0.0,0.06,1.0-vAlong);
    vec3 color = mix(tint, vec3(0.92,0.96,1.0), core * 0.75);
    // Une faible onde de lumière parcourt le fil sélectionné uniquement.
    float p = fract(clock/4.5 + phase);
    float pulse = exp(-pow((vAlong-p)/0.105,2.0)) *
                  smoothstep(0.0,0.12,p) * smoothstep(0.0,0.12,1.0-p) * pulseStrength;
    color = mix(color,vec3(1.0,0.98,0.92),0.27*pulse*core);
    float alpha = ((halo * 0.15 + core * 0.78) * power + pulse*core*0.27) * ends;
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
  const active = state.hasSelection && (from === state.selectedId || to === state.selectedId);
  return {
    tint: active ? "#FFDA99" : "#729EFF",
    power: state.hoveredGroup ? 0.035 : state.hasSelection ? (active ? 1.05 : 0.055) : 0.72,
    pulse: active && !state.hoveredGroup ? 1 : 0,
  };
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

export default function Constellation() {
  const { snapshot, error, connected, refreshing, refresh } = useLiveNetwork();
  const [role, setRole] = useState("");
  const [hoveredGroup, setHoveredGroup] = useState(null);
  const [excludedGroups, setExcludedGroups] = useState(() => new Set());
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
  const [panelOpen, setPanelOpen] = useState(() => typeof window !== "undefined" && window.innerWidth >= 768);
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
  }, [panelOpen, listMode]);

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
  const [webgl] = useState(hasWebGL);
  const starTexture = useLightTexture(celestialHaloAlpha);
  const flareTexture = useLightTexture(celestialFlareAlpha);
  const [hostRef, size] = useGraphSize(!listMode);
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
    instance.d3Force("link")
  ?.distance(link => 25 + (planetSeed(link.id) / (999 / 71)) * 60)
  .strength(0.35);
    instance.d3Force("lbv-center", centerAttraction());
    instance.d3ReheatSimulation?.();
  }, []);
  const fitted = useRef(false);
  const previousGraph = useRef(null);
  const reducedMotion = useRef(motionReduced);
  const ambientMotion = driftEnabled && !motionReduced;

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
    const previous = scene.background;
    let texture = null;
    const controller = new AbortController();
    const compact = window.innerWidth < 768;
    const dustLayers = [
      createDustLayer({count:compact?120:260,near:95,far:410,seed:1627,brightness:0.22,tint:"#A5B9E6"}),
      createDustLayer({count:compact?210:460,near:420,far:1250,seed:8323,brightness:0.32,tint:"#C6D9F9"}),
    ];
    dustLayers.forEach(layer=>scene.add(layer));
    createSpaceBackground(controller.signal).then(result=>{
      if(!result)return;
      if(controller.signal.aborted){result.dispose();return;}
      texture=result;
      scene.background=texture;
    }).catch(error=>{
      if(!controller.signal.aborted)console.warn("Constellation : fond spatial indisponible.",error);
    });
    return () => {
      controller.abort();
      if (texture && scene.background === texture) scene.background = previous;
      texture?.dispose();
      dustLayers.forEach(layer=>{scene.remove(layer);layer.geometry.dispose();layer.material.dispose();});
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
  const roleNetwork = useMemo(() => role ? buildNetwork(snapshot, role) : fullNetwork, [role, snapshot, fullNetwork]);
  const network = useMemo(() => {
    if (!excludedGroups.size) return roleNetwork;
    const nodes = roleNetwork.nodes.filter(node => !excludedGroups.has(node.group));
    const ids = new Set(nodes.map(node => node.id));
    return { nodes, links: roleNetwork.links.filter(link => ids.has(link.source) && ids.has(link.target)) };
  }, [roleNetwork, excludedGroups]);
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
  const paintStar = useCallback((star, node, now) => {
    const transition = starTransitions.current.get(node.id);
    const value = transition ? sampleStar(transition, now) : starTarget(node, appearance.current);
    const motion = surfaceMotion(node, readMotionClock(motionClock.current, now), star.userData.lbvSeed);
    const radius = value.diameter / 2;
    if (star.scale.x !== radius) star.scale.setScalar(radius);
    for (const child of star.children) {
      if (!child.userData?.lbvHalo) continue;
      const breath = child.userData.lbvFlare ? motion.coreBreath : motion.haloBreath;
      child.material.opacity = value.opacity * Math.min(1, child.userData.lbvHaloStrength * breath);
      // Quelques degrés de scintillement très lent, sans flash.
      if (child.userData.lbvFlare) child.material.rotation = child.userData.lbvAngle + motion.rotation * 0.07;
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
      { texture: starTexture, scale: isFilm ? 10.1 : 8.1, strength: isFilm ? 0.78 : 0.75, white: 0.025, order: -3 },
      { texture: starTexture, scale: isFilm ? 5.5 : 4.6, strength: 1.0, white: 0.12, order: -2 },
      { texture: flareTexture, scale: isFilm ? 5.4 : 4.0, strength: 0.97, white: isFilm ? 0.76 : 0.83, order: -1, flare: true },
    ];
    for (const layer of layers) {
      if (!layer.texture) continue;
      const sprite = new Sprite(new SpriteMaterial({
        map: layer.texture.clone(),
        blending: AdditiveBlending, transparent: true, depthWrite: false,
        color: tint.clone().lerp(white, layer.white), opacity: layer.strength, toneMapped: false,
      }));
      sprite.material.map.needsUpdate = true;
      sprite.scale.set(layer.scale, layer.scale, 1);
      sprite.renderOrder = layer.order;
      sprite.userData.lbvHalo = true;
      sprite.userData.lbvHaloStrength = layer.strength;
      sprite.userData.lbvFlare = Boolean(layer.flare);
      sprite.userData.lbvAngle = (star.userData.lbvSeed % 2 - 1) * 0.045;
      sprite.raycast = () => {};
      star.add(sprite);
    }
    paintStar(star, node, performance.now());
    star.onBeforeRender = () => paintStar(star, node, performance.now());
    return star;
  }, [starTexture, flareTexture, paintStar]);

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
    const beam = new Mesh(new CylinderGeometry(1.7,1.7,1,16,1,true), material);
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
    const next = { selectedId, hasSelection: Boolean(selectedNode), neighbors: selectedNeighbors, q, hoveredGroup };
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
  }, [selectedId, selectedNode, selectedNeighbors, q, hoveredGroup, graphData, paintStar]);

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
  const clearSelection = () => { holdDrift(); setSelectedId(null); };

  useEffect(() => {
    if (!selectedId) return;
    const onKey = event => { if (event.key === "Escape") { holdDrift(); setSelectedId(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, holdDrift]);

  function selectNode(id) {
    const node = fullNetwork.nodes.find(n => n.id === id);
    if (!node) return;
    if (excludedGroups.has((roleNetwork.nodes.find(n => n.id === id) || node).group)) return;
    // Un film sélectionné affiche son générique complet, même après un filtre métier.
    if (!network.nodes.some(n => n.id === id) || (node.type === "film" && role)) {
      setRole("");
    }
    holdDrift();
    setSelectedId(id);
    setPanelOpen(true);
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
      if (films.length === 1 && network.nodes.some(n => n.id === films[0])) {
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
    holdDrift();
    fitted.current = false;
    setRole(event.target.value);
    setSelectedId(null);
  };
  const changeView = () => {
    holdDrift();
    fitted.current = false;
    if (!listMode) { setExpanded(true); setPanelOpen(true); }
    setListMode(value => !value);
  };

  return (
    <section ref={screenRef} tabIndex={-1} aria-label="La Constellation"
      className="fixed inset-0 z-[60] flex h-[100dvh] w-full flex-col overflow-hidden bg-black text-white outline-none"
      style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
      <header className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black px-3 py-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <Link to="/" className="shrink-0 rounded px-2 py-2 text-sm text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]" aria-label="Quitter la Constellation">
            <span aria-hidden="true">←</span><span className="ml-1 hidden sm:inline">Accueil</span>
          </Link>
          <h1 className="min-w-0 text-[clamp(1rem,3vw,2.4rem)] font-bold uppercase leading-none tracking-[-0.06em]">LA CONSTELLATION.</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {webgl && <button type="button" onClick={changeView} title={listMode ? "Vue 3D" : "Vue liste"}
            className="rounded border border-white/15 px-2.5 py-2 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]">
            {listMode ? "Vue 3D" : "Liste"}
          </button>}
          {canFullscreen && <button type="button" onClick={toggleFullscreen}
            title={nativeFullscreen ? "Quitter le plein écran" : "Plein écran"}
            aria-label={nativeFullscreen ? "Quitter le plein écran" : "Plein écran"}
            className="flex items-center gap-2 rounded border border-white/15 p-2 text-xs text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]">
            <ScreenIcon exit={nativeFullscreen}/><span className="hidden lg:inline">{nativeFullscreen ? "Quitter le plein écran" : "Plein écran"}</span>
          </button>}
          {!listMode && <button ref={panelToggleRef} type="button"
            onClick={() => panelOpen ? closePanel() : setPanelOpen(true)}
            aria-controls="constellation-explorer" aria-expanded={panelOpen}
            aria-label={panelOpen ? "Rétracter le panneau Explorer" : "Ouvrir le panneau Explorer"}
            className="flex items-center gap-2 rounded border border-white/20 p-2 text-xs font-bold hover:bg-white/10 focus-visible:outline focus-visible:outline-[#FFB800]">
            <PanelIcon open={panelOpen}/><span className="hidden sm:inline">{panelOpen ? "Rétracter" : "Explorer"}</span>
          </button>}
        </div>
      </header>
      {(error || fullscreenNotice) && <div role="status" className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black px-4 py-2 text-xs text-white/75">
        <span>{error || fullscreenNotice}</span>
        {error ? <button type="button" onClick={refresh} className="underline hover:text-[#FFB800]">Réessayer</button>
          : <button type="button" onClick={() => setFullscreenNotice("")} className="underline">Fermer</button>}
      </div>}

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {!listMode && <div ref={hostRef} onPointerDownCapture={() => holdDrift()} onWheelCapture={() => holdDrift()} onKeyDownCapture={() => holdDrift()} className={`absolute inset-0 overflow-hidden bg-black ${panelOpen ? "md:right-[360px]" : ""}`}>
              {!snapshot && !error ? (
                <div role="status" className="absolute inset-0 flex items-center justify-center p-4 text-sm text-white/65">Chargement de la constellation…</div>
              ) : !snapshot && error ? (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/55">Le réseau est momentanément indisponible.</div>
              ) : !graphData.nodes.length ? (
                <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/55">Aucun film ne correspond à ce filtre.</div>
              ) : !webgl ? (
                <GraphFallback onList={() => { setExpanded(true); setPanelOpen(true); setListMode(true); }} />
              ) : size.width > 0 && size.height > 0 && (
                <GraphBoundary onList={() => { setExpanded(true); setPanelOpen(true); setListMode(true); }}>
                  <Suspense fallback={<div role="status" className="absolute inset-0 grid place-items-center text-sm text-white/65">Ouverture de la vue 3D…</div>}>
                    <ForceGraph3D
                      ref={connectGraph}
                      graphData={graphData}
                      width={size.width}
                      height={size.height}
                      backgroundColor="#000000"
                      controlType="orbit"
                      showNavInfo={false}
                      nodeColor="color"
                      nodeThreeObject={makeStar}
                      nodeRelSize={4}
                      nodeVal={graphNodeValue}
                      nodeOpacity={0.96}
                      nodeResolution={32}
                      nodeLabel={graphNodeLabel}
                      linkColor={linkColor}
                      linkOpacity={selectedNode ? 0.72 : 0.60}
                      linkThreeObject={makeBeam}
                      linkThreeObjectExtend={false}
                      linkPositionUpdate={positionBeam}
                      linkWidth={0.5}
                      enableNodeDrag={false}
                      warmupTicks={35}
                      cooldownTicks={200}
                      onNodeClick={selectFromGraph}
                      onLinkClick={selectLink}
                      linkHoverPrecision={5}
                      onBackgroundClick={selectCloud}
                      onEngineStop={() => {
                        if (!fitted.current && graphData.nodes.length) {
                          fitted.current = true;
                          zoomToFit();
                        }
                      }}
                    />
                  </Suspense>
                </GraphBoundary>
              )}

        </div>}

        {!listMode && webgl && <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%_-_1.5rem)] flex-wrap gap-2 sm:left-5 sm:top-5">
          <button type="button" onClick={zoomToFit} disabled={!graphData.nodes.length}
            className="rounded border border-white/20 bg-black/80 px-3 py-2 text-xs font-medium text-white hover:border-[#FFB800] hover:text-[#FFB800] disabled:opacity-40 focus-visible:outline focus-visible:outline-[#FFB800]">Recentrer</button>
          <button type="button" aria-pressed={ambientMotion} disabled={motionReduced}
            onClick={() => { holdDrift(); setDriftEnabled(value => !value); }}
            title={motionReduced ? "Animations réduites selon vos préférences système" : "Activer ou mettre en pause la dérive et les animations des astres"}
            className={`flex items-center gap-2 rounded border bg-black/80 px-3 py-2 text-xs font-medium focus-visible:outline focus-visible:outline-[#FFB800] disabled:opacity-40 ${ambientMotion ? "border-white/30 text-white hover:border-[#FFB800]" : "border-white/15 text-white/55 hover:text-white"}`}>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${ambientMotion ? "bg-[#00C49A] shadow-[0_0_8px_#00C49A]" : "bg-white/35"}`}/>
            {ambientMotion ? "Dérive active" : "Dérive en pause"}
          </button>
          {selectedNode && <button type="button" onClick={focusSelection}
            className="rounded border border-[#FFB800]/45 bg-black/80 px-3 py-2 text-xs font-medium text-[#FFB800] hover:bg-[#FFB800] hover:text-black focus-visible:outline focus-visible:outline-[#FFB800]">Cadrer la sélection</button>}
          {selectedNode && <button type="button" onClick={clearSelection}
            className="rounded border border-white/20 bg-black/80 px-3 py-2 text-xs text-white/75 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]">Tout le réseau</button>}
        </div>}

        {!listMode && <div className={`pointer-events-none absolute bottom-3 left-3 right-3 z-10 sm:bottom-5 sm:left-5 ${panelOpen ? "max-md:hidden md:right-[380px]" : "md:right-5"}`}>
          {selectedNode && <div className="mb-3 inline-block max-w-full rounded border border-white/15 bg-black/80 px-3 py-2 text-sm font-bold backdrop-blur-md" style={{ color: selectedNode.color }}>{selectedNode.name}</div>}
          <div className="pointer-events-auto inline-flex max-w-full flex-wrap gap-x-4 gap-y-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[10px] text-white/85 backdrop-blur-md sm:text-xs">
            {Object.entries(PALETTE).map(([group, item]) => {
              const excluded = excludedGroups.has(group);
              return <button key={group} type="button" aria-pressed={!excluded}
                title={`${excluded ? "Afficher" : "Masquer"} : ${item.label}`}
                onPointerEnter={event => { if (event.pointerType === "mouse" && !excluded) setHoveredGroup(group); }}
                onPointerLeave={() => setHoveredGroup(null)}
                onBlur={() => setHoveredGroup(null)}
                onClick={() => {
                  holdDrift();
                  setHoveredGroup(null);
                  if (!excluded && selectedNode?.group === group) setSelectedId(null);
                  setExcludedGroups(current => {
                    const next = new Set(current);
                    if (next.has(group)) next.delete(group); else next.add(group);
                    return next;
                  });
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded transition-opacity focus-visible:outline focus-visible:outline-[#FFB800] ${excluded ? "opacity-35 line-through" : hoveredGroup && hoveredGroup !== group ? "opacity-50" : "opacity-100"}`}>
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color, boxShadow: excluded ? "none" : `0 0 9px ${item.color}70` }} />{item.label}
              </button>;
            })}
          </div>
          <p className="ml-3 mt-2 hidden text-[10px] text-white/50 sm:block">Survoler une catégorie pour la mettre en évidence · cliquer pour la masquer ou la réafficher. Glisser pour tourner · zoomer à la molette. La dérive reprend doucement après 1,8 s d’inactivité.</p>
        </div>}

        <aside ref={panelRef} id="constellation-explorer" aria-label="Explorer le réseau"
          aria-hidden={!panelOpen && !listMode}
          className={listMode
            ? "absolute inset-0 z-20 overflow-y-auto overscroll-contain bg-black"
            : `absolute inset-x-0 bottom-0 z-20 flex max-h-[60%] flex-col overflow-y-auto overscroll-contain rounded-t-2xl border-t border-white/15 bg-[#09090b]/95 shadow-2xl transition-[transform,opacity] duration-300 ease-in-out backdrop-blur-xl motion-reduce:transition-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[360px] md:rounded-none md:border-l md:border-t-0 ${panelOpen ? "translate-y-0 opacity-100 md:translate-x-0" : "pointer-events-none translate-y-full opacity-0 md:translate-x-full md:translate-y-0"}`}>
          <div className={listMode ? "mx-auto w-full max-w-3xl px-5 py-6 sm:px-8" : "min-h-0 w-full px-4 pb-5 pt-4 sm:px-5"}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-white/55">Explorer le réseau</h2>
              {!listMode && <button type="button" onClick={closePanel} aria-label="Rétracter le panneau"
                className="rounded px-2 py-1 text-xl leading-none text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-[#FFB800]">×</button>}
            </div>
            <div className="mb-5 space-y-3">
              <div className="relative">
                <label htmlFor="constellation-search" className="sr-only">Rechercher une personne ou un film</label>
                <span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-[60%] rounded-full border-[1.5px] border-white/55 after:absolute after:-bottom-1 after:-right-1 after:h-[5px] after:w-[1.5px] after:-rotate-45 after:bg-white/55"/>
                <input id="constellation-search" type="search" value={query} onChange={e => { holdDrift(); setQuery(e.target.value); setSelectedId(null); setExpanded(false); }}
                  placeholder="Un film, une personne…" className="w-full appearance-none rounded-md border border-white/15 bg-white/[0.055] py-3 pl-11 pr-10 text-sm text-white placeholder:text-white/45 focus:border-[#FFB800] focus:outline-none [&::-webkit-search-cancel-button]:hidden"/>
                {query && <button type="button" aria-label="Effacer la recherche" onClick={() => { holdDrift(); setQuery(""); setExpanded(false); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-lg text-white/55 hover:bg-white/10 hover:text-white">×</button>}
              </div>
              <label htmlFor="constellation-role" className="sr-only">Filtrer par fonction</label>
              <select id="constellation-role" value={role} onChange={changeRole}
                className="h-10 w-full rounded-md border border-white/15 bg-[#111113] px-3 text-xs text-white focus:border-[#FFB800] focus:outline-none">
                <option value="">Tous les métiers</option>
                {roleOptions.map(option => <option key={option} value={option}>{roleLabel(option)}</option>)}
              </select>
            </div>
            {selectedNode ? (
              <NodeDetails key={selectedNode.id} node={selectedNode} network={fullNetwork} onSelect={selectNode} onClose={clearSelection} />
            ) : snapshot ? (
              <BrowseList nodes={network.nodes} selectedId={selectedId} onSelect={selectNode}
                query={query} role={role} expanded={expanded} setExpanded={setExpanded}
                kind={browseKind} onKindChange={setBrowseKind} sort={browseSorts[browseKind]}
                onSortChange={value => setBrowseSorts(current => ({ ...current, [browseKind]: value }))}
              />
            ) : <p role="status" className="py-4 text-sm text-white/60">{error ? "Réseau indisponible." : "Chargement du réseau…"}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4 text-[11px] text-white/50">
              <span>{fullNetwork.nodes.length} éléments · {fullNetwork.links.length} connexions</span>
              <button type="button" onClick={refresh} disabled={refreshing} className="underline underline-offset-4 hover:text-white disabled:opacity-60">
                {refreshing ? "Actualisation…" : connected ? "Actualiser" : "Actualiser maintenant"}
              </button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-white/45">Les couleurs indiquent la fonction principale dans la sélection. Une personne peut exercer plusieurs métiers.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
