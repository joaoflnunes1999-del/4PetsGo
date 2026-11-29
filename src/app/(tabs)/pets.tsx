import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import { AddPetTile, PetTile } from "@/components/pets/PetTile";
import { Rating } from "@/components/sitters/Rating";
import { SitterAvatar } from "@/components/sitters/SitterAvatar";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  type IconName,
  Screen,
  SearchField,
  Sheet,
  Tappable,
  Text,
} from "@/components/ui";
import type { ServiceType } from "@/domain/types";
import { turnOf } from "@/features/booking/negotiation";
import { getCity } from "@/features/sitters/cities";
import { distanceKm, formatDistance } from "@/features/sitters/geo";
import { searchSittersByHandle } from "@/features/sitters/handleSearch";
import { allSitters, findSitter, useAppStore } from "@/store/useAppStore";
import { useSearchStore } from "@/store/useSearchStore";
import { colors, layout, motion, radius, shadow, spacing } from "@/theme";

/** Shortcuts to the three services (founder's mock-up of 30/11/2026). */
const SERVICES: { type: ServiceType; label: string; icon: IconName }[] = [
  { type: "boarding", label: "Garde\nà domicile", icon: "home" },
  { type: "homeVisits", label: "Visite\nà domicile", icon: "mci:paw-outline" },
  { type: "dogWalking", label: "Promenade", icon: "calendar" },
];

const NEARBY_COUNT = 3;

