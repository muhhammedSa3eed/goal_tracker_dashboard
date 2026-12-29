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
    platforms: {
      title: "Platforms",
      description:
        "Manage the YouTube, Instagram, and TikTok accounts you follow.",
      placeholderTitle: "Platform management arrives in Phase 04",
      placeholderDescription:
        "Adding, editing, and connecting your accounts — with clear connection and last-sync status — will live here.",
      phase: "Phase 04 · Platforms Management",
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
