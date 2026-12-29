"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartLineIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  Share2Icon,
  TargetIcon,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { SignalMark } from "@/components/shared/signal-mark";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";

type NavKey = "overview" | "platforms" | "goals" | "analytics" | "settings";

const NAV_ITEMS: { key: NavKey; segment: string; icon: LucideIcon }[] = [
  { key: "overview", segment: "", icon: LayoutDashboardIcon },
  { key: "platforms", segment: "platforms", icon: Share2Icon },
  { key: "goals", segment: "goals", icon: TargetIcon },
  { key: "analytics", segment: "analytics", icon: ChartLineIcon },
];

/** Shared look for menu entries: amber "tally" bar marks the active page. */
const MENU_BUTTON_CLASS =
  "relative h-9 rounded-lg px-2 text-sidebar-foreground/75 transition-colors hover:text-sidebar-foreground data-active:text-sidebar-foreground after:absolute after:inset-y-2 after:start-0 after:w-0.5 after:rounded-full after:bg-signal after:opacity-0 data-active:after:opacity-100";

type AppSidebarProps = {
  locale: Locale;
  brand: Dictionary["brand"];
  nav: Dictionary["nav"];
  footer: Dictionary["footer"];
};

export function AppSidebar({ locale, brand, nav, footer }: AppSidebarProps) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const isRtl = locale === "ar";
  const base = `/${locale}`;

  // On mobile the navigation lives in a sheet; close it after a choice so
  // the newly opened page is visible immediately.
  const closeMobileNav = () => {
    if (isMobile) setOpenMobile(false);
  };

  const isActive = (segment: string) => {
    const href = segment ? `${base}/${segment}` : base;
    return segment
      ? pathname === href || pathname.startsWith(`${href}/`)
      : pathname === base || pathname === `${base}/`;
  };

  const renderItem = ({ key, segment, icon: Icon }: (typeof NAV_ITEMS)[number]) => {
    const href = segment ? `${base}/${segment}` : base;
    const label = nav[key];
    return (
      <SidebarMenuItem key={key}>
        <SidebarMenuButton
          render={<Link href={href} onClick={closeMobileNav} />}
          isActive={isActive(segment)}
          tooltip={label}
          className={MENU_BUTTON_CLASS}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar side={isRtl ? "right" : "left"} collapsible="icon">
      <SidebarHeader className="p-2">
        <Link
          href={base}
          onClick={closeMobileNav}
          className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-foreground ring-1 ring-sidebar-border">
            <SignalMark className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold text-sidebar-foreground">
              {brand.name}
            </span>
            <span className="truncate text-[11px] text-sidebar-foreground/60">
              {brand.tagline}
            </span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarSeparator className="mx-3 w-auto" />

      <SidebarContent>
        <SidebarGroup className="gap-1">
          <SidebarGroupLabel className="text-[11px] font-medium text-sidebar-foreground/60">
            {nav.workspace}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label={nav.label}>
              <SidebarMenu className="gap-1">
                {NAV_ITEMS.map(renderItem)}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-1">
        <SidebarSeparator className="mx-3 mb-1 w-auto" />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href={`${base}/settings`} onClick={closeMobileNav} />}
              isActive={isActive("settings")}
              tooltip={nav.settings}
              className={MENU_BUTTON_CLASS}
            >
              <SettingsIcon aria-hidden="true" />
              <span>{nav.settings}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className="px-2 pb-1 font-mono text-[10px] leading-4 text-sidebar-foreground/55 group-data-[collapsible=icon]:hidden">
          {footer.version}
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
