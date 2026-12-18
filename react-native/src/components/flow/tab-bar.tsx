import { router, usePathname } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScopedTheme } from 'uniwind';

import { ChatIcon, ExploreIcon, HomeIcon, LockIcon, PlusIcon, UserIcon, type IconComponent } from './icons';
import { useColors } from './tokens';

import { api } from '@/lib/api';
import { useNotificationPolling, useUnreadNotifications } from '@/lib/notifications';
import { useSession } from '@/lib/session';

type TabName = 'flux' | 'catalogue' | 'creer' | 'messages' | 'profil';
type Tab = { name: TabName; label: string; icon: IconComponent; href: string };

const ACCOUNT_TABS: Tab[] = [
  { name: 'flux', label: 'Flux', icon: HomeIcon, href: '/flux' },
  { name: 'catalogue', label: 'Explorer', icon: ExploreIcon, href: '/catalogue' },
  { name: 'creer', label: 'Créer', icon: PlusIcon, href: '/creer' },
  { name: 'messages', label: 'Messages', icon: ChatIcon, href: '/messages' },
  { name: 'profil', label: 'Profil', icon: UserIcon, href: '/profil' },
];

/**
 * Profil enfant : pas de bouton « Créer » (ni de messagerie, refusée par le serveur) ;
 * l'onglet Profil devient la sortie protégée par le code du parent.
 */
const CHILD_TABS: Tab[] = [
  { name: 'flux', label: 'Flux', icon: HomeIcon, href: '/flux/enfant' },
  { name: 'catalogue', label: 'Explorer', icon: ExploreIcon, href: '/catalogue' },
  { name: 'profil', label: 'Sortir', icon: LockIcon, href: '/profil/sortie-code' },
];

/** Hauteur de la barre hors zone de sécurité. */
const BAR_HEIGHT = 60;

/**
 * Contour de focus (clavier, navigateur) dessiné à l'intérieur du bouton, aux coins arrondis :
 * le cadre noir par défaut débordait de la barre d'onglets. Il reste visible pour l'accessibilité.
 */
const FOCUS_INSIDE: ViewStyle = Platform.OS === 'web' ? { borderRadius: 14, outlineOffset: -4, outlineWidth: 2 } : {};

/** Hauteur réelle de la barre (zone de sécurité comprise), pour les écrans plein cadre. */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  return BAR_HEIGHT + Math.max(insets.bottom, 8);
}

/** Pastille rouge de notifications (messages non lus). */
function Badge({ count }: { count: number }) {
  return (
    <View className="absolute -right-2.5 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-danger px-1">
      <Typography className="font-bold text-[9px] leading-[11px] text-white">{count > 9 ? '9+' : String(count)}</Typography>
    </View>
  );
}

/** Nombre de messages non lus (compte uniquement), rafraîchi à chaque changement d'écran. */
function useUnread(enabled: boolean, pathname: string) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api<{ meta: { unread_total: number } }>('/conversations')
      .then((r) => !cancelled && setUnread(r.meta.unread_total))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled, pathname]);
  return enabled ? unread : 0;
}

function Bar({
  tabs,
  active,
  disabled,
  onMedia,
  unread,
  notifications,
}: {
  tabs: Tab[];
  active: TabName | null;
  disabled?: boolean;
  onMedia?: boolean;
  unread: number;
  notifications: number;
}) {
  const insets = useSafeAreaInsets();
  const c = useColors();

  return (
    <View
      className={`absolute inset-x-0 bottom-0 flex-row bg-background px-2 ${onMedia ? '' : 'rounded-t-[22px] shadow-lg'} ${disabled ? 'opacity-40' : ''}`}
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
      {tabs.map((tab) => {
        const isActive = tab.name === active;
        const Icon = tab.icon;
        const go = () => router.navigate(tab.href as never);

        // Bouton central « Créer » : carré arrondi plein, sans libellé.
        if (tab.name === 'creer') {
          return (
            <PressableFeedback
              key={tab.name}
              onPress={go}
              isDisabled={disabled}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive, disabled }}
              className="flex-1 items-center justify-center"
              style={[{ height: BAR_HEIGHT }, FOCUS_INSIDE]}>
              {/* Couleurs via la palette JS : elles suivent aussi le thème local du Flux. */}
              <View className="items-center justify-center" style={{ width: 46, height: 38, borderRadius: 13, backgroundColor: c.ink }}>
                <PlusIcon size={18} color={c.inkForeground} />
              </View>
            </PressableFeedback>
          );
        }

        return (
          <PressableFeedback
            key={tab.name}
            onPress={go}
            isDisabled={disabled}
            accessibilityRole="tab"
            accessibilityLabel={
              tab.name === 'messages' && unread
                ? `${tab.label}, ${unread} non lus`
                : tab.name === 'profil' && notifications
                  ? `${tab.label}, ${notifications} notification${notifications > 1 ? 's' : ''} non lue${notifications > 1 ? 's' : ''}`
                  : tab.label
            }
            accessibilityState={{ selected: isActive, disabled }}
            className="flex-1 items-center justify-center gap-1"
            style={[{ height: BAR_HEIGHT }, FOCUS_INSIDE]}>
            <View>
              <Icon size={22} solid={isActive} color={isActive ? 'foreground' : 'muted'} />
              {tab.name === 'messages' && unread > 0 ? <Badge count={unread} /> : null}
              {tab.name === 'profil' && tab.href === '/profil' && notifications > 0 ? <Badge count={notifications} /> : null}
            </View>
            <Typography className={`text-[10px] ${isActive ? 'font-semibold text-foreground' : 'font-medium text-muted'}`}>{tab.label}</Typography>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

type TabBarProps = {
  /** Écrans d'authentification et de pause : barre visible mais inactive. */
  disabled?: boolean;
};

/**
 * Barre d'onglets : coins supérieurs arrondis, icône + libellé (actif en encre, icône pleine),
 * bouton « Créer » central (majeurs et mineurs uniquement), pastille de messages non lus. Sombre sur le Flux.
 */
export function TabBar({ disabled }: TabBarProps) {
  const pathname = usePathname();
  const { status, canCreate } = useSession();
  const isChild = status === 'child';
  const tabs = isChild ? CHILD_TABS : canCreate || disabled ? ACCOUNT_TABS : ACCOUNT_TABS.filter((t) => t.name !== 'creer');
  const unread = useUnread(status === 'account' && !disabled, pathname);
  // Notifications : relevé automatique (toutes les 20 s et à chaque changement d'écran).
  useNotificationPolling(status === 'account' && !disabled, pathname);
  const notifications = useUnreadNotifications();

  const active = disabled
    ? null
    : isChild
      ? (CHILD_TABS.find((t) => pathname.startsWith(t.href))?.name ?? (pathname.startsWith('/flux') ? 'flux' : null))
      : (ACCOUNT_TABS.find((t) => pathname.startsWith(`/${t.name}`))?.name ?? null);

  // Le Flux est une vidéo plein écran : sa barre reste sombre quel que soit le thème.
  if (pathname === '/flux' || pathname === '/flux/enfant') {
    return (
      <ScopedTheme theme="dark">
        <Bar tabs={tabs} active={active} onMedia unread={unread} notifications={notifications} />
      </ScopedTheme>
    );
  }
  return <Bar tabs={tabs} active={active} disabled={disabled} unread={unread} notifications={notifications} />;
}
