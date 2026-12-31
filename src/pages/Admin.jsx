import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Eye, FileText,
  Film, LayoutDashboard, LayoutGrid, LogOut, Mail, Pencil, Plus, RefreshCw, Search,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";

const PANEL = "rounded-xl border border-white/10 bg-[#111111]";
const MUTED = "text-[#a5a5a5]";
const BUTTON = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm font-medium text-white transition-colors hover:border-white/50 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800]";
const PRIMARY = "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-md bg-[#FFB800] px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-[#ffd16a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB800]";
const INPUT = "min-h-[42px] min-w-0 w-full rounded-md border border-white/20 bg-[#0b0b0b] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]";

function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
}
function formatTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function dateValue(value) { return new Date(value || 0).getTime() || 0; }
function formatNumber(value) { return value == null ? "—" : value.toLocaleString("fr-FR"); }

const DATASETS = [
  { key: "films", title: "Films", fields: "id,titre,slug,annee,genre,status,realisateur_1,realisateur_2,miniature_url,is_published,created_at,updated_at", order: "created_at" },
  { key: "editos", title: "Éditos", fields: "*", order: "created_at" },
  { key: "views", title: "Consultations", table: "film_views", fields: "id,film_id,viewed_at", order: "viewed_at" },
  { key: "windows", title: "Ajouts à Ma fenêtre", table: "film_windows", fields: "id,film_id,created_at", order: "created_at" },
];

// Supabase limite le nombre de lignes par réponse. Ne plus compter uniquement
// la première page : on ne demande que les colonnes utilisées.
async function fetchAll(dataset) {
  const size = 500;
  const rows = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase.from(dataset.table || dataset.key)
      .select(dataset.fields)
      .order(dataset.order, { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + size - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < size) return rows;
  }
}

function countByFilm(rows) {
  const counts = new Map();
  for (const row of rows) {
    if (row.film_id) counts.set(row.film_id, (counts.get(row.film_id) || 0) + 1);
  }
  return counts;
}

function Thumbnail({ film, small = false }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [film.miniature_url]);
  return <div className={`grid shrink-0 place-items-center overflow-hidden rounded-md border border-white/10 bg-[#202020] text-white/40 ${small ? "h-10 w-16" : "h-14 w-[88px]"}`}>
    {film.miniature_url && !failed
      ? <img src={film.miniature_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      : <Film size={19} aria-hidden="true" />}
  </div>;
}

