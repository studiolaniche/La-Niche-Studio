import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const ROLES = [
  ["realisation", "Réalisation"],
  ["interpretation", "Interprétation"],
  ["scenario", "Scénario"],
  ["production", "Production"],
  ["image", "Image"],
  ["son", "Son"],
  ["montage", "Montage"],
  ["musique", "Musique"],
  ["etalonnage", "Étalonnage"],
  ["animation", "Animation"],
  ["decors", "Décors"],
  ["costumes", "Costumes"],
  ["maquillage", "Maquillage"],
  ["effets_visuels", "Effets visuels"],
];

const inputClass = "w-full min-w-0 rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]";
const cleanName = value => String(value || "").trim().replace(/\s+/g, " ");
const searchKey = value => cleanName(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function blankCredit(role = "interpretation", name = "") {
  return { key: crypto.randomUUID(), person_id: null, name, role, character_name: "", is_new: false };
}

export async function loadFilmCredits(film) {
  const result = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("film_credits")
      .select("id, person_id, role, character_name, position, people(id, name)")
      .eq("film_id", film.id)
      .order("position")
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    for (const credit of data || []) {
      if (!credit.people?.name) {
        throw new Error("Une personne du générique est inaccessible. Vérifie les droits Supabase.");
      }
      result.push({
        key: credit.id,
        person_id: credit.person_id,
        name: credit.people.name,
        role: credit.role,
        character_name: credit.character_name || "",
        is_new: false,
      });
    }
    if ((data || []).length < pageSize) break;
  }

  // Si un film plus ancien a échappé à la migration, ne pas effacer
  // silencieusement les réalisateurs historiques.
  if (!result.some(credit => credit.role === "realisation")) {
    const seen = new Set();
    const legacy = [film.realisateur_1, film.realisateur_2]
      .map(cleanName)
      .filter(name => {
        if (!name || seen.has(searchKey(name))) return false;
        seen.add(searchKey(name));
        return true;
      })
      .map(name => blankCredit("realisation", name));
    result.unshift(...legacy);
  }
  return result;
}

export function prepareFilmCredits(credits) {
  const seen = new Set();
  return credits.map((credit, index) => {
    const name = cleanName(credit.name);
    const role = String(credit.role || "").trim().toLowerCase();
    if (!name || !credit.person_id || !role) {
      throw new Error(`Générique : complète ou retire la ligne ${index + 1} et confirme la personne.`);
    }
    const key = `${credit.person_id}:${role}`;
    if (seen.has(key)) {
      throw new Error(`Générique : ${name} figure deux fois dans la même fonction.`);
    }
    seen.add(key);
    return {
      person_id: credit.person_id,
      name,
      is_new: Boolean(credit.is_new),
      role,
      character_name: role === "interpretation" ? cleanName(credit.character_name) || null : null,
    };
  });
}

