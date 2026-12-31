import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
} from "react-router-dom";

// React Query
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Layout
import App from "./App.jsx";

// Pages
import Accueil, { Actualites } from "./pages/Accueil.jsx";
import Admin from "./pages/Admin.jsx";
import AdminFilmNew from "./pages/AdminFilmNew.jsx";
import AdminFilmEdit from "./pages/AdminFilmEdit.jsx";
import AdminEditoEdit from "./pages/AdminEditoEdit.jsx";
import AdminEditos from "./pages/AdminEditos.jsx";
import AdminStats from "./pages/AdminStats.jsx";
import AdminEditoNew from "./pages/AdminEditoNew.jsx";
import AdminProgrammation from "./pages/AdminProgrammation.jsx";
import AdminNewsletter from "./pages/AdminNewsletter.jsx";
import NewsletterConfirm from "./pages/NewsletterConfirm.jsx";
import ValidationProgrammation from "./pages/ValidationProgrammation.jsx";
import Catalogue from "./pages/Catalogue.jsx";
import Confidentialite from "./pages/Confidentialite.jsx";
import Nouveautes from "./pages/Nouveautes.jsx";
import Projet from "./pages/Projet.jsx";
import Login from "./pages/Login.jsx";
import MonEspace from "./pages/MonEspace.jsx";
import Apropos from "./pages/Apropos.jsx";
import Participer from "./pages/Participer.jsx";
import Fenetre from "./pages/Fenetre.jsx";
import CGU from "./pages/CGU.jsx";
import MentionsLegales from "./pages/MentionsLegales.jsx";
import Constellation from "./pages/Constellation.jsx";

const queryClient = new QueryClient();

const NotFound = () => (
  <div className="min-h-[60vh] flex items-center justify-center px-6">
    <h1 className="mt-20 text-center text-2xl">
      404 - Page introuvable 😢
    </h1>
  </div>
);

const router = createBrowserRouter([
  { path: "/newsletter/confirmer", element: <NewsletterConfirm /> },
  // Page privée par jeton : pas de navigation globale ni de lien vers les API.
  { path: "/validation-programmation", element: <ValidationProgrammation /> },
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Accueil /> },
      { path: "constellation", element: <Constellation /> },
      { path: "actualites", element: <Actualites /> },
      { path: "catalogue", element: <Catalogue /> },
      { path: "admin", element: <Admin /> },
      { path: "admin/programmation", element: <AdminProgrammation /> },
      { path: "admin/newsletter", element: <AdminNewsletter /> },
      { path: "admin/films/new", element: <AdminFilmNew /> },
      { path: "admin/films/:id/edit", element: <AdminFilmEdit /> },
      { path: "admin/editos", element: <AdminEditos /> },
      { path: "admin/editos/:id/edit", element: <AdminEditoEdit /> },
      { path: "admin/stats", element: <AdminStats /> },
      { path: "admin/editos/new", element: <AdminEditoNew /> },
      { path: "nouveautes", element: <Nouveautes /> },
      { path: "film/:id", element: <Projet /> },
      { path: "participer", element: <Participer /> },
      { path: "login", element: <Login /> },
      { path: "mon-espace", element: <MonEspace /> },
      { path: "a-propos", element: <Apropos /> },
      { path: "fenetre", element: <Fenetre /> },

      // Anciennes pages redirigées vers Participer
      { path: "soutenir", element: <Navigate to="/participer" replace /> },
      { path: "realisateurs", element: <Navigate to="/participer" replace /> },

      // Légal
      { path: "cgu", element: <CGU /> },
      { path: "mentions-legales", element: <MentionsLegales /> },
      { path: "confidentialite", element: <Confidentialite /> },

      // 404
      { path: "*", element: <NotFound /> },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>
);
