import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { businessUrl } from '@/config/links';
import { useColors } from '@/design/ThemeProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { BusinessLogo } from '@/ui/BusinessLogo';
import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import { mapsUrl, whatsappUrl } from './businessLinks';
import type { PublicBusiness } from './publicApi';
import { shareLink } from './shareLink';

type IconName = keyof typeof Ionicons.glyphMap;

type BusinessHeaderProps = {
  slug: string;
  business: PublicBusiness;
  /** The owner looking at their own page: adds "Editar comercio" to the menu. */
  preview: boolean;
};

function openUrl(url: string) {
  Linking.openURL(url).catch((error) => console.error('No se pudo abrir el link', error));
}

type MenuRowProps = { icon: IconName; label: string; onPress: () => void };

function MenuRow({ icon, label, onPress }: MenuRowProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-3 rounded-card px-2"
    >
      <Ionicons name={icon} size={22} color={colors.raspberry} accessible={false} />
      <Text className="shrink font-bodyBold text-body text-ink">{label}</Text>
    </Pressable>
  );
}

type DetailLineProps = { icon: IconName; text: string; url: string | null; label: string };

/** A small line with an icon; a link when there is somewhere to go, plain text otherwise. */
function DetailLine({ icon, text, url, label }: DetailLineProps) {
  const colors = useColors();
  const content = (
    <>
      <Ionicons name={icon} size={16} color={colors.inkSoft} accessible={false} />
      <Text
        selectable={url === null}
        className={`shrink font-body text-caption ${url ? 'text-raspberry underline' : 'text-inkSoft'}`}
      >
        {text}
      </Text>
    </>
  );
  if (!url) return <View className="flex-row items-center gap-2">{content}</View>;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => openUrl(url)}
      className="min-h-touch flex-row items-center gap-2 self-start"
    >
      {content}
    </Pressable>
  );
}

/** Logo next to the name with the "⋮" menu on the right, then address and phone as small lines. */
export function BusinessHeader({ slug, business, preview }: BusinessHeaderProps) {
  const router = useRouter();
  const showToast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const maps = mapsUrl(business.address);
  const whatsapp = whatsappUrl(business.contactPhone);

  async function share() {
    setMenuOpen(false);
    const outcome = await shareLink(businessUrl(slug), business.name);
    if (outcome === 'copied') showToast('Link copiado', 'success');
    if (outcome === 'failed') showToast('No pudimos compartir el link. Probá de nuevo.', 'error');
  }

  const choose = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-3">
        <BusinessLogo
          name={business.name}
          slug={slug}
          path={business.logoPath}
          size={56}
          enlargeable
        />
        <View className="min-w-0 flex-1 gap-1">
          <Text accessibilityRole="header" className="font-display text-title text-ink">
            {business.name}
          </Text>
          {business.description ? (
            <Text className="font-body text-caption text-inkSoft">{business.description}</Text>
          ) : null}
        </View>
        <IconButton
          icon="ellipsis-vertical"
          label="Más opciones"
          onPress={() => setMenuOpen(true)}
        />
      </View>
      {business.address ? (
        <DetailLine
          icon="location-outline"
          text={business.address}
          url={maps}
          label={`Cómo llegar a ${business.address}`}
        />
      ) : null}
      {business.contactPhone ? (
        <DetailLine
          icon="logo-whatsapp"
          text={business.contactPhone}
          url={whatsapp}
          label={`Escribir por WhatsApp al ${business.contactPhone}`}
        />
      ) : null}
      {menuOpen ? (
        <PanelModal onClose={() => setMenuOpen(false)}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Más opciones
          </Text>
          <MenuRow icon="share-social-outline" label="Compartir" onPress={() => void share()} />
          {maps ? (
            <MenuRow
              icon="navigate-outline"
              label="Cómo llegar"
              onPress={choose(() => openUrl(maps))}
            />
          ) : null}
          {whatsapp ? (
            <MenuRow
              icon="logo-whatsapp"
              label="WhatsApp"
              onPress={choose(() => openUrl(whatsapp))}
            />
          ) : null}
          {preview ? (
            <MenuRow
              icon="pencil-outline"
              label="Editar comercio"
              onPress={choose(() => router.push('/profe/comercio'))}
            />
          ) : null}
        </PanelModal>
      ) : null}
    </View>
  );
}