function Publication({ film }) {
  return <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${film.is_published ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-200"}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
    {film.is_published ? "Publié" : "Brouillon"}
  </span>;
}

const navigation = [
  { key: "overview", label: "Tableau de bord", Icon: LayoutDashboard, to: "/admin" },
  { key: "films", label: "Films", Icon: Film, to: "/admin?section=films" },
  { key: "programme", label: "Programmation", Icon: CalendarDays, to: "/admin/programmation" },
  { key: "newsletter", label: "Newsletter", Icon: Mail, to: "/admin/newsletter" },
  { key: "editos", label: "Éditos", Icon: FileText, to: "/admin/editos" },
  { key: "audience", label: "Audience", Icon: Activity, to: "/admin?section=audience" },
  { key: "stats", label: "Statistiques", Icon: BarChart3, to: "/admin/stats" },
];

function Sidebar({ section, user, onLogout, loggingOut }) {
  return <aside className="min-w-0 border-white/10 bg-[#101010] lg:sticky lg:top-4 lg:self-start lg:rounded-xl lg:border">
    <div className="hidden border-b border-white/10 px-5 py-5 lg:block">
      <Link to="/admin" className="block text-lg font-bold leading-tight tracking-tight">La Baie Vitrée</Link>
      <p className={`mt-1 text-xs ${MUTED}`}>Administration</p>
    </div>
    <div className="flex flex-col p-2 lg:p-3">
      <nav aria-label="Administration" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col">
        {navigation.map(({ key, label, Icon, to }) => (
          <Link key={key} to={to} aria-current={section === key ? "page" : undefined}
            className={`flex min-h-[44px] min-w-0 items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB800] lg:gap-3 lg:px-3 ${section === key ? "bg-[#292312] text-[#FFB800]" : "text-[#d0d0d0] hover:bg-white/5 hover:text-white"}`}>
            <Icon size={18} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
    <div className="border-t border-white/10 p-3 lg:p-4">
      <Link to="/" className="flex min-h-[40px] items-center gap-2 rounded-md px-2 text-sm text-white/80 hover:bg-white/5">
        <ArrowUpRight size={17} aria-hidden="true" /> Voir le site
      </Link>
      <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-3">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2b2b2b] text-sm font-bold text-[#FFB800]" aria-hidden="true">
          {(user?.email || "A").slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium" title={user?.email}>{user?.email || "Administrateur"}</p>
          <p className={`mt-1 text-xs ${MUTED}`}>Administrateur</p>
        </div>
      </div>
      <button type="button" onClick={onLogout} disabled={loggingOut}
        className="mt-2 flex min-h-[40px] w-full items-center gap-2 rounded-md px-2 text-sm text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-50">
        <LogOut size={17} aria-hidden="true" /> {loggingOut ? "Déconnexion…" : "Déconnexion"}
      </button>
    </div>
  </aside>;
}

function StatCard({ label, value, detail, Icon, onClick, to }) {
  const body = <><div className="flex items-start justify-between gap-2">
    <p className="text-sm font-medium text-[#c3c3c3]">{label}</p>
    <Icon size={19} strokeWidth={1.7} className="shrink-0 text-[#FFB800]" aria-hidden="true"/>
  </div>
    <p className="mt-4 text-3xl font-semibold leading-none tabular-nums tracking-tight sm:text-4xl">{formatNumber(value)}</p>
    {detail && <p className={`mt-3 text-xs leading-relaxed ${MUTED}`}>{detail}</p>}
  </>;
  const style = `${PANEL} min-w-0 p-4 text-left transition-colors hover:border-white/25 sm:p-5`;
  if (to) return <Link to={to} className={style}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={style}>{body}</button>;
  return <div className={style}>{body}</div>;
}

function Panel({ title, action, children }) {
  return <section className={`${PANEL} min-w-0`}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-4 sm:px-5">
      <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
      {action}
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </section>;
}
const TextLink = ({ to, children }) => <Link className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FFB800] hover:underline underline-offset-4" to={to}>{children}<ArrowRight size={14} aria-hidden="true"/></Link>;

function Ranking({ items, value, meta, suffix = "", unavailable }) {
  if (unavailable) return <p className={`text-sm ${MUTED}`}>Données indisponibles.</p>;
  if (!items.length) return <p className={`text-sm ${MUTED}`}>Aucune donnée pour le moment.</p>;
  const max = Math.max(1, ...items.map(value));
  return <ul className="divide-y divide-white/10">
    {items.map(film => <li key={film.id} className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words text-sm font-medium">{film.titre || "Sans titre"}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatNumber(value(film))}{suffix}</span>
      </div>
      {meta && <p className={`mt-1 text-xs ${MUTED}`}>{meta(film)}</p>}
      <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#FFB800]" style={{ width: `${value(film) / max * 100}%` }} />
      </div>
    </li>)}
  </ul>;
}

function RecentWindows({ windows, films, unavailable }) {
  const titles = useMemo(() => new Map(films.map(film => [film.id, film.titre])), [films]);
  if (unavailable) return <p className={`text-sm ${MUTED}`}>Données indisponibles.</p>;
  if (!windows.length) return <p className={`text-sm ${MUTED}`}>Aucun ajout récent.</p>;
  return <ul className="divide-y divide-white/10">
    {windows.slice(0, 6).map(item => <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-white/5 text-[#FFB800]"><LayoutGrid size={16} aria-hidden="true"/></span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium">{titles.get(item.film_id) || "Film inconnu"}</p>
        <p className={`mt-1 text-xs tabular-nums ${MUTED}`}>{formatDate(item.created_at)} · {formatTime(item.created_at)}</p>
      </div>
    </li>)}
  </ul>;
}

function RecentFilms({ films, error }) {
  const recent = [...films].sort((a,b) => dateValue(b.updated_at || b.created_at) - dateValue(a.updated_at || a.created_at)).slice(0, 5);
  if (error) return <p className={`text-sm ${MUTED}`}>Films indisponibles.</p>;
  if (!recent.length) return <p className={`text-sm ${MUTED}`}>Aucun film.</p>;
  return <ul className="divide-y divide-white/10">
    {recent.map(film => <li key={film.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
      <Thumbnail film={film} small/>
      <div className="min-w-[100px] flex-1">
        <p className="break-words text-sm font-semibold">{film.titre || "Sans titre"}</p>
        <p className={`mt-1 text-xs ${MUTED}`}>{formatDate(film.updated_at || film.created_at)}</p>
      </div>
      <Publication film={film}/>
      <Link to={`/admin/films/${film.id}/edit`} title={`Modifier ${film.titre || "le film"}`} aria-label={`Modifier ${film.titre || "le film"}`}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-white/15 text-white/80 hover:border-[#FFB800] hover:text-[#FFB800]"><Pencil size={16} aria-hidden="true"/></Link>
    </li>)}
  </ul>;
}

function FilmRow({ film, views, windows }) {
  const directors = [film.realisateur_1, film.realisateur_2].filter(Boolean).join(" & ");
  return <div className="grid gap-3 border-b border-white/10 px-4 py-4 last:border-b-0 sm:px-5 xl:grid-cols-[minmax(0,2fr)_minmax(86px,.75fr)_minmax(95px,.75fr)_minmax(92px,.7fr)_148px] xl:items-center xl:gap-3">
    <div className="flex min-w-0 items-center gap-3">
      <Thumbnail film={film}/>
      <div className="min-w-0">
        <h3 className="break-words text-sm font-semibold">{film.titre || "Sans titre"}</h3>
        <p className={`mt-1 break-words text-xs ${MUTED}`}>{[directors, film.annee, film.genre].filter(Boolean).join(" · ") || "—"}</p>
        {film.status && <p className={`mt-1 break-words text-xs ${MUTED}`}>{film.status}</p>}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2"><Publication film={film}/></div>
    <div className="flex flex-wrap gap-3 text-xs tabular-nums text-[#b8b8b8] xl:flex-col xl:gap-1">
      <span className="flex items-center gap-1.5"><Eye size={14} aria-hidden="true"/> {formatNumber(views)} <span className="xl:sr-only">consultations</span></span>
      <span className="flex items-center gap-1.5"><LayoutGrid size={14} aria-hidden="true"/> {formatNumber(windows)} <span className="xl:sr-only">ajouts</span></span>
    </div>
    <div className={`text-xs tabular-nums ${MUTED}`}><span className="xl:sr-only">Modifié : </span>{formatDate(film.updated_at || film.created_at)}<span className="block mt-1 text-[11px]">Ajout : {formatDate(film.created_at)}</span></div>
    <div className="flex flex-wrap items-center gap-2">
      {film.is_published && <Link to={`/film/${film.slug || film.id}`} aria-label={`Voir ${film.titre || "le film"} sur le site`} title="Voir sur le site"
        className={BUTTON}><ArrowUpRight size={15} aria-hidden="true"/><span className="xl:sr-only">Voir</span></Link>}
      <Link to={`/admin/films/${film.id}/edit`} className={BUTTON}><Pencil size={15} aria-hidden="true"/>Modifier</Link>
    </div>
  </div>;
}

function FilmManager({ films, viewsByFilm, windowsByFilm, errors, filters, setFilters, resetFilters }) {
  const { query, publishFilter, yearFilter, statusFilter, sortMode } = filters;
  const update = (key, value) => setFilters(current => ({ ...current, [key]: value }));
  const years = useMemo(() => [...new Set(films.map(f=>f.annee).filter(Boolean).map(String))].sort((a,b)=>Number(b)-Number(a)), [films]);
  const statuses = useMemo(() => [...new Set(films.map(f=>f.status).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,"fr")), [films]);
  const filtered = useMemo(() => {
    const q = normalizeText(query);
    const result = films.filter(film => {
      const match = !q || [film.titre, film.realisateur_1, film.realisateur_2, film.genre, film.status, film.annee].some(value=>normalizeText(value).includes(q));
      return match && (publishFilter === "all" || (publishFilter === "published" ? film.is_published : !film.is_published))
        && (yearFilter === "all" || String(film.annee || "") === yearFilter)
        && (statusFilter === "all" || String(film.status || "") === statusFilter);
    });
    return result.sort((a,b) => {
      if (sortMode === "created_asc") return dateValue(a.created_at)-dateValue(b.created_at);
      if (sortMode === "updated_desc") return dateValue(b.updated_at)-dateValue(a.updated_at);
      if (sortMode === "updated_asc") return dateValue(a.updated_at)-dateValue(b.updated_at);
      if (sortMode === "title_asc") return String(a.titre || "").localeCompare(String(b.titre || ""),"fr");
      if (sortMode === "year_desc") return (Number(b.annee)||0)-(Number(a.annee)||0);
      return dateValue(b.created_at)-dateValue(a.created_at);
    });
  }, [films, query, publishFilter, yearFilter, statusFilter, sortMode]);

  return <section className={PANEL}>
    <div className="border-b border-white/10 p-4 sm:p-5">
      <div className="flex flex-wrap gap-1 rounded-md bg-[#090909] p-1" role="group" aria-label="Publication des films">
        {[["all","Tous",films.length], ["published","Publiés",films.filter(f=>f.is_published).length], ["draft","Brouillons",films.filter(f=>!f.is_published).length]].map(([key,label,count])=>(
          <button key={key} type="button" aria-pressed={publishFilter === key} onClick={()=>update("publishFilter",key)}
            className={`min-h-[40px] rounded px-3 py-2 text-sm font-medium ${publishFilter===key?"bg-[#282313] text-[#FFB800]":"text-[#b8b8b8] hover:text-white"}`}>
            {label} <span className="ml-1 text-xs tabular-nums">{errors.films?"—":count}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="relative block min-w-0">
          <span className="sr-only">Rechercher un film</span><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-white/50"/>
          <input type="search" value={query} onChange={event=>update("query",event.target.value)} placeholder="Titre, réalisateur·ice, genre…" className={`${INPUT} pl-9`}/>
        </label>
        <select aria-label="Année" value={yearFilter} onChange={event=>update("yearFilter",event.target.value)} className={INPUT}>
          <option value="all">Toutes les années</option>{years.map(year=><option key={year} value={year}>{year}</option>)}
        </select>
        <select aria-label="Statut" value={statusFilter} onChange={event=>update("statusFilter",event.target.value)} className={INPUT}>
          <option value="all">Tous les statuts</option>{statuses.map(status=><option key={status} value={status}>{status}</option>)}
        </select>
        <select aria-label="Ordre de tri" value={sortMode} onChange={event=>update("sortMode",event.target.value)} className={INPUT}>
          <option value="created_desc">Ajout récent</option><option value="created_asc">Ajout ancien</option>
          <option value="updated_desc">Modification récente</option><option value="updated_asc">Modification ancienne</option>
          <option value="title_asc">Titre A → Z</option><option value="year_desc">Année récente</option>
        </select>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p role="status" className={`text-sm ${MUTED}`}>{errors.films ? "Films indisponibles" : `${filtered.length} sur ${films.length} film${films.length>1?"s":""}`}</p>
        <button type="button" onClick={resetFilters} className="min-h-[36px] text-sm text-[#FFB800] hover:underline">Réinitialiser</button>
      </div>
    </div>
    <div className="hidden border-b border-white/10 bg-white/[0.025] px-5 py-3 text-xs font-medium text-[#b8b8b8] xl:grid xl:grid-cols-[minmax(0,2fr)_minmax(86px,.75fr)_minmax(95px,.75fr)_minmax(92px,.7fr)_148px] xl:gap-3">
      <span>Film</span><span>Publication</span><span>Consultations / ajouts</span><span>Modifié</span><span>Actions</span>
    </div>
    {filtered.length>0 ? filtered.map(film=><FilmRow key={film.id} film={film}
      views={errors.views?null:viewsByFilm.get(film.id)||0} windows={errors.windows?null:windowsByFilm.get(film.id)||0}/>) :
      <p className={`p-10 text-center text-sm ${MUTED}`}>{errors.films ? "Impossible de charger les films." : "Aucun film ne correspond aux filtres."}</p>}
  </section>;
}

const DEFAULT_FILTERS = { query: "", publishFilter: "all", yearFilter: "all", statusFilter: "all", sortMode: "created_desc" };

export default function Admin() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const section = ["films", "audience"].includes(params.get("section")) ? params.get("section") : "overview";
  const [user, setUser] = useState(null);
  const [authorized, setAuthorized] = useState(false);
  const [data, setData] = useState({ films: [], editos: [], views: [], windows: [] });
  const [errors, setErrors] = useState({});
  const [fatal, setFatal] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  useEffect(() => {
    let cancelled = false;
    async function loadAdmin() {
      setLoading(true);
      setAuthorized(false);
      setFatal("");
      setErrors({});
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (cancelled) return;
        const currentUser = authData?.user;
        if (!currentUser || currentUser.is_anonymous) { navigate("/login", { replace: true }); return; }
        if (authError) throw authError;
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id",currentUser.id).single();
        if (cancelled) return;
        if (profileError || profile?.role !== "admin") { navigate("/login", { replace: true }); return; }
        setUser(currentUser);
        setAuthorized(true);

        const results = await Promise.allSettled(DATASETS.map(fetchAll));
        if (cancelled) return;
        const loaded = {};
        const failures = {};
        results.forEach((result, index) => {
          const key = DATASETS[index].key;
          if (result.status === "fulfilled") loaded[key] = result.value;
          else {
            console.error(`Erreur administration : ${key}`, result.reason);
            loaded[key] = [];
            failures[key] = DATASETS[index].title;
          }
        });
        setData(loaded);
        setErrors(failures);
      } catch (error) {
        if (!cancelled) {
          console.error("Erreur administration",error);
          setFatal("Impossible de charger l’administration.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadAdmin();
    return () => { cancelled = true; };
  }, [navigate, refresh]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setAuthorized(false);
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Déconnexion :",error);
      setLogoutError("Déconnexion impossible. Réessayez.");
      setLoggingOut(false);
    }
  }

  const { films, editos, views, windows } = data;
  const viewsByFilm = useMemo(() => countByFilm(views), [views]);
  const windowsByFilm = useMemo(() => countByFilm(windows), [windows]);
  const editosByFilm = useMemo(() => countByFilm(editos), [editos]);
  const stats = useMemo(() => films.map(film => {
    const viewCount = viewsByFilm.get(film.id) || 0;
    const windowCount = windowsByFilm.get(film.id) || 0;
    return { ...film, views_count: viewCount, windows_count: windowCount,
      editos_count: editosByFilm.get(film.id)||0,
      attachment_rate: viewCount > 0 ? Math.round(windowCount / viewCount * 100) : null };
  }), [films, viewsByFilm, windowsByFilm, editosByFilm]);
  const top = (field, predicate = film => film[field] > 0) => stats.filter(predicate).sort((a,b)=>b[field]-a[field]).slice(0,5);
  const publishedFilms = films.filter(film => film.is_published).length;
  const publishedEditos = editos.filter(edito => edito.is_published).length;
  const dataError = Object.keys(errors).length > 0;
  const resetFilters = () => setFilters({ ...DEFAULT_FILTERS });
  const openFilms = publishFilter => {
    setFilters({ ...DEFAULT_FILTERS, publishFilter });
    setParams({ section:"films" });
  };

  if (loading) return <main className="grid min-h-[55vh] place-items-center bg-black text-white"><p role="status" className="flex items-center gap-3 text-sm text-white/75"><RefreshCw size={18} className="animate-spin" aria-hidden="true"/>Chargement de l’administration…</p></main>;
  if (fatal) return <main className="grid min-h-[55vh] place-items-center px-5 text-white"><div className="text-center"><p role="alert">{fatal}</p><button className={`${BUTTON} mt-4`} onClick={()=>setRefresh(v=>v+1)}>Réessayer</button></div></main>;
  if (!authorized) return null;

  const title = section === "films" ? "Films" : section === "audience" ? "Audience" : "Tableau de bord";
  return (
    <main className="min-h-screen bg-[#080808] px-3 py-5 text-white sm:px-6 lg:py-8">
      <div className="mx-auto grid max-w-[1640px] gap-5 lg:grid-cols-[218px_minmax(0,1fr)] lg:gap-7">
        <Sidebar section={section} user={user} onLogout={handleLogout} loggingOut={loggingOut}/>
        <div className="min-w-0">
          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold tracking-[-0.045em] sm:text-4xl">{title}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" title="Actualiser les données" aria-label="Actualiser les données" className={BUTTON} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={17} aria-hidden="true"/></button>
              <Link to="/admin/films/new" className={PRIMARY}><Plus size={19} aria-hidden="true"/> Ajouter un film</Link>
            </div>
          </header>
          {logoutError && <p role="alert" className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{logoutError}</p>}
          {dataError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
            <span>Chargement incomplet : {Object.values(errors).join(", ")}.</span>
            <button type="button" onClick={()=>setRefresh(v=>v+1)} className="font-semibold underline">Réessayer</button>
          </div>}
          {section === "overview" && <>
            <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard label="Films" value={errors.films?null:films.length} detail={errors.films?"Indisponible":`${publishedFilms} publiés · ${films.length-publishedFilms} brouillons`} Icon={Film} onClick={()=>openFilms("all")}/>
              <StatCard label="Consultations" value={errors.views?null:views.length} detail="Pages de films consultées" Icon={Eye} to="/admin/stats"/>
              <StatCard label="Ajouts à Ma fenêtre" value={errors.windows?null:windows.length} Icon={LayoutGrid} to="/admin?section=audience"/>
              <StatCard label="Éditos" value={errors.editos?null:editos.length} detail={errors.editos?"Indisponible":`${publishedEditos} publiés`} Icon={FileText} to="/admin/editos"/>
            </div>
            <div className="mb-6 grid gap-3 sm:grid-cols-2">
              <Link to="/admin/programmation" className={`${PANEL} flex min-w-0 items-center gap-3 p-4 hover:border-[#FFB800]/60`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-[#292312] text-[#FFB800]"><CalendarDays size={21} aria-hidden="true"/></span>
                <span className="min-w-0 flex-1 text-sm font-semibold">Gérer la programmation</span><ArrowRight size={18} className="shrink-0 text-[#FFB800]" aria-hidden="true"/>
              </Link>
              <Link to="/admin/newsletter" className={`${PANEL} flex min-w-0 items-center gap-3 p-4 hover:border-[#FFB800]/60`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-[#292312] text-[#FFB800]"><Mail size={21} aria-hidden="true"/></span>
                <span className="min-w-0 flex-1 text-sm font-semibold">Gérer la newsletter</span><ArrowRight size={18} className="shrink-0 text-[#FFB800]" aria-hidden="true"/>
              </Link>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <Panel title="Derniers films modifiés" action={<TextLink to="/admin?section=films">Tous les films</TextLink>}>
                <RecentFilms films={films} error={errors.films}/>
              </Panel>
              <Panel title="Derniers ajouts à Ma fenêtre" action={<TextLink to="/admin?section=audience">Audience</TextLink>}>
                <RecentWindows windows={windows} films={films} unavailable={errors.windows}/>
              </Panel>
            </div>
          </>}
          {section === "films" && <FilmManager films={films} viewsByFilm={viewsByFilm} windowsByFilm={windowsByFilm} errors={errors} filters={filters} setFilters={setFilters} resetFilters={resetFilters}/>}
          {section === "audience" && <>
            <div className="mb-6 grid grid-cols-2 gap-3">
              <StatCard label="Consultations" value={errors.views?null:views.length} Icon={Eye} to="/admin/stats"/>
              <StatCard label="Ajouts à Ma fenêtre" value={errors.windows?null:windows.length} Icon={LayoutGrid}/>
            </div>
            <div className="mb-4 flex justify-end"><TextLink to="/admin/stats">Statistiques détaillées</TextLink></div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Panel title="Films les plus consultés"><Ranking items={top("views_count")} value={f=>f.views_count} unavailable={errors.views||errors.films}/></Panel>
              <Panel title="Films les plus ajoutés"><Ranking items={top("windows_count")} value={f=>f.windows_count} unavailable={errors.windows||errors.films}/></Panel>
              <Panel title="Rapport ajouts / consultations">
                <p className={`mb-4 text-xs leading-relaxed ${MUTED}`}>Nombre d’ajouts rapporté aux consultations. Ce n’est pas un taux de conversion des visiteurs.</p>
                <Ranking items={top("attachment_rate",f=>f.attachment_rate!==null)} value={f=>f.attachment_rate} suffix=" %" meta={f=>`${f.windows_count} ajouts · ${f.views_count} consultations`} unavailable={errors.views||errors.windows||errors.films}/>
              </Panel>
              <Panel title="Consultations sans ajout"><Ranking items={top("views_count", f=>f.views_count>0&&f.windows_count===0)} value={f=>f.views_count} meta={()=>"Aucun ajout"} unavailable={errors.views||errors.windows||errors.films}/></Panel>
              <Panel title="Éditos associés aux films"><Ranking items={top("editos_count")} value={f=>f.editos_count} meta={f=>errors.windows?"Ajouts indisponibles":`${f.windows_count} ajouts`} unavailable={errors.editos||errors.films}/></Panel>
              <Panel title="Derniers ajouts à Ma fenêtre"><RecentWindows windows={windows} films={films} unavailable={errors.windows}/></Panel>
            </div>
          </>}
        </div>
      </div>
    </main>
  );
}