/** Home tab ("Accueil"), reproduced from the founder's mock-up of 30/11/2026. */
export default function HomeTab() {
  const pets = useAppStore((s) => s.pets);
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const requests = useAppStore((s) => s.requests);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const { width } = useWindowDimensions();
  const content =
    Math.min(width, layout.maxContentWidth) - layout.screenPadding * 2;
  const tile = (content - layout.gridGap) / 2;

  const sitters = useMemo(() => allSitters(mySitter), [mySitter]);
  const results = useMemo(
    () => searchSittersByHandle(sitters, query),
    [sitters, query],
  );
  const city = owner ? getCity(owner.cityId) : undefined;
  const nearby = useMemo(() => {
    if (!city) return [];
    return sitters
      .filter(
        (s) =>
          getCity(s.cityId).country === city.country && s.id !== mySitter?.id,
      )
      .map((s) => ({
        sitter: s,
        km: distanceKm({ lat: city.lat, lng: city.lng }, s.location),
      }))
      .sort((a, b) => a.km - b.km)
      .slice(0, NEARBY_COUNT);
  }, [sitters, city, mySitter]);

  // Notifications: offers waiting for the owner's answer.
  const notifications = requests.flatMap((r) =>
    r.status === "open"
      ? r.threads
          .filter((t) => turnOf(t) === "owner")
          .map((t) => ({
            id: `${r.id}-${t.sitterId}`,
            requestId: r.id,
            name:
              findSitter(t.sitterId, mySitter)?.firstName ?? "Un Pet Sitter",
          }))
      : [],
  );

  const openService = (service: ServiceType) => {
    useSearchStore.getState().set({ service });
    router.push("/search");
  };

  return (
    <Screen background={colors.homeBackground}>
      <View style={styles.topRow}>
        {/* Founder's wording, including the waving hand: the one emoji allowed in the interface. */}
        <Text variant="body" style={styles.flex}>
          Bonjour {owner?.firstName ?? ""} 👋
        </Text>
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={
            notifications.length
              ? `Notifications, ${notifications.length} à traiter`
              : "Notifications"
          }
          onPress={() => setNotifOpen(true)}
          style={styles.bell}
          testID="home-notifications"
        >
          <Icon name="bell" size={20} />
          {notifications.length ? <View style={styles.bellDot} /> : null}
        </Tappable>
      </View>

      <View style={styles.titleRow}>
        <Text
          variant="displayL"
          style={styles.title}
          accessibilityRole="header"
        >
          Prêt pour une nouvelle aventure{" "}?
        </Text>
        <Icon name="mci:paw" size={56} color={colors.homeBannerAccent} />
      </View>

      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher un pet sitter…"
          accessibilityLabel="Rechercher un Pet Sitter par nom d’utilisateur"
          testID="home-search"
          variant="card"
        />
        {query.trim() ? (
          <Card
            padded={false}
            style={styles.results}
            testID="home-search-results"
          >
            {results.length === 0 ? (
              <Text variant="callout" color="textMuted" style={styles.noResult}>
                Aucun Pet Sitter avec ce nom d’utilisateur.
              </Text>
            ) : (
              results.map((s, i) => (
                <Tappable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.firstName}, @${s.handle}`}
                  onPress={() =>
                    router.push({
                      pathname: "/sitter/[id]",
                      params: { id: s.id },
                    })
                  }
                  style={[styles.result, i > 0 ? styles.resultDivider : null]}
                  testID={`home-result-${s.id}`}
                >
                  <SitterAvatar sitter={s} size={40} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">@{s.handle}</Text>
                    <Text variant="caption" color="textMuted">
                      {s.firstName} · {getCity(s.cityId).name}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={18} color="textSubtle" />
                </Tappable>
              ))
            )}
          </Card>
        ) : null}
      </View>

      <View style={styles.services}>
        {SERVICES.map((s) => (
          <Tappable
            key={s.type}
            accessibilityRole="button"
            accessibilityLabel={s.label.replace("\n", " ")}
            onPress={() => openService(s.type)}
            style={styles.serviceTile}
            testID={`home-service-${s.type}`}
          >
            <Icon name={s.icon} size={28} />
            <Text variant="label" align="center">
              {s.label}
            </Text>
          </Tappable>
        ))}
      </View>

      <View style={styles.banner}>
        <View style={styles.bannerText}>
          <Text
            variant="displayS"
            color="textInverse"
            style={styles.bannerTitle}
          >
            Votre animal entre de bonnes pattes{" "}!
          </Text>
        </View>
        <Image
          source={require("@/assets/images/home-golden.png")}
          style={styles.bannerImage}
          contentFit="cover"
          contentPosition="right"
          transition={motion.imageFade}
          accessibilityLabel="Un golden retriever souriant"
        />
        <View style={styles.bannerHeart}>
          <Icon name="heart" size={22} color={colors.textInverse} />
        </View>
      </View>

      <View style={styles.sectionRow}>
        <Text variant="title" style={styles.flex}>
          Nos pet sitters près de chez vous
        </Text>
        <Tappable
          accessibilityRole="link"
          onPress={() => router.push("/search")}
          style={styles.seeAll}
          testID="home-see-all"
        >
          <Text variant="callout" color="textMuted">
            Voir tout
          </Text>
          <Icon name="chevron-right" size={16} color="textMuted" />
        </Tappable>
      </View>
      <View style={styles.nearby}>
        {nearby.map(({ sitter, km }) => {
          const fav = favorites.includes(sitter.id);
          return (
            <Card
              key={sitter.id}
              style={styles.sitterCard}
              testID={`home-sitter-${sitter.id}`}
            >
              {/* Two separate touch areas (no button inside a button): the profile, and the favourite heart. */}
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Profil de ${sitter.firstName}`}
                onPress={() =>
                  router.push({
                    pathname: "/sitter/[id]",
                    params: { id: sitter.id },
                  })
                }
                style={styles.sitterMain}
              >
                <SitterAvatar sitter={sitter} size={72} />
                <View style={styles.flex}>
                  <Text variant="displayS">{sitter.firstName}</Text>
                  <Rating sitter={sitter} />
                  <View style={styles.place}>
                    <Icon name="map-pin" size={14} color="textMuted" />
                    <Text variant="caption" color="textMuted">
                      {getCity(sitter.cityId).name} · {formatDistance(km)}
                    </Text>
                  </View>
                </View>
              </Tappable>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={
                  fav
                    ? `Retirer ${sitter.firstName} des favoris`
                    : `Ajouter ${sitter.firstName} aux favoris`
                }
                accessibilityState={{ selected: fav }}
                onPress={() =>
                  useAppStore.getState().toggleFavoriteSitter(sitter.id)
                }
                style={styles.heart}
                testID={`favorite-${sitter.id}`}
              >
                <Icon
                  name={fav ? "mci:heart" : "mci:heart-outline"}
                  size={24}
                  color={colors.favorite}
                />
              </Tappable>
            </Card>
          );
        })}
      </View>

      <Text variant="title">Mes animaux</Text>
      {pets.length === 0 ? (
        <EmptyState
          icon="mci:paw"
          title="Aucun animal pour l’instant"
          body="Créez le profil de votre compagnon : photo, personnalité, routine et soins."
        >
          <Button
            label="Ajouter un animal"
            icon="plus"
            onPress={() => router.push("/pet/new")}
            testID="add-pet-empty"
          />
        </EmptyState>
      ) : (
        <View style={[styles.grid, { gap: layout.gridGap }]}>
          {pets.map((p) => (
            <PetTile
              key={p.id}
              pet={p}
              size={tile}
              onPress={() =>
                router.push({ pathname: "/pet/[id]", params: { id: p.id } })
              }
            />
          ))}
          <AddPetTile size={tile} onPress={() => router.push("/pet/new")} />
        </View>
      )}

      <Sheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
      >
        {notifications.length === 0 ? (
          <Text variant="callout" color="textMuted" align="center">
            Rien de nouveau pour le moment.
          </Text>
        ) : (
          notifications.map((n) => (
            <Tappable
              key={n.id}
              accessibilityRole="button"
              onPress={() => {
                setNotifOpen(false);
                router.push({
                  pathname: "/request/[id]",
                  params: { id: n.requestId },
                });
              }}
              style={styles.notif}
            >
              <Icon name="message-circle" size={20} color="primary" />
              <Text variant="callout" style={styles.flex}>
                {n.name} attend votre réponse sur votre demande.
              </Text>
              <Icon name="chevron-right" size={18} color="textSubtle" />
            </Tappable>
          ))
        )}
        <Button
          label="Fermer"
          variant="ghost"
          onPress={() => setNotifOpen(false)}
          testID="notifications-close"
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: spacing.sm,
  },
  bell: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.floating,
    shadowOpacity: 0.06,
  },
  bellDot: {
    position: "absolute",
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.favorite,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: -spacing.sm,
  },
  title: { flex: 1 },
  search: { gap: spacing.sm },
  results: { overflow: "hidden" },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  resultDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  noResult: { padding: spacing.lg },
  services: { flexDirection: "row", gap: spacing.md },
  serviceTile: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 104,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  banner: {
    flexDirection: "row",
    minHeight: 148,
    borderRadius: radius.lg,
    backgroundColor: colors.homeBanner,
    overflow: "hidden",
  },
  bannerText: {
    flex: 1,
    justifyContent: "center",
    paddingLeft: spacing.lg,
    paddingVertical: spacing.lg,
    zIndex: 1,
  },
  bannerTitle: { maxWidth: 180 },
  bannerImage: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "62%",
  },
  bannerHeart: {
    position: "absolute",
    left: "48%",
    bottom: spacing.md,
    opacity: 0.85,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: -spacing.sm,
  },
  seeAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  nearby: { gap: spacing.md },
  sitterCard: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sitterMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  place: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  heart: { padding: spacing.xs, alignSelf: "flex-start" },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.xl },
  notif: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
});
