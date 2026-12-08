# Écurie de Groynne — appli de réservation

Appli en ligne : https://reservation-ecurie-de-groynne.netlify.app/

- **Côté familles** (`/`) : agenda de l'écurie, inscription aux cours fixes, aux stages / concours / créneaux libres, « Mes inscriptions » et « Cours du jour ».
- **Côté moniteurs** (`/admin`) : cours, fiches élèves, chevaux et soins, stages & événements, gestion des créneaux. Menu ⚙️ : notifications sur le téléphone, synchro Google Agenda, déconnexion.

## Comment c'est construit

- **React + Vite** pour les pages (`src/`).
- **Supabase** pour la base de données et la connexion des moniteurs.
- **Netlify** pour l'hébergement et les fonctions techniques (`netlify/functions/` : Google Agenda, rappels par e-mail, notifications).
- **Notifications sur le téléphone** (Web Push) pour les moniteurs et les familles : `public/sw-notifications.js`, `src/lib/push.js`, `netlify/functions/notifier.js`.
- **EmailJS** pour les e-mails aux familles.

## Où trouver quoi

| Dossier / fichier | Contenu |
| --- | --- |
| `src/pages/Home.jsx` | Accueil des familles |
| `src/pages/MyBookings.jsx`, `src/pages/Demain.jsx` | « Mes inscriptions », « Cours du jour » |
| `src/components/` | Formulaires d'inscription, agenda, liste des dates |
| `src/pages/Admin.jsx`, `src/components/annee/` | Espace moniteurs |
| `src/lib/` | Fonctions partagées (dates, élèves, chevaux, e-mails, couleurs…) |
| `src/family.css` | Style des pages familles (assorti au site vitrine) |
| `src/admin.css` | Style de l'espace moniteurs |
| `netlify/functions/` | Fonctions techniques côté serveur |
| `supabase/` | Scripts SQL (voir `supabase/LISEZMOI.md`) |

## Mettre à jour l'appli

Chaque modification envoyée sur la branche `main` de GitHub est mise en ligne automatiquement par Netlify.
Pour tester d'abord : envoyer les fichiers sur une nouvelle branche et ouvrir une « pull request » —
Netlify crée alors une page de test (« Deploy Preview »). On fusionne la pull request quand tout est bon.

## Ce qui tourne tout seul

- **Chaque nuit (Supabase, pg_cron)** : création des dates des cours fixes pour les 10 semaines à venir, hors congés scolaires encodés (`generer-seances`) ; passage en « inactif » des abonnements terminés (`terminer-abonnements-finis`).
- **Chaque matin (Netlify, `send-rappels`)** : e-mail de rappel aux familles 2-3 jours avant un stage ; notifications (stage dans 2 jours) ; et le lundi : congés scolaires à encoder, packs de 10 leçons épuisés, soins des chevaux de la semaine.

## Variables d'environnement (dans Netlify, jamais dans GitHub)

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`,
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `EMAILJS_PRIVATE_KEY`, `VAPID_PRIVATE_KEY` (notifications).
