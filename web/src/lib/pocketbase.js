import PocketBase from 'pocketbase';

// Client PocketBase unique, partagé par toute l'application.
//
// L'adresse '/' est relative : le client appelle la même origine que la page.
// - en dev        : Vite (5173) redirige /api vers PocketBase ;
// - en production : PocketBase sert à la fois l'app et l'API.
// Aucune adresse de serveur n'est donc codée en dur.
export const pb = new PocketBase('/');
