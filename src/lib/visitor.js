import { supabaseVisitor } from "./supabaseVisitor";

let pendingSignIn = null;

// Récupérer une session existante sans en créer une.
export async function getVisitorId() {
  const { data, error } =
    await supabaseVisitor.auth.getSession();

  if (error) throw error;

  return data.session?.user?.id ?? null;
}

// Créer une session uniquement lors d'une action volontaire.
export async function ensureVisitorId() {
  const existingId = await getVisitorId();

  if (existingId) return existingId;

  if (!pendingSignIn) {
    pendingSignIn = (async () => {
      try {
        const { data, error } =
          await supabaseVisitor.auth.signInAnonymously();

        if (error) throw error;

        if (!data.user?.id) {
          throw new Error("Session visiteur indisponible.");
        }

        return data.user.id;
      } finally {
        pendingSignIn = null;
      }
    })();
  }

  return pendingSignIn;
}