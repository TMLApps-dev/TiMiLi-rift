import type { AvatarThemeId } from '../customization/avatarThemes';
import type { LineageId } from '../customization/lineages';
import type { RiftPatternType } from '../weaving/WeaveTypes';

export type Language = 'fr' | 'en';

export interface LineageTranslation {
  name: string;
  element: string;
  passiveLine: string;
  dashLine: string;
}

export interface Translations {
  gameTitle: string;
  shortTitle: string;
  worldSubtitle: string;
  heroName: string;
  play: string;
  jump: string;
  doubleJump: string;
  dash: string;
  crystals: string;
  combo: string;
  overcharge: string;
  overchargeActive: string;
  pause: string;
  resume: string;
  bestScore: string;
  playAgain: string;
  restart: string;
  mainMenu: string;
  settings: string;
  sound: string;
  soundOn: string;
  soundOff: string;
  language: string;
  score: string;
  distance: string;
  shards: string;
  bestCombo: string;
  bestDistance: string;
  totalShards: string;
  newRecord: string;
  gameOverTitle: string;
  pausedTitle: string;
  readyTitle: string;
  readyPrompt: string;
  readyPromptMobile: string;
  startRun: string;
  controlsDesktop: string;
  controlsMobile: string;
  tutorialJump: string;
  tutorialDoubleJump: string;
  tutorialDash: string;
  tutorialOvercharge: string;
  tutorialMobileJump: string;
  tutorialMobileDoubleJump: string;
  tutorialMobileDash: string;
  tutorialMobilePause: string;
  reducedMotion: string;
  reducedMotionDesc: string;
  screenShake: string;
  screenShakeDesc: string;
  showHints: string;
  showHintsDesc: string;
  statisticsTitle: string;
  resetData: string;
  resetConfirmTitle: string;
  resetConfirmMessage: string;
  resetConfirmAction: string;
  cancel: string;
  close: string;
  on: string;
  off: string;
  onShort: string;
  offShort: string;
  comboLabel: (mult: number) => string;
  metersUnit: string;
  secondsUnit: string;
  dashReady: string;
  settingsTitle: string;
  controlHintBar: string;

  // PWA Installation
  installTitle: string;
  installDescription: string;
  installAction: string;
  installLater: string;
  installHowTo: string;
  installSettingTitle: string;
  installSettingDesc: string;
  installIosTitle: string;
  installIosStep1: string;
  installIosStep2: string;
  installIosStep3: string;
  installUnsupportedTitle: string;
  installUnsupportedMessage: string;

  // Avatar Customization & Lineages
  customize: string;
  customizeTitle: string;
  customizeSubtitle: string;
  apply: string;
  back: string;
  avatarThemeNames: Record<AvatarThemeId, string>;
  avatarThemeSubtitles: Record<AvatarThemeId, string>;
  lineageSectionTitle: string;
  variantSectionTitle: string;
  lineages: Record<LineageId, LineageTranslation>;
  unlockedBadge: string;
  lineageUnlockedTitle: string;
  lockedLabel: string;
  unlockRemaining: (pts: number) => string;
  cumulativeScoreLabel: string;
  emberShieldActive: string;

  // Local Top 10 Leaderboard
  leaderboard: string;
  leaderboardTitle: string;
  leaderboardSubtitle: string;
  leaderboardEmpty: string;
  leaderboardRankHeader: string;
  leaderboardScoreHeader: string;
  leaderboardDistanceHeader: string;
  leaderboardDateHeader: string;
  leaderboardReset: string;
  leaderboardResetConfirmTitle: string;
  leaderboardResetConfirmMessage: string;
  leaderboardResetConfirmAction: string;
  localRankBadge: (rank: number) => string;

  // Global Leaderboard & Anonymous Identity
  globalLeaderboardTab: string;
  localLeaderboardTab: string;
  globalLeaderboardTitle: string;
  globalLeaderboardSubtitle: string;
  globalLeaderboardEmpty: string;
  globalLeaderboardError: string;
  globalLeaderboardUnconfigured: string;
  globalLeaderboardLoading: string;
  globalLeaderboardRefresh: string;
  globalLeaderboardRetry: string;
  globalLeaderboardLoadMore: string;
  globalPlayerHeader: string;
  globalYouBadge: string;
  globalYourRankLabel: string;
  globalUnrankedLabel: string;
  globalPlayersCount: (shown: number, total: number) => string;
  globalRankOutOf: (rank: number, total: number) => string;
  anonymousPlayerLabel: string;
  scoreSubmitting: string;
  scoreSubmitted: string;
  scoreSubmittedBest: string;
  scoreSubmitFailed: string;
  scoreSubmitOffline: string;
  scoreSubmitRetry: string;

