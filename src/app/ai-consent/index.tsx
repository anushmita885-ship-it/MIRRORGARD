import { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, CircleAlert, History, Link2, Lock, RotateCcw, ShieldCheck, ShieldHalf, ShieldX, Unlink } from "lucide-react-native";
import { ConsentServerNotice, PhotoConsentPill } from "@/components/domain/ai-consent";
import { CopyValue } from "@/components/domain/fingerprint";
import { PageIntro, StackScreen } from "@/components/layout/screen";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { Callout, Card, EmptyState, IconTile, Pill, SectionHeader, Skeleton } from "@/components/ui/surface";
import { Text } from "@/components/ui/text";
import { backend, isLive, serverTime } from "@/lib/api/backend";
import type { ConsentCategoryDto, ConsentPhotoDto, ConsentRuleDecision } from "@/lib/api/backend";
import { formatRelative } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import {
  CONSENT_KEY,
  DECISION,
  PHOTO_CONSENT,
  POLICY_CHANGE,
  completeRules,
  sameRules,
  shortReference,
  useConsentActivity,
  useConsentAvailability,
  useConsentCategories,
  useConsentPhotos,
  useConsentPolicy,
  useConsentVersions,
} from "@/lib/identity-consent";
import { strengthLabel, useShieldJobs } from "@/lib/shield";
import { toast } from "@/lib/toast";

const LEVEL_LABEL = { strong: "Strong", partial: "Partial", weak: "Weak" } as const;

function CategoryRow({
  cat,
  value,
  onChange,
  disabled,
}: {
  cat: ConsentCategoryDto;
  value: ConsentRuleDecision;
  onChange: (key: string, allowed: boolean) => void;
  disabled: boolean;
}) {
  if (!cat.can_allow) {
    return (
      <ListRow
        icon={Lock}
        iconTone="danger"
        title={cat.label}
        subtitle={cat.description}
        value={
          <Pill tone="danger" size="sm">
            Always refused
          </Pill>
        }
      />
    );
  }
  return (
    <ListRow
      title={cat.label}
      subtitle={`${cat.description} ${value === "allowed" ? "Allowed." : "Refused."}`}
      toggle={{ value: value === "allowed", onChange: (v) => onChange(cat.key, v), disabled }}
      accessibilityHint={value === "allowed" ? "Allowed. Turn off to refuse." : "Refused. Turn on to allow."}
    />
  );
}

