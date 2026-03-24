// ─── Catalogue des permissions (miroir du backend) ───────────────────────────
// Utilisé partout dans le frontend pour les vérifications can().

export interface PermissionGroup {
  label: string;
  description: string;
  permissions: Record<string, string>;
}

export const PERMISSION_CATALOG: Record<string, PermissionGroup> = {
  patients: {
    label: 'Patients',
    description: 'Gestion des fiches patients',
    permissions: {
      'patients.lire':      'Consulter la liste et les fiches patients',
      'patients.creer':     'Créer un patient (personnel / externe)',
      'patients.modifier':  "Modifier les informations d'un patient",
      'patients.supprimer': 'Supprimer un patient',
    },
  },
  dossiers: {
    label: 'Dossiers médicaux',
    description: 'Accès aux dossiers médicaux',
    permissions: {
      'dossiers.lire':     'Consulter les dossiers médicaux',
      'dossiers.creer':    'Créer un dossier médical',
      'dossiers.modifier': 'Modifier un dossier médical',
    },
  },
  consultations: {
    label: 'Consultations',
    description: 'Gestion des consultations médicales',
    permissions: {
      'consultations.lire':      'Voir les consultations',
      'consultations.creer':     'Saisir une consultation',
      'consultations.modifier':  'Modifier une consultation',
      'consultations.supprimer': 'Supprimer une consultation',
    },
  },
  prescriptions: {
    label: 'Prescriptions',
    description: 'Gestion des ordonnances',
    permissions: {
      'prescriptions.lire':     'Voir les prescriptions / ordonnances',
      'prescriptions.creer':    'Rédiger une prescription',
      'prescriptions.modifier': 'Modifier une prescription',
      'prescriptions.delivrer': 'Marquer une prescription comme délivrée',
    },
  },
  medicaments: {
    label: 'Catalogue médicaments',
    description: 'Gestion du catalogue pharmaceutique',
    permissions: {
      'medicaments.lire':      'Consulter le catalogue des médicaments',
      'medicaments.creer':     'Ajouter un médicament au catalogue',
      'medicaments.modifier':  'Modifier un médicament',
      'medicaments.supprimer': 'Supprimer un médicament du catalogue',
    },
  },
  receptions: {
    label: 'Réceptions de stock',
    description: 'Réception des livraisons et dons',
    permissions: {
      'receptions.lire':    'Voir les réceptions de stock',
      'receptions.creer':   'Créer une réception',
      'receptions.annuler': 'Annuler une réception',
    },
  },
  sorties: {
    label: 'Sorties de stock',
    description: 'Gestion des sorties manuelles',
    permissions: {
      'sorties.lire':  'Voir les sorties de stock',
      'sorties.creer': 'Créer une sortie manuelle',
    },
  },
  inventaires: {
    label: 'Inventaires',
    description: 'Inventaire physique du stock',
    permissions: {
      'inventaires.lire':    'Voir les inventaires',
      'inventaires.creer':   'Créer un inventaire',
      'inventaires.saisir':  'Saisir les quantités physiques',
      'inventaires.valider': 'Valider un inventaire',
    },
  },
  ventes: {
    label: 'Ventes',
    description: 'Ventes et encaissements à la pharmacie',
    permissions: {
      'ventes.lire':    'Voir les ventes et factures',
      'ventes.creer':   'Créer une vente (vendeur)',
      'ventes.payer':   'Encaisser un paiement (caissier)',
      'ventes.livrer':  'Marquer une vente comme livrée',
      'ventes.annuler': 'Annuler une vente',
    },
  },
  stock: {
    label: 'Stock & mouvements',
    description: 'Mouvements et réconciliation du stock',
    permissions: {
      'mouvements.lire':   'Voir les mouvements de stock',
      'stock.reconcilier': 'Réconcilier le stock (correction des écarts)',
    },
  },
  statistiques: {
    label: 'Statistiques',
    description: 'Tableaux de bord et rapports',
    permissions: {
      'stats.tableau_bord': 'Voir le tableau de bord principal',
      'stats.avancees':     "Voir les statistiques avancées et l'analyse ABC",
    },
  },
  administration: {
    label: 'Administration',
    description: 'Gestion des utilisateurs et de la plateforme',
    permissions: {
      'admin.utilisateurs.lire':        'Voir la liste des utilisateurs',
      'admin.utilisateurs.gerer':       'Gérer les comptes (valider, suspendre, modifier)',
      'admin.utilisateurs.permissions': 'Gérer les permissions des utilisateurs',
      'admin.audit.lire':               "Consulter le journal d'audit",
    },
  },
};

export type PermissionKey = string;

// Carte plate clé→libellé pour les lookups rapides
export const ALL_PERMISSIONS: Record<string, string> = Object.fromEntries(
  Object.values(PERMISSION_CATALOG).flatMap((g) => Object.entries(g.permissions)),
);
