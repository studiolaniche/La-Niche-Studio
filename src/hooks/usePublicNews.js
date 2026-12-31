import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { loadPublicNews } from "../lib/publicNews";

export default function usePublicNews() {
  const [result, setResult] = useState({ films: [], loading: true, error: false });
  useEffect(() => {
    let cancelled = false;
    loadPublicNews(supabase).then(
      ({ films }) => {
        if (!cancelled) setResult({ films, loading: false, error: false });
      },
      error => {
        console.error("Chargement des nouveautés :", error);
        if (!cancelled) setResult({ films: [], loading: false, error: true });
      }
    );
    return () => { cancelled = true; };
  }, []);
  return result;
}
