// Pas de rendu côté serveur : l'app tourne entièrement dans le navigateur (SPA).
// C'est ce qui permet de la servir comme de simples fichiers statiques.
export const ssr = false;

// Rien n'est pré-généré au build : toutes les pages passent par index.html (fallback).
export const prerender = false;
