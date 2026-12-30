const en = {
  meta: {
    title: "Content Hub",
    description:
      "Track your social media accounts, audience growth, and goals across YouTube, Instagram, and TikTok.",
  },
  brand: {
    name: "Content Hub",
    tagline: "Content & goals tracker",
  },
  nav: {
    label: "Primary navigation",
    workspace: "Workspace",
    overview: "Overview",
    platforms: "Platforms",
    goals: "Goals",
    analytics: "Analytics",
    settings: "Settings",
    toggleSidebar: "Toggle sidebar",
  },
  theme: {
    label: "Theme",
    light: "Light",
    dark: "Dark",
    system: "System",
  },
  language: {
    label: "Language",
    switchTo: "العربية",
    switchLabel: "Switch to Arabic",
  },
  account: {
    label: "Account",
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
  login: {
    title: "Sign in",
    heading: "Sign in to Content Hub",
    description: "Enter your account details to open the dashboard.",
    emailLabel: "Email",
    emailPlaceholder: "name@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    submit: "Sign in",
    submitting: "Signing in…",
    invalidCredentials: "Incorrect email or password.",
    tooManyAttempts: "Too many attempts. Wait a moment and try again.",
    genericError:
      "Could not sign in right now. Check your connection and try again.",
    privateNote:
      "Private dashboard — only the owner can sign in. There is no public sign-up.",
    footer: "Content Hub · Personal analytics workspace",
  },
  pages: {
    overview: {
      title: "Overview",
      description:
        "A summary of your accounts, goals, and progress at a glance.",
      placeholderTitle: "Your overview is not built yet",
      placeholderDescription:
        "Real totals, active goals, recent achievements, and upcoming deadlines will appear here in Phase 07, once the data layer and goals tracking exist.",
      phase: "Phase 07 · Dashboard Overview",
    },
    goals: {
      title: "Goals",
      description:
        "Create measurable goals for your content growth and follow them through to the deadline.",
      placeholderTitle: "Goal management arrives in Phase 05",
      placeholderDescription:
        "Creating, filtering, editing, and deleting measurable goals — tied to a platform or global — will live here.",
      phase: "Phase 05 · Goals Management",
    },
    analytics: {
      title: "Analytics",
      description: "See how your audience and views change over time.",
      placeholderTitle: "Charts arrive in Phase 08",
      placeholderDescription:
        "Audience growth, views, goals progress, and platform comparisons will be charted here from real saved snapshots, with period and platform filters.",
      phase: "Phase 08 · Analytics & Charts",
    },
    settings: {
      title: "Settings",
      description: "Control sync, appearance, and dashboard preferences.",
      placeholderTitle: "Settings arrive in Phase 11",
      placeholderDescription:
        "Sync schedule, timezone, dashboard defaults, platform sync toggles, and data export will be configured here.",
      phase: "Phase 11 · Settings & Preferences",
    },
  },
  platforms: {
    title: "Platforms",
    description:
      "Manage the YouTube, Instagram, and TikTok accounts you follow.",
    names: {
      youtube: "YouTube",
      instagram: "Instagram",
      tiktok: "TikTok",
    },
    addAccount: "Add account",
    editAccount: "Edit account",
    deleteAccount: "Delete account",
    deleteTitle: "Delete this account?",
    deleteDescription:
      "This removes the account record and its saved metric snapshots. This action cannot be undone.",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving…",
    confirmDelete: "Delete account",
    deleting: "Deleting…",
    platform: "Platform",
    displayName: "Display name",
    displayNamePlaceholder: "e.g. My channel",
    handle: "Handle",
    handlePlaceholder: "e.g. mychannel",
    profileUrl: "Profile URL",
    profileUrlPlaceholder: "https://youtube.com/@mychannel",
    status: "Status",
    statusManual: "Manual (not API-connected)",
    statusDisconnected: "Not connected",
    statusConnected: "Connected",
    statusError: "Connection error",
    paused: "Tracking paused",
    pauseTracking: "Pause tracking",
    resumeTracking: "Resume tracking",
    lastSync: "Last sync",
    neverSynced: "Never",
    accountsCount: "accounts",
    accountCountOne: "account",
    noAccounts: "No accounts added for this platform yet.",
    noAccountsHint: "Add an account to start tracking it in Content Hub.",
    addForPlatform: "Add {platform} account",
    viewPlatform: "Platform details",
    backToPlatforms: "Back to platforms",
    duplicateHandle:
      "An account with this handle already exists on this platform.",
    duplicateUrl: "An account with this URL already exists on this platform.",
    formError: "Could not save the account. Check the details and try again.",
    deleteError: "Could not delete the account. Please try again.",
    statusUpdateError: "Could not update tracking status. Please try again.",
    fieldRequired: "This field is required.",
    fieldHandle: "Use letters, numbers, dot, underscore, or dash.",
    fieldUrl: "Enter a valid http(s) URL.",
    loadError: "Could not load platforms. Check the database connection.",
    helperNote:
      "Accounts added here are manual records. Official API connections and metric sync arrive in later phases.",
  },
  states: {
    loading: "Loading…",
    errorTitle: "This section failed to load",
    errorDescription:
      "Something went wrong while displaying this page. Try again — if the problem persists, check the server logs.",
    retry: "Try again",
    errorReference: "Reference",
    notFoundTitle: "Page not found",
    notFoundDescription:
      "The address you opened does not match any page in Content Hub.",
    backToOverview: "Back to overview",
  },
  footer: {
    version: "v0.1 · Foundation",
  },
};

export default en;
export type Dictionary = typeof en;
