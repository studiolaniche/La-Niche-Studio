import { supabase } from "./supabaseClient";
export async function newsletterApi(action,fields={},auth=false){
  const headers={"Content-Type":"application/json"};
  if(auth){const {data,error}=await supabase.auth.getSession();if(error||!data?.session?.access_token)throw new Error("Connectez-vous à l'administration.");headers.Authorization="Bearer "+data.session.access_token;}
  const response=await fetch("/api/newsletter",{method:"POST",headers,body:JSON.stringify({...fields,action}),cache:"no-store"});
  const result=await response.json().catch(()=>{throw new Error("Réponse API newsletter invalide. Vérifiez le déploiement Vercel.");});if(!response.ok)throw new Error(result.error||"Le service newsletter est indisponible.");return result;
}
