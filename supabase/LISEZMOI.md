# Scripts SQL

Ces fichiers sont des scripts **historiques**, exécutés à la main dans Supabase (SQL Editor) au fil du développement.
Ils ne décrivent **pas toute la base** : les premières tables (`slots`, `bookings`, `events`, `event_inscriptions`…),
la vue `slots_with_availability` et plusieurs évolutions ont été créées directement dans Supabase.

La mention « projet TEST » dans les commentaires date de leur écriture : la référence, c'est la base Supabase
utilisée par l'appli en ligne (projet « Appli réservation ok »).

Ne pas réexécuter ces scripts sans vérifier d'abord ce qu'ils font : la plupart supposent un état précis de la base.

## Scripts de décembre 2026 (déjà exécutés)

| Fichier | Rôle |
| --- | --- |
| `phase9_confidentialite.sql` | Coordonnées des familles protégées (fonctions sécurisées + droits par colonne) |
| `phase10_fusion_doublons.sql`, `phase10b_fonction_fusion.sql` | Fusion des fiches élèves en double ; `edg_fusionner_cavaliers(doublon, gardee)` pour les prochaines (copie dans `cavaliers_fusionnes`) |
| `phase11_reconnaissance_eleves.sql` | Reconnaît un élève malgré un nom inversé, abrégé, avec tiret… (évite les doublons) |
| `phase12_fin_abonnements.sql` | Fin automatique des abonnements terminés (chaque nuit) |
| `phase13_generation_seances.sql` | Création automatique des dates des cours fixes (chaque nuit) |
| `phase14_notifications.sql` | Téléphones abonnés aux notifications (moniteurs / familles) |
| `phase15_soins_frequences.sql` | Fréquence des rappels de soins des chevaux |