  // Rift Weaving
  riftDetected: string;
  weaveTheMagic: string;
  dragThroughAnchors: string;
  riftRestored: string;
  tryAgainWeave: string;
  riftRestorationLabel: string;
  riftsWovenRunLabel: string;
  riftPatternNames: Record<RiftPatternType, string>;

  // HTML5 Portal Resilience
  storageUnavailableNotice: string;
  fullscreenEnter: string;
  fullscreenExit: string;
  runtimeErrorTitle: string;
  runtimeErrorDesc: string;
  runtimeErrorReload: string;
}

const FR: Translations = {
  gameTitle: 'TiMiLi Rift',
  shortTitle: 'TiMiLi',
  worldSubtitle: 'Monde 1 · Terres Célestes',
  heroName: 'Volt',
  play: 'Jouer',
  jump: 'Sauter',
  doubleJump: 'Double saut',
  dash: 'Dash',
  crystals: 'Cristaux',
  combo: 'Combo',
  overcharge: 'Surcharge',
  overchargeActive: 'SURCHARGE ACTIVE',
  pause: 'Pause',
  resume: 'Reprendre',
  bestScore: 'Meilleur score',
  playAgain: 'Rejouer',
  restart: 'Recommencer',
  mainMenu: 'Menu principal',
  settings: 'Paramètres',
  sound: 'Audio',
  soundOn: 'Audio activé',
  soundOff: 'Son coupé',
  language: 'Langue',
  score: 'Score',
  distance: 'Distance',
  shards: 'Éclats',
  bestCombo: 'Meilleur combo',
  bestDistance: 'Meilleure distance',
  totalShards: 'Total des cristaux',
  newRecord: 'Nouveau record !',
  gameOverTitle: 'Fin de course',
  pausedTitle: 'Jeu en pause',
  readyTitle: 'Prêt à galoper ?',
  readyPrompt: 'Appuie sur Espace ou touche « C’est parti » pour lancer la course',
  readyPromptMobile: 'Touchez « C’est parti » pour lancer la course',
  startRun: 'C’est parti',
  controlsDesktop: 'Espace : Sauter / Double saut · Maj ou → : Dash · Échap : Pause',
  controlsMobile: 'Boutons : Sauter · Dash',
  tutorialJump: 'Touchez l’écran ou Espace pour sauter',
  tutorialDoubleJump: 'Encore en plein vol pour un double saut',
  tutorialDash: 'Dash pour briser les murs de cristal',
  tutorialOvercharge: 'Remplissez la Surcharge pour devenir invincible',
  tutorialMobileJump: 'SAUT : Touchez le bouton pour sauter.',
  tutorialMobileDoubleJump: "DOUBLE SAUT : Touchez une deuxième fois en l'air.",
  tutorialMobileDash: 'DASH : Touchez le bouton éclair pour foncer et briser les cristaux.',
  tutorialMobilePause: 'PAUSE : Touchez le bouton pause.',
  reducedMotion: 'Mouvements réduits',
  reducedMotionDesc: 'Réduit les animations et effets visuels non essentiels.',
  screenShake: 'Tremblement d’écran',
  screenShakeDesc: 'Active ou désactive les effets de tremblement de caméra.',
  showHints: 'Indices de commandes',
  showHintsDesc: 'Affiche les instructions de commandes pendant la partie.',
  statisticsTitle: 'Statistiques',
  resetData: 'Réinitialiser les records',
  resetConfirmTitle: 'Réinitialiser les records',
  resetConfirmMessage: 'Voulez-vous vraiment réinitialiser vos records ? Cette action est irréversible.',
  resetConfirmAction: 'Réinitialiser',
  cancel: 'Annuler',
  close: 'Fermer',
  on: 'Activé',
  off: 'Désactivé',
  onShort: 'ON',
  offShort: 'OFF',
  comboLabel: (mult: number) => `x${mult}`,
  metersUnit: 'm',
  secondsUnit: 's',
  dashReady: 'Prêt',
  settingsTitle: 'Paramètres',
  controlHintBar: 'Espace / Toucher : Sauter · Double saut · Maj / → : Dash · Échap : Pause',

  // PWA Installation
  installTitle: 'Installer TiMiLi Rift',
  installDescription: "Profitez du jeu directement depuis votre écran d'accueil !",
  installAction: 'Installer',
  installLater: 'Plus tard',
  installHowTo: 'Comment installer',
  installSettingTitle: 'Application hors ligne',
  installSettingDesc: 'Ajouter TiMiLi Rift sur votre écran d’accueil.',
  installIosTitle: 'Installer sur iPhone / iPad',
  installIosStep1: '1. Appuyez sur le bouton Partager.',
  installIosStep2: '2. Sélectionnez « Sur l’écran d’accueil ».',
  installIosStep3: '3. Confirmez en appuyant sur « Ajouter ».',
  installUnsupportedTitle: 'Installation navigateur',
  installUnsupportedMessage:
    "L'installation directe n'est pas disponible actuellement via ce navigateur.",

  // Avatar Customization & Lineages
  customize: 'Personnaliser',
  customizeTitle: 'Personnaliser',
  customizeSubtitle: 'Choisissez votre lignée élémentaire et sa variante',
  apply: 'Appliquer',
  back: 'Retour',
  avatarThemeNames: {
    volt: 'Volt',
    magma: 'Obsidienne',
    ruby: 'Rubis',
    emerald: 'Émeraude',
    amethyst: 'Améthyste',
    solar: 'Solaire',
    arctic: 'Arctique',
    shadow: 'Ombre',
    rose: 'Rose',
  },
  avatarThemeSubtitles: {
    volt: 'Bleu électrique & or',
    magma: 'Noir obsidienne & orange',
    ruby: 'Rouge forge & or',
    emerald: 'Vert électrique & jade',
    amethyst: 'Violet cosmique & prisme',
    solar: 'Or flamboyant & ambre',
    arctic: 'Argent & bleu glacier',
    shadow: 'Nuit cosmique & violet',
    rose: 'Givre aurore & rose',
  },
  lineageSectionTitle: 'Lignées élémentaires',
  variantSectionTitle: 'Variante de couleur',
  lineages: {
    volt: {
      name: 'Volt',
      element: 'Électricité',
      passiveLine: 'Passif : léger aimant à cristaux.',
      dashLine: 'Dash : éclair rapide et large.',
    },
    magma: {
      name: 'Magma',
      element: 'Feu',
      passiveLine: 'Passif : bouclier anti-choc (1/course).',
      dashLine: 'Dash : brise les obstacles renforcés.',
    },
    cryo: {
      name: 'Cryo',
      element: 'Glace',
      passiveLine: 'Passif : plané ralenti en double saut.',
      dashLine: 'Dash : givre les obstacles (1,5 s).',
    },
    aether: {
      name: 'Aether',
      element: 'Énergie',
      passiveLine: 'Passif : combo étendu à 3 s.',
      dashLine: 'Dash : +1 combo par cristal brisé.',
    },
  },
  unlockedBadge: 'Débloqué !',
  lineageUnlockedTitle: 'Nouvelle lignée débloquée !',
  lockedLabel: 'Verrouillé',
  unlockRemaining: (pts: number) => `${pts.toLocaleString()} pts restants`,
  cumulativeScoreLabel: 'Score cumulé',
  emberShieldActive: 'Bouclier',

  // Local Top 10 Leaderboard
  leaderboard: 'Classement',
  leaderboardTitle: 'Classement local',
  leaderboardSubtitle: 'Top 10 enregistré sur cet appareil',
  leaderboardEmpty:
    'Aucune partie enregistrée pour le moment. Lance une course pour entrer dans le Top 10 !',
  leaderboardRankHeader: '#',
  leaderboardScoreHeader: 'Score',
  leaderboardDistanceHeader: 'Distance',
  leaderboardDateHeader: 'Date',
  leaderboardReset: 'Réinitialiser',
  leaderboardResetConfirmTitle: 'Réinitialiser le classement',
  leaderboardResetConfirmMessage:
    'Voulez-vous vraiment effacer les 10 meilleurs scores locaux ? Cette action est irréversible.',
  leaderboardResetConfirmAction: 'Réinitialiser',
  localRankBadge: (rank: number) => `Top ${rank} local`,

  // Global Leaderboard & Anonymous Identity
  globalLeaderboardTab: 'Mondial',
  localLeaderboardTab: 'Local',
  globalLeaderboardTitle: 'Classement mondial',
  globalLeaderboardSubtitle: 'Top 100 mondial · Meilleur score par joueur',
  globalLeaderboardEmpty:
    'Aucun score mondial enregistré pour le moment. Sois le premier à entrer dans le Top 100 !',
  globalLeaderboardError:
    'Impossible de charger le classement mondial pour le moment.',
  globalLeaderboardUnconfigured:
    'Le classement mondial nécessite la configuration Supabase (VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY).',
  globalLeaderboardLoading: 'Chargement du classement...',
  globalLeaderboardRefresh: 'Actualiser',
  globalLeaderboardRetry: 'Réessayer',
  globalLeaderboardLoadMore: 'Charger plus',
  globalPlayerHeader: 'Joueur',
  globalYouBadge: 'VOUS',
  globalYourRankLabel: 'Votre position mondiale',
  globalUnrankedLabel: 'Non classé · Terminez une course pour entrer au classement',
  globalPlayersCount: (shown: number, total: number) => `${shown} / ${total}`,
  globalRankOutOf: (rank: number, total: number) => `#${rank} sur ${total.toLocaleString('fr-FR')}`,
  anonymousPlayerLabel: 'Identifiant anonyme',
  scoreSubmitting: 'Envoi du score mondial...',
  scoreSubmitted: 'Score enregistré au classement mondial !',
  scoreSubmittedBest: 'Nouveau record personnel mondial !',
  scoreSubmitFailed: 'Envoi mondial indisponible (record local conservé).',
  scoreSubmitOffline: 'Hors ligne · Score sauvegardé localement.',
  scoreSubmitRetry: 'Réessayer l’envoi',

  // Rift Weaving
  riftDetected: 'FAILLE DÉTECTÉE',
  weaveTheMagic: 'TISSEZ LA MAGIE',
  dragThroughAnchors: 'Reliez les ancres dans l’ordre',
  riftRestored: 'FAILLE RESTAURÉE !',
  tryAgainWeave: 'RÉESSAYEZ',
  riftRestorationLabel: 'Restauration des failles',
  riftsWovenRunLabel: 'Failles tissées',
  riftPatternNames: {
    bridge: 'Pont Astral',
    spiral: 'Spirale Dorée',
    star: 'Constellation',
  },

  // HTML5 Portal Resilience
  storageUnavailableNotice:
    'Stockage local bloqué · La progression de cette session ne sera pas sauvegardée.',
  fullscreenEnter: 'Plein écran',
  fullscreenExit: 'Quitter le plein écran',
  runtimeErrorTitle: 'Une erreur est survenue',
  runtimeErrorDesc: 'Le jeu n’a pas pu continuer correctement. Rechargez pour réessayer.',
  runtimeErrorReload: 'Recharger',
};

