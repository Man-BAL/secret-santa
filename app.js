(function () {
  'use strict';


  const C = window.SECRET_SANTA;

  const MODE_ESSAI = !C.scriptUrl;
  const CLE_ESSAI = 'secret-santa-2026-essai';
  
  const $ = id => document.getElementById(id);

  /* ---------- Accès au tirage ---------- */

  async function appelServeur(params) {
    const url = new URL(C.scriptUrl);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    url.searchParams.set('t', Date.now());
    const rep = await fetch(url, { redirect: 'follow' });
    if (!rep.ok) throw new Error('HTTP ' + rep.status);
    return rep.json();
  }

  // En mode essai, on reproduit le tirage du script Google dans le navigateur.
  function essaiLire() {
    try { return JSON.parse(localStorage.getItem(CLE_ESSAI)) || []; } catch (e) { return []; }
  }

  function essaiEtat() {
    const tirages = essaiLire();
    return {
      ok: true,
      participants: C.participantsEssai,
      ontTire: tirages.map(t => t.qui),
      papiersRestants: C.participantsEssai.length - tirages.length,
    };
  }

  function essaiTirer(qui) {
    const liste = C.participantsEssai;
    const tirages = essaiLire();
    if (tirages.some(t => t.qui === qui)) return { ok: false, erreur: 'deja' };
    const restentATirer = liste.filter(p => !tirages.some(t => t.qui === p));
    const papiers = liste.filter(p => !tirages.some(t => t.pour === p));
    const possibles = papiers.filter(p => {
      if (p === qui) return false;
      const autresTireurs = restentATirer.filter(x => x !== qui);
      const autresPapiers = papiers.filter(x => x !== p);
      return !(autresTireurs.length === 1 && autresPapiers[0] === autresTireurs[0]);
    });
    if (!possibles.length) return { ok: false, erreur: 'impossible' };
    const pour = possibles[Math.floor(Math.random() * possibles.length)];
    tirages.push({ qui, pour });
    localStorage.setItem(CLE_ESSAI, JSON.stringify(tirages));
    return { ok: true, qui, pour, papiersRestants: papiers.length - 1 };
  }

  const api = {
    etat: () => MODE_ESSAI ? Promise.resolve(essaiEtat()) : appelServeur({ action: 'etat' }),
    tirer: qui => MODE_ESSAI
      ? new Promise(r => setTimeout(() => r(essaiTirer(qui)), 600))
      : appelServeur({ action: 'tirer', qui }),
  };

  /* ---------- Billets du tirage ---------- */

  let etatCourant = null;

  function texteRestants(n, total) {
    if (n === 0) return '<b>0</b>le bonnet est vide';
    if (n === 1) return '<b>1</b>dernier prénom dans le bonnet';
    if (n === total) return `<b>${n}</b>prénoms dans le bonnet`;
    return `<b>${n}</b>prénoms encore dans le bonnet`;
  }

  function afficherGuirlandes() {
    const etat = etatCourant;
    if (!etat) return;
    const zone = $('guirlandes');
    zone.innerHTML = '';
    const liste = document.createElement('ul');
    liste.className = 'billets';
    etat.participants.forEach((nom, i) => {
      const aTire = etat.ontTire.indexOf(nom) !== -1;
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'billet';
      b.disabled = aTire;
      const num = document.createElement('small');
      num.textContent = 'N° ' + String(i + 1).padStart(2, '0');
      const points = document.createElement('i');
      const span = document.createElement('span');
      span.className = 'nom';
      span.textContent = nom;
      b.append(num, points, span);
      if (aTire) b.setAttribute('aria-label', nom + ', a déjà pioché');
      else b.addEventListener('click', () => ouvrirConfirmation(nom));
      li.appendChild(b);
      liste.appendChild(li);
    });
    zone.appendChild(liste);
  }


  function afficherEtat(etat) {
    etatCourant = etat;
    $('restants').innerHTML = texteRestants(etat.papiersRestants, etat.participants.length);
    $('consigne').innerHTML = etat.papiersRestants === 0
      ? 'Tirage terminé. Bonne chasse aux cadeaux !'
      : 'Clique sur <span class="ton-prenom">ton prénom</span> pour découvrir de qui tu seras le père Noël secret. Le nom ne s\'affiche qu\'une fois : retiens-le bien.';
    afficherGuirlandes();
  }

  function erreur(msg) {
    $('erreur').textContent = msg;
    $('erreur').hidden = !msg;
  }

  async function rafraichir() {
    try {
      const etat = await api.etat();
      if (!etat.ok) throw new Error(etat.erreur);
      afficherEtat(etat);
      erreur('');
    } catch (e) {
      $('restants').textContent = '';
      erreur("Impossible de joindre le tirage pour l'instant. Vérifie ta connexion et recharge la page.");
    }
  }

  /* ---------- Fenêtre du tirage ---------- */

  let nomChoisi = null;

  function etape(id) {
    ['etape-confirmer', 'etape-attente', 'etape-papier'].forEach(e => { $(e).hidden = e !== id; });
  }

  function ouvrirFenetre() {
    $('fenetre').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function fermerFenetre() {
    $('fenetre').hidden = true;
    document.body.style.overflow = '';
    nomChoisi = null;
  }

  function ouvrirConfirmation(nom) {
    nomChoisi = nom;
    $('confirmer-nom').textContent = nom;
    etape('etape-confirmer');
    ouvrirFenetre();
    $('btn-piocher').focus();
  }

  async function piocher() {
    const qui = nomChoisi;
    if (!qui) return;
    etape('etape-attente');
    const debut = Date.now();
    let rep;
    try {
      rep = await api.tirer(qui);
    } catch (e) {
      rep = { ok: false, erreur: 'reseau' };
    }
    // On laisse l'animation durer un peu, pour le suspense.
    const reste = 1500 - (Date.now() - debut);
    if (reste > 0) await new Promise(r => setTimeout(r, reste));

    if (rep.ok) {
      montrerPapier(rep.qui, rep.pour, true);
      rafraichir();
      return;
    }

    fermerFenetre();
    if (rep.erreur === 'deja') {
      erreur(`${qui} a déjà pioché. Si c'est une erreur, préviens Manon.`);
    } else if (rep.erreur === 'reseau') {
      erreur("Rien n'est sorti du bonnet. Réessaie.");
    } else {
      erreur("Quelque chose s'est mal passé. Recharge la page et réessaie, ou préviens Manon.");
    }
    rafraichir();
  }

  function montrerPapier(qui, pour, nouveau) {
    $('papier-qui').textContent = qui;
    $('papier-nom').textContent = pour;
    const rang = etatCourant ? etatCourant.participants.indexOf(pour) : -1;
    document.querySelectorAll('.papier-num').forEach(b => { b.textContent = rang >= 0 ? String(rang + 1).padStart(2, '0') : '26'; });
    $('papier').classList.remove('ouvert');
    $('papier').disabled = false;
    $('garde-secret').hidden = true;
    $('boutons-compris').hidden = true;
    $('papier').dataset.fete = nouveau ? '1' : '';
    etape('etape-papier');
    ouvrirFenetre();
  }

  function deplier() {
    const p = $('papier');
    if (p.classList.contains('ouvert')) return;
    p.classList.add('ouvert');
    p.disabled = true;
    $('garde-secret').hidden = false;
    $('boutons-compris').hidden = false;
    if (p.dataset.fete) confettis();
  }

  /* ---------- Programme et plan ---------- */

  function activerEtape(i) {
    document.querySelectorAll('.moment').forEach(c => c.classList.toggle('actif', +c.dataset.etape === i));
    document.querySelectorAll('.epingle').forEach(e => e.classList.toggle('actif', +e.dataset.etape === i));
  }

  function afficherProgramme() {
    const ol = $('etapes');
    C.programme.forEach((e, i) => {
      const li = document.createElement('li');
      li.className = 'moment';
      li.dataset.etape = i;
      li.tabIndex = 0;
      const texte = document.createElement('div');
      const ico = document.createElement('img');
      ico.className = 'moment-icone';
      ico.src = 'assets/art/icone-' + e.icone + '.png';
      ico.alt = '';
      const l = document.createElement('span');
      l.className = 'moment-lieu';
      l.textContent = e.lieu;
      if (e.heure) {
        const h = document.createElement('span');
        h.className = 'moment-heure';
        h.textContent = e.heure;
        texte.append(h);
      }
      texte.append(l);
      li.append(ico, texte);
      li.addEventListener('mouseenter', () => activerEtape(i));
      li.addEventListener('focus', () => activerEtape(i));
      li.addEventListener('click', () => activerEtape(i));
      ol.appendChild(li);
    });
    document.querySelectorAll('.epingle').forEach(e => {
      e.addEventListener('mouseenter', () => activerEtape(+e.dataset.etape));
      e.addEventListener('click', () => activerEtape(+e.dataset.etape));
    });
    activerEtape(0);
  }

  /* ---------- Décompte ---------- */

  function cases(valeurs) {
    return valeurs.map(([n, mot]) => `<span><b>${String(n).padStart(2, '0')}</b><small>${mot}${n > 1 ? 's' : ''}</small></span>`).join('');
  }

  function afficherDecompte() {
    const ecart = new Date(C.date) - new Date();
    const el = $('decompte');
    if (ecart <= 0) {
      const jourJ = new Date(C.date).toDateString() === new Date().toDateString();
      el.innerHTML = '<p>' + (jourJ ? "C'est aujourd'hui, à tout à l'heure !" : 'Merci pour cette belle journée !') + '</p>';
      return;
    }
    const min = Math.floor(ecart / 60000);
    const j = Math.floor(min / 1440), h = Math.floor(min / 60) % 24, m = min % 60;
    el.innerHTML = cases([[j, 'jour'], [h, 'heure'], [m, 'minute']]);
  }

  /* ---------- Souvenirs ---------- */

  let photoCourante = 0;

  function ouvrirPhoto(i) {
    const photos = C.photos;
    photoCourante = (i + photos.length) % photos.length;
    const ph = photos[photoCourante];
    $('visionneuse-img').src = 'assets/photos/' + ph.fichier;
    $('visionneuse-img').alt = ph.legende || '';
    $('visionneuse-legende').textContent = '';
    $('visionneuse').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function fermerPhoto() {
    $('visionneuse').hidden = true;
    document.body.style.overflow = '';
  }

  function afficherSouvenirs() {
    const photos = C.photos || [];
    if (C.albumUrl) {
      $('lien-album').href = C.albumUrl;
      $('lien-album').hidden = false;
    }
    if (!photos.length) {
      if (C.albumUrl) {
        $('souvenirs-texte').textContent = "Toutes les photos de la journée sont dans l'album partagé.";
      } else if (new Date() > new Date(C.date)) {
        $('souvenirs-texte').textContent = 'Les photos arrivent très bientôt.';
      }
      return;
    }
    $('souvenirs-texte').textContent = 'Un avant-goût en dessins.';
    const grille = $('photos');
    photos.forEach((ph, i) => {
      const fig = document.createElement('figure');
      const img = document.createElement('img');
      img.src = 'assets/photos/' + ph.fichier;
      img.alt = ph.legende || '';
      img.loading = 'lazy';
      const cadre = document.createElement('div');
      cadre.className = 'cadre-photo';
      cadre.appendChild(img);
      fig.append(cadre);
      fig.tabIndex = 0;
      fig.addEventListener('click', () => ouvrirPhoto(i));
      fig.addEventListener('keydown', e => { if (e.key === 'Enter') ouvrirPhoto(i); });
      grille.appendChild(fig);
    });
    $('carrousel').hidden = false;
    const pas = () => (grille.firstElementChild ? grille.firstElementChild.offsetWidth + 16 : 600);
    $('car-prec').addEventListener('click', () => grille.scrollBy({ left: -pas(), behavior: 'smooth' }));
    $('car-suiv').addEventListener('click', () => grille.scrollBy({ left: pas(), behavior: 'smooth' }));
    $('vis-prec').addEventListener('click', () => ouvrirPhoto(photoCourante - 1));
    $('vis-suiv').addEventListener('click', () => ouvrirPhoto(photoCourante + 1));
    $('vis-fermer').addEventListener('click', fermerPhoto);
    $('visionneuse').addEventListener('click', e => { if (e.target === $('visionneuse')) fermerPhoto(); });
    document.addEventListener('keydown', e => {
      if ($('visionneuse').hidden) return;
      if (e.key === 'Escape') fermerPhoto();
      if (e.key === 'ArrowLeft') ouvrirPhoto(photoCourante - 1);
      if (e.key === 'ArrowRight') ouvrirPhoto(photoCourante + 1);
    });
  }

  /* ---------- Confettis ---------- */

  function confettis() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = $('confettis');
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const couleurs = ['#b3261e', '#14234a', '#2f6b4f', '#e8453c', '#ffffff'];
    const bouts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 100,
      y: innerHeight * .45,
      vx: (Math.random() - .5) * 16,
      vy: -Math.random() * 15 - 4,
      r: Math.random() * Math.PI,
      vr: (Math.random() - .5) * .3,
      w: 7 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      c: couleurs[Math.floor(Math.random() * couleurs.length)],
    }));
    const fin = Date.now() + 2800;
    (function image() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bouts.forEach(b => {
        b.vy += .35; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      });
      if (Date.now() < fin) requestAnimationFrame(image);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  // On ne ferme pas pendant la pioche, ni tant que le billet n'a pas été retourné.
  function peutFermer() {
    if (!$('etape-attente').hidden) return false;
    if (!$('etape-papier').hidden && !$('papier').classList.contains('ouvert')) return false;
    return true;
  }

  /* ---------- Démarrage ---------- */

  $('btn-piocher').addEventListener('click', piocher);
  $('papier').addEventListener('click', deplier);
  document.querySelectorAll('[data-fermer]').forEach(b => b.addEventListener('click', fermerFenetre));
  $('fenetre').addEventListener('click', e => {
    // Un clic à côté ferme la fenêtre, sauf pendant la pioche.
    if (e.target === $('fenetre') && peutFermer()) fermerFenetre();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('fenetre').hidden && peutFermer()) fermerFenetre();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && $('fenetre').hidden) rafraichir();
  });



  /* ---------- Neige légère ---------- */

  function neige() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const toile = $('neige');
    const ctx = toile.getContext('2d');
    let flocons = [];
    function taille() {
      const r = devicePixelRatio || 1;
      toile.width = innerWidth * r;
      toile.height = innerHeight * r;
      ctx.setTransform(r, 0, 0, r, 0, 0);
      const nombre = Math.round(innerWidth * innerHeight / 22000);
      flocons = Array.from({ length: nombre }, () => ({
        x: Math.random() * innerWidth,
        y: Math.random() * innerHeight,
        r: .8 + Math.random() * 2,
        v: .25 + Math.random() * .45,
        phase: Math.random() * 6.28,
        a: .35 + Math.random() * .4
      }));
    }
    function dessiner(t) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of flocons) {
        f.y += f.v * (1 + f.r / 3);
        f.x += Math.sin(t / 2200 + f.phase) * .3;
        if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fillStyle = `rgba(150, 168, 205, ${f.a})`;
        ctx.fill();
      }
      requestAnimationFrame(dessiner);
    }
    taille();
    addEventListener('resize', taille);
    requestAnimationFrame(dessiner);
  }

  afficherDecompte();
  setInterval(afficherDecompte, 30000);
  neige();
  afficherProgramme();
  afficherSouvenirs();
  rafraichir();
})();
