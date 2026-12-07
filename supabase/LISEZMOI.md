# Scripts SQL

Ces fichiers sont des scripts **historiques**, exécutés à la main dans Supabase (SQL Editor) au fil du développement.
Ils ne décrivent **pas toute la base** : les premières tables (`slots`, `bookings`, `events`, `event_inscriptions`…),
la vue `slots_with_availability` et plusieurs évolutions ont été créées directement dans Supabase.

La mention « projet TEST » dans les commentaires date de leur écriture : la référence, c'est la base Supabase
utilisée par l'appli en ligne (projet « Appli réservation ok »).

Ne pas réexécuter ces scripts sans vérifier d'abord ce qu'ils font : la plupart supposent un état précis de la base.