const EN: Translations = {
  gameTitle: 'TiMiLi Rift',
  shortTitle: 'TiMiLi',
  worldSubtitle: 'World 1 · Skylands',
  heroName: 'Volt',
  play: 'Play',
  jump: 'Jump',
  doubleJump: 'Double Jump',
  dash: 'Dash',
  crystals: 'Crystals',
  combo: 'Combo',
  overcharge: 'Overcharge',
  overchargeActive: 'OVERCHARGE ACTIVE',
  pause: 'Pause',
  resume: 'Resume',
  bestScore: 'Best Score',
  playAgain: 'Play Again',
  restart: 'Restart',
  mainMenu: 'Main Menu',
  settings: 'Settings',
  sound: 'Audio',
  soundOn: 'Audio enabled',
  soundOff: 'Sound muted',
  language: 'Language',
  score: 'Score',
  distance: 'Distance',
  shards: 'Shards',
  bestCombo: 'Best Combo',
  bestDistance: 'Best Distance',
  totalShards: 'Total Crystals',
  newRecord: 'New Record!',
  gameOverTitle: 'Run Complete',
  pausedTitle: 'Game Paused',
  readyTitle: 'Ready to Ride?',
  readyPrompt: 'Press Space or tap Start Run to begin',
  readyPromptMobile: 'Tap Start Run to begin',
  startRun: 'Start Run',
  controlsDesktop: 'Space: Jump / Double Jump · Shift or →: Dash · Esc: Pause',
  controlsMobile: 'Buttons: Jump · Dash',
  tutorialJump: 'Tap screen or press Space to jump',
  tutorialDoubleJump: 'Tap again mid-air to double jump',
  tutorialDash: 'Dash to shatter weak crystal walls',
  tutorialOvercharge: 'Fill Overcharge to surge with invincibility',
  tutorialMobileJump: 'JUMP: Tap the button to jump.',
  tutorialMobileDoubleJump: 'DOUBLE JUMP: Tap again while airborne.',
  tutorialMobileDash: 'DASH: Tap the lightning button to dash and break crystals.',
  tutorialMobilePause: 'PAUSE: Tap the pause button.',
  reducedMotion: 'Reduced Motion',
  reducedMotionDesc: 'Reduces unnecessary animations and visual effects.',
  screenShake: 'Screen Shake',
  screenShakeDesc: 'Enables or disables camera shake effects.',
  showHints: 'Control Hints',
  showHintsDesc: 'Shows gameplay control instructions on screen.',
  statisticsTitle: 'Player Statistics',
  resetData: 'Reset High Scores',
  resetConfirmTitle: 'Reset High Scores',
  resetConfirmMessage: 'Are you sure you want to reset your records? This action cannot be undone.',
  resetConfirmAction: 'Reset',
  cancel: 'Cancel',
  close: 'Close',
  on: 'On',
  off: 'Off',
  onShort: 'ON',
  offShort: 'OFF',
  comboLabel: (mult: number) => `x${mult}`,
  metersUnit: 'm',
  secondsUnit: 's',
  dashReady: 'Ready',
  settingsTitle: 'Settings',
  controlHintBar: 'Space / Tap: Jump · Double Jump · Shift / →: Dash · Esc: Pause',

  // PWA Installation
  installTitle: 'Install TiMiLi Rift',
  installDescription: 'Play directly from your home screen!',
  installAction: 'Install',
  installLater: 'Maybe later',
  installHowTo: 'How to install',
  installSettingTitle: 'Install App',
  installSettingDesc: 'Add TiMiLi Rift to your home screen.',
  installIosTitle: 'Install on iPhone / iPad',
  installIosStep1: '1. Tap the Share button.',
  installIosStep2: '2. Select "Add to Home Screen".',
  installIosStep3: '3. Confirm by tapping "Add".',
  installUnsupportedTitle: 'Browser Installation',
  installUnsupportedMessage:
    'Installation is not currently available through this browser.',

  // Avatar Customization & Lineages
  customize: 'Customize',
  customizeTitle: 'Customize',
  customizeSubtitle: 'Choose your elemental lineage and color variant',
  apply: 'Apply',
  back: 'Back',
  avatarThemeNames: {
    volt: 'Volt',
    magma: 'Obsidian',
    ruby: 'Ruby',
    emerald: 'Emerald',
    amethyst: 'Amethyst',
    solar: 'Solar',
    arctic: 'Arctic',
    shadow: 'Shadow',
    rose: 'Rose',
  },
  avatarThemeSubtitles: {
    volt: 'Electric blue & gold',
    magma: 'Obsidian black & orange',
    ruby: 'Forge crimson & gold',
    emerald: 'Electric jade & teal',
    amethyst: 'Cosmic violet & prism',
    solar: 'Solar amber & gold',
    arctic: 'Silver & glacier blue',
    shadow: 'Cosmic void & violet',
    rose: 'Aurora frost & rose',
  },
  lineageSectionTitle: 'Elemental Lineages',
  variantSectionTitle: 'Color Variant',
  lineages: {
    volt: {
      name: 'Volt',
      element: 'Electricity',
      passiveLine: 'Passive: small crystal magnet.',
      dashLine: 'Dash: fast lightning crystal sweep.',
    },
    magma: {
      name: 'Magma',
      element: 'Fire',
      passiveLine: 'Passive: 1-hit ember shield per run.',
      dashLine: 'Dash: smashes reinforced obstacles.',
    },
    cryo: {
      name: 'Cryo',
      element: 'Ice',
      passiveLine: 'Passive: slower double-jump fall.',
      dashLine: 'Dash: slows nearby obstacles (1.5s).',
    },
    aether: {
      name: 'Aether',
      element: 'Energy',
      passiveLine: 'Passive: 3s combo timer window.',
      dashLine: 'Dash: +1 combo per crystal dashed.',
    },
  },
  unlockedBadge: 'Unlocked!',
  lineageUnlockedTitle: 'New Lineage Unlocked!',
  lockedLabel: 'Locked',
  unlockRemaining: (pts: number) => `${pts.toLocaleString()} pts left`,
  cumulativeScoreLabel: 'Total Score',
  emberShieldActive: 'Shield',

  // Local Top 10 Leaderboard
  leaderboard: 'Leaderboard',
  leaderboardTitle: 'Local Leaderboard',
  leaderboardSubtitle: 'Top 10 saved on this device',
  leaderboardEmpty:
    'No runs recorded yet. Start a run to claim a spot in the Top 10!',
  leaderboardRankHeader: '#',
  leaderboardScoreHeader: 'Score',
  leaderboardDistanceHeader: 'Distance',
  leaderboardDateHeader: 'Date',
  leaderboardReset: 'Reset',
  leaderboardResetConfirmTitle: 'Reset Leaderboard',
  leaderboardResetConfirmMessage:
    'Are you sure you want to clear the local Top 10 leaderboard? This action cannot be undone.',
  leaderboardResetConfirmAction: 'Reset',
  localRankBadge: (rank: number) => `Local #${rank}`,

  // Global Leaderboard & Anonymous Identity
  globalLeaderboardTab: 'Global',
  localLeaderboardTab: 'Local',
  globalLeaderboardTitle: 'Global Leaderboard',
  globalLeaderboardSubtitle: 'Global Top 100 · Best score per player',
  globalLeaderboardEmpty:
    'No global scores recorded yet. Complete a run to claim #1!',
  globalLeaderboardError:
    'Unable to load the global leaderboard right now.',
  globalLeaderboardUnconfigured:
    'Global leaderboard requires Supabase configuration (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).',
  globalLeaderboardLoading: 'Loading global rankings...',
  globalLeaderboardRefresh: 'Refresh',
  globalLeaderboardRetry: 'Retry',
  globalLeaderboardLoadMore: 'Load more',
  globalPlayerHeader: 'Player',
  globalYouBadge: 'YOU',
  globalYourRankLabel: 'Your Global Rank',
  globalUnrankedLabel: 'Unranked · Complete a run to enter the rankings',
  globalPlayersCount: (shown: number, total: number) => `${shown} / ${total}`,
  globalRankOutOf: (rank: number, total: number) => `#${rank} of ${total.toLocaleString('en-US')}`,
  anonymousPlayerLabel: 'Anonymous ID',
  scoreSubmitting: 'Submitting global score...',
  scoreSubmitted: 'Score saved to global leaderboard!',
  scoreSubmittedBest: 'New global personal best!',
  scoreSubmitFailed: 'Global submission unavailable (local record saved).',
  scoreSubmitOffline: 'Offline · Score saved locally.',
  scoreSubmitRetry: 'Retry upload',

  // Rift Weaving
  riftDetected: 'RIFT DETECTED',
  weaveTheMagic: 'WEAVE THE MAGIC',
  dragThroughAnchors: 'DRAG THROUGH THE ANCHORS',
  riftRestored: 'RIFT RESTORED!',
  tryAgainWeave: 'TRY AGAIN',
  riftRestorationLabel: 'RIFT RESTORATION',
  riftsWovenRunLabel: 'Rifts Woven',
  riftPatternNames: {
    bridge: 'Bridge Weave',
    spiral: 'Spiral Weave',
    star: 'Star Weave',
  },

  // HTML5 Portal Resilience
  storageUnavailableNotice:
    'Local storage blocked · Session progress will not be saved.',
  fullscreenEnter: 'Fullscreen',
  fullscreenExit: 'Exit Fullscreen',
  runtimeErrorTitle: 'Something went wrong',
  runtimeErrorDesc: 'The game encountered an unexpected error. Reload to continue.',
  runtimeErrorReload: 'Reload',
};

const DICTIONARIES: Record<Language, Translations> = { fr: FR, en: EN };

export function getTranslations(lang: Language): Translations {
  return DICTIONARIES[lang] ?? FR;
}
