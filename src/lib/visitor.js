
import { supabaseVisitor } from "./supabaseVisitor";

let pendingSignIn = null;
let pendingRefresh = null;

// Renouveler la session sans changer l'identité du visiteur.
export async function refreshVisitorSession() {
  if (!pendingRefresh) {
    pendingRefresh = (async () => {
      const { data, error } =
        await supabaseVisitor.auth.refreshSession();

      if (error) throw error;

      if (!data.session?.user?.id) {
        throw new Error("Session visiteur indisponible.");
      }

      return data.session;
    })().finally(() => {
      pendingRefresh = null;
    });
  }

  return pendingRefresh;
}

// Récupérer une session existante sans en créer une.
export async function getVisitorId() {
  const { data, error } =
    await supabaseVisitor.auth.getSession();

  if (error) throw error;

  const session = data.session;

  if (!session) return null;

  const now = Math.floor(Date.now() / 1000);

  // Renouvellement préventif avant expiration.
  if (
    session.expires_at &&
    session.expires_at <= now + 120
  ) {
    const refreshed = await refreshVisitorSession();

    if (refreshed.user.id !== session.user.id) {
      throw new Error("Identité visiteur modifiée.");
    }

    return refreshed.user.id;
  }

  return session.user.id;
}

// Relancer une requête si son jeton a expiré.
export async function withVisitorRetry(request, visitorId) {
  const result = await request();

  const expired =
    result.error?.code === "PGRST303" ||
    /JWT expired/i.test(result.error?.message || "");

  if (!expired) return result;

  const session = await refreshVisitorSession();

  if (session.user.id !== visitorId) {
    throw new Error("Identité visiteur modifiée.");
  }

  return request();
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
