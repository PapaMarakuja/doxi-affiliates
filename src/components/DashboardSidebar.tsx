"use client";

import { Fragment, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faAnglesLeft, faAnglesRight, faChevronDown, faShieldHalved } from "@fortawesome/free-solid-svg-icons";
import ThemeToggle from "./ThemeToggle";
import { useSlidingIndicator } from "@/src/hooks/useSlidingIndicator";
import { useNavigation } from "@/src/contexts/NavigationContext";
import { useSidebarMenu } from "@/src/contexts/SidebarMenuContext";
import { iconMap } from "@/src/lib/sidebar/iconMap";
import type { SidebarItem } from "@/src/types/sidebarItem";
import { Skeleton } from "./ui/Skeleton";
import Logo from "@/src/assets/images/doxi-club.png";
import Image from "next/image";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

/** Renders a single nav item, resolving the icon string from the iconMap. */
function NavItem({
  item,
  collapsed,
  isActive,
  onMobileClose,
}: {
  item: SidebarItem;
  collapsed: boolean;
  isActive: boolean;
  onMobileClose: () => void;
}) {
  const { navigate } = useNavigation();
  const icon = iconMap[item.icon];

  // Silently skip items whose icon string is not in the map to avoid crashes.
  if (!icon) return null;

  return (
    <Link
      key={item.id}
      href={item.route}
      onClick={onMobileClose}
      onNavigate={(event) => {
        event.preventDefault();
        navigate(item.route);
      }}
      aria-current={isActive ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={`sidebar-link ${isActive ? "sidebar-link--active" : ""} ${collapsed ? "sidebar-link--collapsed" : ""
        }`}
    >
      <span className="sidebar-link-icon">
        <FontAwesomeIcon icon={icon} />
      </span>
      {!collapsed && <span className="sidebar-link-text">{item.label}</span>}
    </Link>
  );
}

const ACTIVE_LINK = '[aria-current="page"]';
const CLOSED_SECTIONS_KEY = "doxi_sidebar_closed_sections";
const MOBILE_QUERY = "(max-width: 768px)"; // mesmo corte do layout.css

function subscribeMobile(callback: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function readClosedSections(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(CLOSED_SECTIONS_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return []; // cache inválido: começa tudo aberto
  }
}

interface MenuSection {
  title: string;
  role: SidebarItem["required_role"];
  items: SidebarItem[];
}

/** Agrupa mantendo a ordem do menu: itens de afiliado em "Afiliados"; admin pelo `section` (ou "Administrativo"). */
function buildSections(items: SidebarItem[]): MenuSection[] {
  const sections: MenuSection[] = [];
  for (const item of items) {
    const title = item.required_role === "affiliate" ? "Afiliados" : item.section || "Administrativo";
    const section = sections.find((s) => s.title === title);
    if (section) section.items.push(item);
    else sections.push({ title, role: item.required_role, items: [item] });
  }
  return sections;
}

/** Grupo que abre e fecha. A animação é só CSS (grid-template-rows), sem medir altura em JS. */
function SidebarSection({
  title,
  open,
  locked,
  collapsed,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  locked: boolean;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  // Com a barra recolhida (só ícones) não tem título pra clicar: mostra tudo
  const visible = collapsed || open;
  return (
    <div className="sidebar-section">
      {collapsed ? (
        <div className="sidebar-section-divider" />
      ) : (
        <button
          type="button"
          className="sidebar-section-toggle"
          aria-expanded={open}
          onClick={onToggle}
          disabled={locked}
          title={locked ? "A página aberta está neste grupo" : undefined}
        >
          <span>{title}</span>
          <FontAwesomeIcon icon={faChevronDown} className="sidebar-section-chevron" />
        </button>
      )}
      <div className="sidebar-section-body" data-open={visible} inert={!visible}>
        <div className="sidebar-section-items">{children}</div>
      </div>
    </div>
  );
}

export default function DashboardSidebar({
  collapsed: collapsedSetting,
  onToggle,
  mobileOpen,
  onMobileClose,
}: Props) {
  // No celular o menu é uma gaveta: sempre completo, mesmo se a barra foi recolhida no computador
  const isMobile = useSyncExternalStore(subscribeMobile, () => window.matchMedia(MOBILE_QUERY).matches, () => false);
  const collapsed = collapsedSetting && !isMobile;
  const { topItems, bottomItems, isLoading } = useSidebarMenu();
  const { activePath } = useNavigation();

  const indicatorKey = isLoading ? "" : activePath;
  const topListRef = useSlidingIndicator<HTMLDivElement>(indicatorKey, ACTIVE_LINK);
  const bottomListRef = useSlidingIndicator<HTMLDivElement>(indicatorKey, ACTIVE_LINK);

  const isActive = (route: string) => {
    if (route === "/dashboard") return activePath === "/dashboard";
    return activePath.startsWith(route);
  };

  // Grupos fechados ficam salvos no navegador. Ler no primeiro render é seguro: no servidor o menu ainda é esqueleto.
  const [closedSections, setClosedSections] = useState<string[]>(readClosedSections);

  const toggleSection = (title: string) =>
    setClosedSections((prev) => {
      const next = prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title];
      try {
        localStorage.setItem(CLOSED_SECTIONS_KEY, JSON.stringify(next));
      } catch {
        // sem localStorage: só não lembra
      }
      return next;
    });

  const renderItems = (items: SidebarItem[]) =>
    items.map((item) => (
      <NavItem
        key={item.id}
        item={item}
        collapsed={collapsed}
        isActive={isActive(item.route)}
        onMobileClose={onMobileClose}
      />
    ));

  const renderGroupedItems = (items: SidebarItem[]) => {
    const sections = buildSections(items);
    // Um grupo só (ex.: afiliado): lista simples, sem título
    if (sections.length <= 1) return renderItems(items);

    const firstAdmin = sections.findIndex((section) => section.role === "admin");
    const showAdminArea = firstAdmin > 0; // só quando também tem área de afiliado acima

    return sections.map((section, index) => {
      // O grupo da página atual fica sempre aberto
      const hasActive = section.items.some((item) => isActive(item.route));
      return (
        <Fragment key={section.title}>
          {showAdminArea && index === firstAdmin && (
            <div className="sidebar-area">
              <div className="sidebar-area-divider" />
              {!collapsed && (
                <div className="sidebar-area-title">
                  <FontAwesomeIcon icon={faShieldHalved} />
                  Administrativo
                </div>
              )}
            </div>
          )}
        <SidebarSection
          key={section.title}
          title={section.title}
          collapsed={collapsed}
          open={hasActive || !closedSections.includes(section.title)}
          locked={hasActive}
          onToggle={() => toggleSection(section.title)}
        >
          {renderItems(section.items)}
        </SidebarSection>
        </Fragment>
      );
    });
  };

  return (
    <>
      <div className="sidebar-overlay" data-open={mobileOpen} onClick={onMobileClose} />
      <aside
        className={`sidebar ${collapsed ? "sidebar--collapsed" : "sidebar--expanded"} ${mobileOpen ? "sidebar--mobile-open" : ""
          }`}
      >
        <div className={`sidebar-logo ${collapsed ? "sidebar-logo--collapsed" : ""}`}>
          <div className="sidebar-logo-container gap-2.5">
            <Image
              src={Logo}
              alt="Doxi Club"
              className="sidebar-logo-image"
              priority
            />
            {!collapsed && (
              <span className="sidebar-logo-badge">Partner & <br />Creator <br />Platform</span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="sidebar-toggle"
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <FontAwesomeIcon icon={collapsed ? faAnglesRight : faAnglesLeft} />
          </button>
        </div>

        {/* Top navigation items */}
        <nav className="sidebar-nav">
          <div ref={topListRef} className="sidebar-list">
            {isLoading
              ? // Skeleton placeholders while items load
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton
                  key={i}
                  height="44px"
                  borderRadius="10px"
                  className="mb-1"
                />
              ))
              : renderGroupedItems(topItems)}
          </div>
        </nav>

        {/* Bottom navigation items */}
        <nav className="sidebar-bottom">
          <div ref={bottomListRef} className="sidebar-list">
            {!isLoading && renderGroupedItems(bottomItems)}
          </div>
          <ThemeToggle collapsed={collapsed} />
        </nav>
      </aside>
    </>
  );
}
