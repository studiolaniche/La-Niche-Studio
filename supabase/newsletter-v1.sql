-- La Baie Vitrée / Newsletter V1 — migration additive, à exécuter une fois.
BEGIN;
CREATE TABLE public.newsletter_inscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  email_hash text NOT NULL CHECK (length(email_hash)=64),
  token_hash text UNIQUE NOT NULL CHECK (length(token_hash)=64),
  consent_version text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
  confirmed_at timestamptz,
  sync_status text NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending','claimed','synced','failed')),
  contact_id text
);
CREATE INDEX newsletter_inscriptions_email_idx ON public.newsletter_inscriptions(email_hash, requested_at DESC);
CREATE TABLE public.newsletter_rate (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL,
  email_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX newsletter_rate_date_idx ON public.newsletter_rate(created_at);
CREATE TABLE public.newsletter_campagnes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre text NOT NULL CHECK (length(titre) BETWEEN 1 AND 160),
  sujet text NOT NULL CHECK (length(sujet) BETWEEN 1 AND 200),
  introduction text NOT NULL DEFAULT '',
  film_ids uuid[] NOT NULL DEFAULT '{}',
  programmation_id uuid REFERENCES public.programmations(id) ON DELETE SET NULL,
  statut text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon','en_cours','accepte','incertain')),
  snapshot jsonb,
  provider_id text,
  provider_status text,
  erreur text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
-- Aucune donnée newsletter privée accessible directement depuis un navigateur.
ALTER TABLE public.newsletter_inscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_rate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_campagnes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.newsletter_inscriptions, public.newsletter_rate, public.newsletter_campagnes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsletter_inscriptions, public.newsletter_rate, public.newsletter_campagnes TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.newsletter_rate_id_seq TO service_role;

-- Nettoyage à appeler régulièrement (et au début d'une demande d'inscription).
CREATE FUNCTION public.lbv_newsletter_cleanup() RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  DELETE FROM public.newsletter_rate WHERE created_at < now()-interval '24 hours';
  DELETE FROM public.newsletter_inscriptions WHERE confirmed_at IS NULL AND expires_at <= now();
$$;

-- Sérialise le quota global + IP + adresse, y compris les requêtes simultanées.
-- Les refus ont le même résultat public que les inscriptions acceptées.
CREATE FUNCTION public.lbv_newsletter_request(p_email text,p_email_hash text,p_ip_hash text,p_token_hash text,p_version text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(94270137);
  PERFORM public.lbv_newsletter_cleanup();
  IF (SELECT count(*) FROM public.newsletter_rate WHERE created_at > now()-interval '1 hour') >= 20
    OR (SELECT count(*) FROM public.newsletter_rate WHERE created_at > now()-interval '24 hours') >= 40
    OR (SELECT count(*) FROM public.newsletter_rate WHERE ip_hash=p_ip_hash AND created_at > now()-interval '1 hour') >= 5
    OR EXISTS (SELECT 1 FROM public.newsletter_rate WHERE email_hash=p_email_hash AND created_at > now()-interval '15 minutes')
    THEN RETURN NULL;
  END IF;
  INSERT INTO public.newsletter_rate(ip_hash,email_hash) VALUES(p_ip_hash,p_email_hash);
  -- Un nouveau lien invalide les demandes précédentes non confirmées.
  DELETE FROM public.newsletter_inscriptions WHERE email_hash=p_email_hash AND confirmed_at IS NULL;
  INSERT INTO public.newsletter_inscriptions(email,email_hash,token_hash,consent_version)
    VALUES(p_email,p_email_hash,p_token_hash,p_version) RETURNING id INTO v_id;
  RETURN v_id;
END; $$;

-- Le clic explicite est enregistré avant toute modification externe.
-- Efface l'adresse en clair locale ; Resend garde la liste d'envoi.
CREATE FUNCTION public.lbv_newsletter_confirm(p_token_hash text)
RETURNS TABLE(id uuid,email text,email_hash text) LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_row public.newsletter_inscriptions%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.newsletter_inscriptions i WHERE i.token_hash=p_token_hash
    AND i.confirmed_at IS NULL AND i.expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.newsletter_inscriptions i SET confirmed_at=now(),sync_status='claimed',email=NULL
    WHERE i.id=v_row.id;
  RETURN QUERY SELECT v_row.id,v_row.email,v_row.email_hash;
END; $$;

REVOKE ALL ON FUNCTION public.lbv_newsletter_cleanup() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.lbv_newsletter_request(text,text,text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.lbv_newsletter_confirm(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lbv_newsletter_cleanup() TO service_role;
GRANT EXECUTE ON FUNCTION public.lbv_newsletter_request(text,text,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.lbv_newsletter_confirm(text) TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
