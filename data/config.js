/**
 * Réglages du site. C'est le seul fichier à modifier.
 */
window.SECRET_SANTA = {
  // Adresse du script Google (étape 1 du README).
  // Tant qu'elle est vide, le site tourne en « mode essai » : le tirage
  // n'est enregistré que sur l'appareil qui l'affiche.
  scriptUrl: 'https://script.google.com/macros/s/AKfycbzFW1F_IpBs-AAjXVpVljQovw7kxCrrY3vqSRuRPiIiOABMIoq-UTturPwumi5eENPf/exec',

  // Utilisée seulement en mode essai. Le vrai tirage prend la liste du script Google.
  participantsEssai: [
    'Marie-Hélène', 'Nicolas', 'Thomas', 'Delphine', 'Marie', 'Camille', 'Nathalie',
    'Lucas', 'Mila', 'Sébastien', 'Manon', 'Emma', 'Gatsby',
  ],

  date: '2026-12-26T11:30:00+01:00',

  // icone : 'apero', 'repas' ou 'marche' (dessins du programme).
  programme: [
    {
      heure: '11h30',
      lieu: 'Apéro à La Bodega',
      icone: 'apero',
    },
    {
      heure: 'Midi',
      lieu: 'Déjeuner au Central',
      icone: 'repas',
    },
    {
      heure: 'Ensuite',
      lieu: 'Balade au marché de Noël',
      icone: 'marche',
    },
  ],


  // Après le 26 : déposer les photos dans assets/photos/ et les ajouter ici.
  // Exemple : { fichier: 'apero.jpg' },
  // En attendant, la journée en dessins.
  photos: [
    { fichier: 'dessin-halles.jpg' },
    { fichier: 'dessin-apero.jpg' },
    { fichier: 'dessin-central.jpg' },
    { fichier: 'dessin-cadeaux.jpg' },
    { fichier: 'dessin-pont-des-marchands.jpg' },
    { fichier: 'dessin-marche.jpg' },
    { fichier: 'dessin-manege.jpg' },
    { fichier: 'dessin-vin-chaud.jpg' },
  ],
};
