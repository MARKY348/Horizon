# Horizon

Appli web de budget et d'épargne (une seule page, `index.html`).

- Données : Supabase (projet « Horizon », région ca-central-1), avec sécurité ligne par ligne : chaque personne ne voit que ses budgets.
- La clé dans `index.html` est la clé publique (publishable) de Supabase : elle est faite pour être dans le navigateur. Aucune donnée personnelle n'est dans ce dépôt.
- Les versions archivées suivent la nomenclature `Horizon_AAAAMMJJ_VX.Y.Z.html`.
- `site/` : site de présentation, publié à https://marky348.github.io/Horizon/site/. Pour le moment, il ne contient aucun lien vers l'appli (demande de Marc).
- `pdf/` : lecture des relevés PDF dans le navigateur. `releve.js` trouve les opérations ; `pdf.min.js` et `pdf.worker.min.js` viennent de pdfjs-dist 6.5.438 (Mozilla, Apache 2.0), sans modification.
- Le dépôt est public : aucun vrai relevé, même en exemple. `tests/releves.cjs` fabrique des relevés inventés.