export default function AiConsent() {
  const qc = useQueryClient();
  const availability = useConsentAvailability();
  const ready = availability === "ready";

  const { data: categories, isLoading: categoriesLoading, error: categoriesError, refetch: refetchCategories } = useConsentCategories(ready);
  const { data: policy, isLoading: policyLoading, error: policyError, refetch: refetchPolicy } = useConsentPolicy(ready);
  const { data: photos } = useConsentPhotos(ready);
  const { data: activity } = useConsentActivity(ready);
  const { data: versions } = useConsentVersions(ready && !!policy);
  const { data: shieldJobs } = useShieldJobs(ready && isLive("GET", "/shield"));

  const [draft, setDraft] = useState<Record<string, ConsentRuleDecision> | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [linking, setLinking] = useState<string | null>(null);
  const [selected, setSelected] = useState<ConsentPhotoDto | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const afterSheet = useRef<(() => void) | null>(null);

  const items = categories?.items ?? [];
  const saved = completeRules(items, policy?.rules);
  const rules = draft ?? saved;
  const dirty = !!draft && !sameRules(draft, saved);
  const hasPolicy = !!policy;
  const revoked = policy?.status === "revoked";
  const allowable = items.filter((cat) => cat.can_allow).length;
  const allowedCount = items.filter((cat) => rules[cat.key] === "allowed").length;

  const linked = photos?.items ?? [];
  const linkedShieldIds = new Set(linked.map((p) => p.shield_id));
  const unlinked = (shieldJobs?.items ?? []).filter((j) => j.status === "completed" && !linkedShieldIds.has(j.shield_id));

  const loading = ready && (categoriesLoading || policyLoading);
  const loadError = (categoriesError ?? policyError) as Error | null;

  const toggle = (key: string, allowed: boolean) => setDraft({ ...rules, [key]: allowed ? "allowed" : "denied" });

  const refresh = () => qc.invalidateQueries({ queryKey: CONSENT_KEY });

  const save = async (next: Record<string, ConsentRuleDecision>, wasSetUp: boolean) => {
    setSaving(true);
    try {
      const result = await backend.identityConsent.savePolicy({ rules: completeRules(items, next) });
      setDraft(null);
      await refresh();
      haptic.success();
      toast.success(wasSetUp ? `Saved as version ${result.version}` : "Your AI consent is set", {
        description: `${result.allowed_categories.length} of ${allowable} uses allowed.`,
      });
    } catch (e) {
      toast.error("Couldn't save your consent", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async () => {
    setRevoking(true);
    try {
      await backend.identityConsent.revoke();
      setDraft(null);
      await refresh();
      haptic.warning();
      toast.success("Consent revoked", { description: "Platforms that check are now told no for every use." });
    } catch (e) {
      toast.error("Couldn't revoke", { description: (e as Error).message });
    } finally {
      setRevoking(false);
      setConfirmRevoke(false);
    }
  };

  const link = async (shieldId: string) => {
    setLinking(shieldId);
    try {
      await backend.identityConsent.link({ shield_id: shieldId });
      await refresh();
      haptic.success();
      toast.success("Photo linked");
    } catch (e) {
      toast.error("Couldn't link this photo", { description: (e as Error).message });
    } finally {
      setLinking(null);
    }
  };

  const unlink = async (photo: ConsentPhotoDto) => {
    setUnlinking(true);
    try {
      await backend.identityConsent.unlink(photo.link_id);
      await refresh();
      toast.success("Photo unlinked", { description: "Its consent reference no longer works." });
      setSelected(null);
    } catch (e) {
      toast.error("Couldn't unlink", { description: (e as Error).message });
    } finally {
      setUnlinking(false);
    }
  };

  /* Navigate only once the sheet's modal has gone (see Sheet's onClosed). */
  const openReport = (photo: ConsentPhotoDto | null) => {
    if (!photo) return;
    const id = photo.shield_id;
    afterSheet.current = () => router.push({ pathname: "/shield/[id]", params: { id } });
    setSelected(null);
  };

  const showFooter = ready && !loading && !loadError && items.length > 0 && (dirty || !hasPolicy);

  return (
    <StackScreen
      title="My AI consent"
      refreshable
      footer={
        showFooter ? (
          <>
            {dirty && (
              <Button variant="outline" size="lg" icon={RotateCcw} onPress={() => setDraft(null)} accessibilityLabel="Discard changes" />
            )}
            <Button size="lg" block style={{ flex: 1 }} icon={ShieldCheck} loading={saving} onPress={() => save(rules, hasPolicy)}>
              {hasPolicy ? "Save changes" : "Save my policy"}
            </Button>
          </>
        ) : undefined
      }
    >
      <PageIntro
        eyebrow="Identity lock"
        title="Decide how AI may use your face"
        body="Choose what AI platforms that integrate with MIRRORGARD may do with your shielded photos. Anything you don't allow is refused."
      />

      <ConsentServerNotice availability={availability} />

      {loading ? (
        <>
          <Skeleton height={120} rounded={24} />
          <Skeleton height={320} rounded={24} />
        </>
      ) : loadError ? (
        <Callout tone="danger" icon={CircleAlert} title="Couldn't load your AI consent">
          <Text variant="callout" tone="muted">
            {loadError.message}
          </Text>
          <Button
            size="sm"
            variant="secondary"
            style={{ marginTop: 10, alignSelf: "flex-start" }}
            onPress={() => {
              void refetchCategories();
              void refetchPolicy();
            }}
          >
            Try again
          </Button>
        </Callout>
      ) : ready && items.length > 0 ? (
        <>
          <Card padding={20}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <IconTile icon={revoked ? ShieldX : hasPolicy ? ShieldCheck : ShieldHalf} tone={revoked ? "danger" : hasPolicy ? "success" : "warning"} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="heading">{revoked ? "Consent revoked" : hasPolicy ? "Consent policy active" : "Not set up yet"}</Text>
                <Text variant="callout" tone="muted">
                  {policy
                    ? `Version ${policy.version} · updated ${formatRelative(serverTime(policy.updated_at))}`
                    : "Until you save it, platforms are told your consent is unavailable."}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              <Pill tone={allowedCount ? "accent" : "neutral"} size="sm">{`${allowedCount} of ${allowable} uses allowed`}</Pill>
              <Pill tone="neutral" size="sm">{`${linked.length} photo${linked.length === 1 ? "" : "s"} linked`}</Pill>
              {dirty && (
                <Pill tone="warning" size="sm">
                  Unsaved changes
                </Pill>
              )}
            </View>
          </Card>

          {revoked && !dirty && (
            <Callout tone="danger" icon={ShieldX} title="Every permission is withdrawn">
              Platforms that check your photos are told no for every use. Turn on what you want to allow and save to restore your policy.
            </Callout>
          )}

          <ListGroup title="Sensitive uses">
            {items
              .filter((cat) => cat.sensitive)
              .map((cat) => (
                <CategoryRow key={cat.key} cat={cat} value={rules[cat.key] ?? "denied"} onChange={toggle} disabled={saving} />
              ))}
          </ListGroup>
          <ListGroup title="Everyday edits" footer="Allowing one use never allows another. Each one is checked on its own, on every request.">
            {items
              .filter((cat) => !cat.sensitive)
              .map((cat) => (
                <CategoryRow key={cat.key} cat={cat} value={rules[cat.key] ?? "denied"} onChange={toggle} disabled={saving} />
              ))}
          </ListGroup>

          <Callout tone="neutral" icon={CircleAlert} title="What this can and can't do">
            {categories?.notice ??
              "Platforms that integrate with MIRRORGARD ask before using your linked photos. It can't stop tools that don't ask, and it isn't a legal consent record."}
          </Callout>

          {hasPolicy && !revoked && (
            <Button variant="danger" icon={ShieldX} onPress={() => setConfirmRevoke(true)}>
              Revoke all permissions
            </Button>
          )}

          <SectionHeader title="Linked photos" />
          {linked.length === 0 && unlinked.length === 0 ? (
            <Card tone="muted">
              <EmptyState
                icon={ShieldHalf}
                title="No shielded photos yet"
                body="Shield a photo first. Then link it here so AI platforms can check your consent before using it."
                action={
                  <Button size="sm" icon={ShieldHalf} onPress={() => router.push("/shield")}>
                    Shield a photo
                  </Button>
                }
                style={{ paddingVertical: 12 }}
              />
            </Card>
          ) : (
            <>
              {linked.length > 0 && (
                <ListGroup>
                  {linked.map((p) => (
                    <ListRow
                      key={p.link_id}
                      icon={ShieldCheck}
                      iconTone={PHOTO_CONSENT[p.consent_status].tone}
                      title={`${strengthLabel(p.strength)} shield${p.protection_level ? ` · ${LEVEL_LABEL[p.protection_level]}` : ""}`}
                      subtitle={`${PHOTO_CONSENT[p.consent_status].label} · linked ${formatRelative(serverTime(p.linked_at))}`}
                      onPress={() => setSelected(p)}
                    />
                  ))}
                </ListGroup>
              )}
              {unlinked.length > 0 && (
                <ListGroup title="Not linked yet" footer="Platforms can't check consent for these until you link them. Linking doesn't re-run the shield.">
                  {unlinked.map((j) => (
                    <ListRow
                      key={j.shield_id}
                      icon={ShieldHalf}
                      iconTone="neutral"
                      title={`${strengthLabel(j.strength)} shield`}
                      subtitle={`Shielded ${formatRelative(serverTime(j.completed_at ?? j.created_at))}`}
                      value={
                        <Button size="sm" variant="secondary" icon={Link2} loading={linking === j.shield_id} disabled={!!linking} onPress={() => link(j.shield_id)}>
                          Link
                        </Button>
                      }
                    />
                  ))}
                </ListGroup>
              )}
            </>
          )}

          {isLive("POST", "/demo-gateway/requests") && (
            <Card onPress={() => router.push("/ai-consent/gateway")} accessibilityLabel="Try the demo AI platform">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <IconTile icon={Bot} tone="info" size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">Try the demo AI platform</Text>
                  <Text variant="caption" tone="muted">
                    A MIRRORGARD-integrated demonstration: see what a platform is told when it asks to use your photo.
                  </Text>
                </View>
              </View>
            </Card>
          )}

          <ListGroup title="Recent checks" footer="Only checks on your linked photos are shown, with no details about the platform's users. Kept for 90 days.">
            {activity?.items.length ? (
              activity.items.map((a) => (
                <ListRow
                  key={a.verification_id}
                  icon={Bot}
                  iconTone={DECISION[a.decision].tone}
                  title={a.platform_name}
                  subtitle={`${a.category_label} · ${formatRelative(serverTime(a.created_at))}${a.policy_version ? ` · v${a.policy_version}` : ""}`}
                  value={
                    <Pill tone={DECISION[a.decision].tone} size="sm">
                      {DECISION[a.decision].label}
                    </Pill>
                  }
                />
              ))
            ) : (
              <ListRow icon={Bot} iconTone="neutral" title="No checks yet" subtitle="When a platform asks about one of your linked photos, it shows up here." />
            )}
          </ListGroup>

          {!!versions?.items.length && (
            <ListGroup title="Policy history">
              {versions.items.slice(0, 5).map((v) => {
                const allowed = items.filter((cat) => v.rules[cat.key] === "allowed").map((cat) => cat.label);
                return (
                  <ListRow
                    key={v.version}
                    icon={History}
                    iconTone={v.change === "revoked" ? "danger" : "neutral"}
                    title={`Version ${v.version} · ${POLICY_CHANGE[v.change] ?? v.change}`}
                    subtitle={allowed.length ? `Allowed: ${allowed.join(", ")}` : "Nothing allowed"}
                    value={formatRelative(serverTime(v.created_at))}
                  />
                );
              })}
            </ListGroup>
          )}
        </>
      ) : null}

      <Sheet
        open={confirmRevoke}
        onClose={() => setConfirmRevoke(false)}
        title="Revoke all permissions?"
        footer={
          <>
            <Button block size="lg" variant="danger" icon={ShieldX} loading={revoking} onPress={revoke}>
              Revoke everything
            </Button>
            <Button block variant="ghost" onPress={() => setConfirmRevoke(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <Text variant="callout" tone="muted">
          From the next request, platforms that check your linked photos are told no for every use. Your photos stay linked, and you can allow uses
          again later. It can&apos;t undo anything a platform already did.
        </Text>
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        onClosed={() => {
          const action = afterSheet.current;
          afterSheet.current = null;
          action?.();
        }}
        title={selected ? `${strengthLabel(selected.strength)} shield` : undefined}
        footer={
          selected ? (
            <>
              <Button
                block
                size="lg"
                variant="secondary"
                icon={ShieldHalf}
                onPress={() => openReport(selected)}
              >
                Open shield report
              </Button>
              <Button block variant="danger" icon={Unlink} loading={unlinking} onPress={() => unlink(selected)}>
                Unlink this photo
              </Button>
            </>
          ) : undefined
        }
      >
        {!!selected && (
          <View style={{ gap: 12 }}>
            <PhotoConsentPill view={selected.consent_status} />
            <Text variant="callout" tone="muted">
              {PHOTO_CONSENT[selected.consent_status].hint}
            </Text>
            <CopyValue label="Consent reference" value={selected.consent_reference} display={shortReference(selected.consent_reference)} />
            <CopyValue label="Photo fingerprint (SHA-256)" value={selected.image_sha256} />
            <Text variant="caption" tone="subtle">
              Platforms find this photo&apos;s consent with the reference, or with the fingerprint of the exact shielded file. The reference says nothing
              about you. If the photo is re-saved or edited, its fingerprint changes and only the reference still works.
            </Text>
          </View>
        )}
      </Sheet>
    </StackScreen>
  );
}