// Un enregistrement SQL transactionnel : fiche, personnes, générique,
// et ancienne réalisation. Les règles RLS continuent de s'appliquer.
export async function saveFilmWithCredits({ filmId = null, film, credits, expectedUpdatedAt = null }) {
  const { data, error } = await supabase.rpc("save_film_with_credits", {
    p_film_id: filmId,
    p_film: film,
    p_credits: prepareFilmCredits(credits),
    p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Enregistrement du film non confirmé.");
  return data;
}

function CreditRow({ credit, index, length, people, pendingPeople, disabled, update, remove, move }) {
  const [searchOpen, setSearchOpen] = useState(!credit.person_id);
  const knownRole = ROLES.some(([value]) => value === credit.role);
  const query = searchKey(credit.name);
  const matches = [...people, ...pendingPeople]
    .filter(person => query && searchKey(person.name).includes(query))
    .slice(0, 8);
  const choosePerson = person => {
    update({ person_id: person.id, name: person.name, is_new: Boolean(person.is_new) });
    setSearchOpen(false);
  };
  const createPerson = () => {
    const name = cleanName(credit.name);
    if (!name) return;
    choosePerson({ id: crypto.randomUUID(), name, is_new: true });
  };

  return (
    <div className="space-y-3 border border-white/15 bg-black/50 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-white/60">Crédit {index + 1}</span>
        <div className="flex items-center gap-1">
          <button type="button" disabled={disabled || index === 0} onClick={() => move(index, -1)} aria-label="Monter ce crédit" className="border border-white/20 px-3 py-1 hover:bg-white/10 disabled:opacity-30">↑</button>
          <button type="button" disabled={disabled || index === length - 1} onClick={() => move(index, 1)} aria-label="Descendre ce crédit" className="border border-white/20 px-3 py-1 hover:bg-white/10 disabled:opacity-30">↓</button>
          <button type="button" disabled={disabled} onClick={remove} className="px-2 py-1 text-xs text-white/65 hover:text-red-400">Retirer</button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`person-${credit.key}`} className="mb-1 block text-xs text-white/70">Personne</label>
          <input id={`person-${credit.key}`} disabled={disabled} className={inputClass} value={credit.name} autoComplete="off" placeholder="Rechercher un nom…" onFocus={() => { if (!credit.person_id) setSearchOpen(true); }} onChange={event => {
            update({ name: event.target.value, person_id: null, is_new: false });
            setSearchOpen(true);
          }} />
          {credit.person_id ? (
            <p className="mt-1 text-xs text-[#00C49A]">{credit.is_new ? "Nouvelle personne à enregistrer" : "Personne sélectionnée"}</p>
          ) : searchOpen && query ? (
            <div className="mt-2 space-y-1 border border-white/20 p-2">
              {matches.map(person => (
                <button key={person.id} type="button" disabled={disabled} onClick={() => choosePerson(person)} className="flex w-full items-center justify-between gap-2 border-b border-white/10 px-2 py-2 text-left text-sm hover:bg-white/10">
                  <span className="min-w-0 break-words">{person.name}</span>
                  <span className="shrink-0 text-[10px] text-white/50">{person.is_new ? "Nouveau" : person.id.slice(0, 8)}</span>
                </button>
              ))}
              <button type="button" disabled={disabled} onClick={createPerson} className="w-full bg-[#FFB800] px-2 py-2 text-left text-xs font-bold text-black hover:bg-white">
                + Créer {matches.length ? "une nouvelle personne : " : ""}« {cleanName(credit.name)} »
              </button>
            </div>
          ) : <p className="mt-1 text-xs text-white/50">Saisis un nom puis sélectionne ou crée la personne.</p>}
        </div>
        <div>
          <label htmlFor={`role-${credit.key}`} className="mb-1 block text-xs text-white/70">Fonction</label>
          <select id={`role-${credit.key}`} disabled={disabled} value={knownRole ? credit.role : "__custom__"} className={inputClass} onChange={event => {
            update({ role: event.target.value === "__custom__" ? "" : event.target.value });
          }}>
            {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            <option value="__custom__">Autre fonction…</option>
          </select>
          {!knownRole && <input aria-label="Autre fonction" disabled={disabled} className={`${inputClass} mt-2`} placeholder="Ex. Régie" value={credit.role} onChange={e => update({ role: e.target.value })} />}
        </div>
      </div>
      {credit.role === "interpretation" && (
        <div>
          <label htmlFor={`character-${credit.key}`} className="mb-1 block text-xs text-white/70">Personnage (facultatif)</label>
          <input id={`character-${credit.key}`} disabled={disabled} className={inputClass} placeholder="Nom du personnage" value={credit.character_name} onChange={e => update({ character_name: e.target.value })}/>
        </div>
      )}
    </div>
  );
}

export default function FilmCreditsEditor({ credits, onChange, disabled = false, onReadyChange }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    async function loadPeople() {
      setLoading(true);
      setError("");
      onReadyChange(false);
      try {
        const all = [];
        const pageSize = 100;
        for (let offset = 0; !cancelled; offset += pageSize) {
          const { data, error } = await supabase.from("people").select("id, name")
            .order("name").order("id").range(offset, offset + pageSize - 1);
          if (error) throw error;
          all.push(...(data || []));
          if ((data || []).length < pageSize) break;
        }
        if (!cancelled) {
          setPeople(all);
          onReadyChange(true);
        }
      } catch (e) {
        if (!cancelled) setError(e.message || "Impossible de charger le répertoire.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPeople();
    return () => { cancelled = true; };
  }, [onReadyChange]);

  const pendingPeople = [...new Map(credits
    .filter(credit => credit.person_id && credit.is_new)
    .map(credit => [credit.person_id, { id: credit.person_id, name: credit.name, is_new: true }])).values()];
  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= credits.length) return;
    const next = [...credits];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const locked = disabled || loading || Boolean(error);

  return (
    <section className="space-y-4 border-y border-white/20 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">Générique du film</h2>
        <span className="text-xs text-white/60">{credits.length} crédit{credits.length > 1 ? "s" : ""}</span>
      </div>
      {loading && <p role="status" className="text-sm text-white/65">Chargement du répertoire…</p>}
      {error && <p role="alert" className="text-sm text-red-300">Répertoire inaccessible : {error}. Recharge la page avant d’enregistrer.</p>}
      {!loading && !error && <>
        {!credits.length && <p className="text-sm text-white/60">Ajoute les personnes ayant participé au film.</p>}
        {credits.map((credit, index) => (
          <CreditRow key={credit.key} credit={credit} index={index} length={credits.length}
            people={people} pendingPeople={pendingPeople} disabled={locked}
            update={patch => onChange(credits.map((row, i) => i === index ? { ...row, ...patch } : row))}
            remove={() => onChange(credits.filter((_, i) => i !== index))}
            move={move} />
        ))}
        <button type="button" disabled={locked} onClick={() => onChange([...credits, blankCredit(credits.length ? "interpretation" : "realisation")])} className="w-full border border-[#FFB800] px-4 py-3 text-sm font-bold text-[#FFB800] hover:bg-[#FFB800] hover:text-black disabled:opacity-40">+ Ajouter une personne au générique</button>
      </>}
    </section>
  );
}
