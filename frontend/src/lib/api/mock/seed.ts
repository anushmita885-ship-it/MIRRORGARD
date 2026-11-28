/**
 * Sample workspace for demos. All people, handles and URLs are fictional
 * (".example" domains), and all images are neutral illustrations.
 */
import { sha256Hex } from "@/lib/imaging/hash";
import { GENESIS_HASH, hashEntry } from "../ledger";
import type {
  ConsentDeclaration,
  ConsentEntry,
  EvidenceItem,
  Fingerprint,
  IntegrityReport,
  ProtectedMedia,
  TakedownRequest,
} from "../types";
import { emptyState, type MockState, type StoredIncident } from "./store";

const DAY = 86_400_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString();

function flip(hex: string, positions: number[]) {
  const bits = hex.split("").flatMap((c) => {
    const n = parseInt(c, 16);
    return [n & 8, n & 4, n & 2, n & 1].map(Boolean);
  });
  positions.forEach((p) => (bits[p] = !bits[p]));
  let out = "";
  for (let i = 0; i < 64; i += 4) out += ((+bits[i] << 3) | (+bits[i + 1] << 2) | (+bits[i + 2] << 1) | +bits[i + 3]).toString(16);
  return out;
}

async function fp(key: string, p: string, d: string, w: number, h: number, extra: Partial<Fingerprint> = {}): Promise<Fingerprint> {
  return { sha256: await sha256Hex(`mirrorgard-seed:${key}`), pHash: p, dHash: d, width: w, height: h, ...extra };
}

export async function buildSeed(): Promise<MockState> {
  const s = emptyState();

  /* ── Fingerprints (tuned so lineage forms: original → edit → re-upload) ── */
  const O = { p: "e1c3b49a7d2f0856", d: "3c7e1f0b9a6d4c28" };
  const M = { p: flip(O.p, [1, 5, 9, 14, 19, 23, 28, 33, 40, 47, 52, 60]), d: flip(O.d, [2, 7, 11, 17, 26, 31, 38, 44, 53, 58]) };
  const R = { p: flip(M.p, [3, 36]), d: flip(M.d, [12, 41, 62]) };
  const C = { p: flip(R.p, [20]), d: flip(R.d, [6, 50]) };
  const H = { p: "7b2d9e04c1a8f356", d: "a4c81e7f02b9d36c" };
  const P = {
    p: flip(H.p, [0, 4, 8, 12, 16, 20, 24, 29, 34, 38, 42, 46, 51, 55, 59, 63, 30, 10]),
    d: flip(H.d, [1, 6, 10, 15, 21, 25, 30, 35, 39, 45, 50, 54, 57, 61, 27, 3]),
  };

  const fpOriginal = await fp("portrait", O.p, O.d, 3024, 3780);
  const fpEdit = await fp("portrait-edit", M.p, M.d, 1024, 1280);
  const fpRepost = await fp("portrait-repost", R.p, R.d, 1080, 1350);
  const fpCheck = await fp("check-reupload", C.p, C.d, 720, 900);
  const fpHeadshot = await fp("headshot", H.p, H.d, 800, 1000);
  const fpProfile = await fp("profile", P.p, P.d, 1170, 1755);
  const fpWedding = await fp("wedding", "93b1c07ef24a5d68", "6e2a91f4b07c3d85", 4000, 3000);
  const fpVideo = await fp("video", "4f8a12c9e6b03d71", "d02b7e9a14f6c358", 1920, 1080, {
    keyframes: [
      { t: 1.2, pHash: "4f8a12c9e6b03d71", dHash: "d02b7e9a14f6c358" },
      { t: 3.6, pHash: "4f8a13c9e6b03571", dHash: "d02b7e9a14f6c35a" },
      { t: 6.0, pHash: "4e8a12c9e7b03d71", dHash: "d02a7e9a14f6c358" },
      { t: 8.4, pHash: "4f8a12c1e6b03d71", dHash: "d02b7e9b14f6c358" },
    ],
  });
  const fpChat = await fp("chat", "5a0f93c1e87b2d46", "9be04d17c3a25f81", 1080, 1800);
  const fpThreat = await fp("chat-threat", "a85f13e07c92d4b1", "17c9e2a04fb3d865", 1080, 1800);
  const fpThreat2 = await fp("chat-threat2", "a85f13e17c92d0b1", "17c9e2a04fb3d065", 1080, 1800);

  /* ── Protected media ── */
  const consentGrad: ConsentDeclaration = {
    sharedWhere: "Instagram — public profile",
    audience: "public",
    intendedContext: "Graduation-day post for friends and family.",
    permittedUse: "Viewing on my profile only. No downloading, editing or reposting.",
  };
  const consentWedding: ConsentDeclaration = {
    sharedWhere: "WhatsApp — family group",
    audience: "private",
    intendedContext: "Shared privately with family after my cousin's wedding.",
    permittedUse: "Family members in the group only. Not to be forwarded.",
  };
  const consentHeadshot: ConsentDeclaration = {
    sharedWhere: "LinkedIn profile",
    audience: "professional",
    intendedContext: "Professional profile picture.",
    permittedUse: "Professional networking only. Not for use on other profiles.",
  };
  const consentVideo: ConsentDeclaration = {
    sharedWhere: "Instagram — Close Friends story",
    audience: "friends",
    intendedContext: "Birthday celebration story, visible for 24 hours.",
    permittedUse: "Viewing during the story only. Not to be saved or reshared.",
  };

  const media: ProtectedMedia[] = [
    {
      id: "med_grad",
      title: "Graduation portrait",
      kind: "image",
      fileName: "graduation-portrait.jpg",
      mimeType: "image/jpeg",
      size: 2_481_331,
      addedAt: ago(120),
      fingerprint: fpOriginal,
      storedCopy: true,
      blobKey: "seed:portrait",
      consent: consentGrad,
      protection: { stopNcii: "submitted", caseRef: "Saved offline" },
      discovery: { lastScanAt: ago(2), openMatches: 2 },
    },
    {
      id: "med_wedding",
      title: "Family wedding photo",
      kind: "image",
      fileName: "IMG_20260412_wedding.jpg",
      mimeType: "image/jpeg",
      size: 3_902_114,
      addedAt: ago(96),
      fingerprint: fpWedding,
      storedCopy: false,
      consent: consentWedding,
      protection: { stopNcii: "not_started" },
      discovery: { openMatches: 0 },
    },
    {
      id: "med_headshot",
      title: "LinkedIn headshot",
      kind: "image",
      fileName: "headshot-2026.jpg",
      mimeType: "image/jpeg",
      size: 412_870,
      addedAt: ago(80),
      fingerprint: fpHeadshot,
      storedCopy: true,
      blobKey: "seed:headshot",
      consent: consentHeadshot,
      protection: { stopNcii: "not_started" },
      discovery: { lastScanAt: ago(2), openMatches: 0 },
    },
    {
      id: "med_bday",
      title: "Birthday video",
      kind: "video",
      fileName: "birthday-story.mp4",
      mimeType: "video/mp4",
      size: 14_220_551,
      addedAt: ago(60),
      fingerprint: fpVideo,
      storedCopy: true,
      blobKey: "seed:video",
      consent: consentVideo,
      protection: { stopNcii: "not_started" },
      discovery: { lastScanAt: ago(2), openMatches: 0 },
    },
  ];
  s.media = media;

  /* ── Incidents ── */
  const incidents: StoredIncident[] = [
    {
      id: "inc_grad",
      title: "Edited graduation photo shared on Telegram",
      abuseTypes: ["deepfake", "nonconsensual_sharing"],
      status: "open",
      createdAt: ago(9, 2),
      updatedAt: ago(2),
      discoveredAt: ago(9, 4),
      account:
        "A friend sent me a link to a Telegram channel where my graduation photo had been edited to look explicit. A few days later the same edited image was posted by an Instagram account using my name. I never shared, edited or agreed to any altered version of this photo.",
      platforms: ["Telegram", "Instagram", "Google Search"],
      linkedMediaIds: ["med_grad"],
      involvesMinor: "no",
    },
    {
      id: "inc_threat",
      title: "Messages threatening to share images unless I pay",
      abuseTypes: ["sextortion", "harassment"],
      status: "open",
      createdAt: ago(3, 1),
      updatedAt: ago(2, 5),
      discoveredAt: ago(3, 3),
      account:
        "An unknown Instagram account messaged me saying they have 'private photos' of me and will send them to my family unless I pay ₹20,000 by UPI. They attached a blurred picture they claim is me. I haven't paid and haven't replied since the first message.",
      platforms: ["Instagram"],
      linkedMediaIds: [],
      involvesMinor: "no",
    },
    {
      id: "inc_profile",
      title: "Fake profile using my LinkedIn headshot",
      abuseTypes: ["impersonation"],
      status: "resolved",
      createdAt: ago(40),
      updatedAt: ago(35),
      discoveredAt: ago(41),
      account:
        "Someone created an Instagram profile with my LinkedIn headshot under a different name and was messaging people I know.",
      platforms: ["Instagram"],
      linkedMediaIds: ["med_headshot"],
      involvesMinor: "no",
    },
  ];
  s.incidents = incidents;

  /* ── Evidence ── */
  const editReport: IntegrityReport = {
    analysedAt: ago(9, 1),
    fileName: "telegram_1482.jpg",
    metadata: [
      { label: "File type", value: "image/jpeg" },
      { label: "Dimensions", value: "1024 × 1280 px" },
      { label: "File size", value: "188.4 KB" },
      { label: "Camera", value: "Not recorded" },
      { label: "Software", value: "Not recorded" },
      { label: "Captured", value: "Not recorded" },
      { label: "Modified", value: "Not recorded" },
      { label: "Location data", value: "None" },
      { label: "Content Credentials", value: "Not found" },
    ],
    hasLocation: false,
    indicators: [
      {
        id: "seed_ind_1",
        source: "comparison",
        strength: "strong",
        title: "Derived from your original, with localised changes",
        detail:
          "Visual similarity 65%. About 14% of the frame differs, concentrated in one region — a pattern consistent with face or body replacement.",
      },
      {
        id: "seed_ind_2",
        source: "model",
        strength: "moderate",
        title: "Model signal: texture patterns typical of generated content",
        detail:
          "A pretrained detector flagged the changed region. Detectors make mistakes, especially on compressed images — treat this as one signal among several.",
      },
      {
        id: "seed_ind_3",
        source: "metadata",
        strength: "weak",
        title: "No camera information",
        detail:
          "There is no record of the device that took this image. This is normal for images downloaded from social media, and also typical of AI-generated images.",
      },
      {
        id: "seed_ind_4",
        source: "compression",
        strength: "info",
        title: "Heavily compressed",
        detail: "This looks like a re-shared copy. Compression hides fine detail, so analysis is less reliable.",
      },
    ],
    summary: { level: "several", headline: "Several indicators suggest this image may have been manipulated." },
    modelAnalysis: true,
  };

  const evidence: EvidenceItem[] = [
    {
      id: "ev_orig", incidentId: "inc_grad", kind: "original", label: "Original graduation portrait",
      fileName: "graduation-portrait.jpg", mimeType: "image/jpeg", size: 2_481_331,
      addedAt: ago(9, 2), capturedAt: ago(130), fingerprint: fpOriginal, blobKey: "seed:portrait",
      sensitive: false, mediaId: "med_grad", sourcePlatform: "Instagram",
    },
    {
      id: "ev_edit", incidentId: "inc_grad", kind: "suspected", label: "Edited image from Telegram channel",
      fileName: "telegram_1482.jpg", mimeType: "image/jpeg", size: 192_921,
      url: "https://tg.example/channel/1482", sourcePlatform: "Telegram",
      addedAt: ago(9, 2), capturedAt: ago(9, 5), fingerprint: fpEdit, blobKey: "seed:portrait-edit",
      sensitive: true, integrity: editReport,
      note: "Posted with my name in the caption. Channel has ~2,000 members.",
    },
    {
      id: "ev_repost", incidentId: "inc_grad", kind: "suspected", label: "Re-post by impersonating Instagram account",
      fileName: "instagram_repost.png", mimeType: "image/png", size: 1_204_773,
      url: "https://instagram.example/p/Cx81demo", sourcePlatform: "Instagram",
      addedAt: ago(8, 6), capturedAt: ago(8, 8), fingerprint: fpRepost, blobKey: "seed:portrait-repost",
      sensitive: true,
    },
    {
      id: "ev_chat", incidentId: "inc_grad", kind: "screenshot", label: "Friend's message with the Telegram link",
      fileName: "whatsapp_riya.png", mimeType: "image/png", size: 402_118, sourcePlatform: "WhatsApp",
      addedAt: ago(9, 2), capturedAt: ago(9, 4), fingerprint: fpChat, blobKey: "seed:chat", sensitive: false,
    },
    {
      id: "ev_search", incidentId: "inc_grad", kind: "url", label: "Image search result showing the edited image",
      url: "https://search.example/images?q=graduation+demo", sourcePlatform: "Google Search",
      addedAt: ago(2, 3), capturedAt: ago(2, 3), sensitive: false,
    },
    {
      id: "ev_threat1", incidentId: "inc_threat", kind: "screenshot", label: "First threatening message",
      fileName: "dm_threat_1.png", mimeType: "image/png", size: 356_002, sourcePlatform: "Instagram",
      addedAt: ago(3, 1), capturedAt: ago(3, 3), fingerprint: fpThreat, blobKey: "seed:chat-threat", sensitive: false,
    },
    {
      id: "ev_threat2", incidentId: "inc_threat", kind: "screenshot", label: "Payment demand with UPI ID",
      fileName: "dm_threat_2.png", mimeType: "image/png", size: 331_540, sourcePlatform: "Instagram",
      addedAt: ago(3, 1), capturedAt: ago(3, 2), fingerprint: fpThreat2, blobKey: "seed:chat-threat2", sensitive: false,
      note: "UPI ID visible at the bottom — do not pay.",
    },
    {
      id: "ev_sender", incidentId: "inc_threat", kind: "url", label: "Sender's profile",
      url: "https://instagram.example/unknown.sender.demo", sourcePlatform: "Instagram",
      addedAt: ago(3, 1), sensitive: false,
    },
    {
      id: "ev_headshot", incidentId: "inc_profile", kind: "original", label: "Original LinkedIn headshot",
      fileName: "headshot-2026.jpg", mimeType: "image/jpeg", size: 412_870,
      addedAt: ago(40), fingerprint: fpHeadshot, blobKey: "seed:headshot", sensitive: false, mediaId: "med_headshot",
    },
    {
      id: "ev_profile", incidentId: "inc_profile", kind: "screenshot", label: "Fake profile page",
      fileName: "fake_profile.png", mimeType: "image/png", size: 918_204, sourcePlatform: "Instagram",
      url: "https://instagram.example/fake.profile.demo",
      addedAt: ago(40), capturedAt: ago(41), fingerprint: fpProfile, blobKey: "seed:profile", sensitive: false,
    },
  ];
  s.evidence = evidence;

  for (const e of evidence) {
    s.audit.push({ id: `aud_up_${e.id}`, at: e.addedAt, action: "uploaded", evidenceId: e.id, incidentId: e.incidentId });
    if (e.fingerprint) {
      s.audit.push({ id: `aud_fp_${e.id}`, at: e.addedAt, action: "fingerprinted", evidenceId: e.id, incidentId: e.incidentId, detail: "SHA-256, pHash, dHash generated" });
    }
  }
  s.audit.push({ id: "aud_an_edit", at: ago(9, 1), action: "analysed", evidenceId: "ev_edit", incidentId: "inc_grad", detail: "Compared with Original graduation portrait" });

  /* ── Takedowns ── */
  const complaint = (platform: string, url: string) =>
    `I am the person shown in the image at ${url}. This is an altered version of my photograph that was created and posted without my consent. It falsely depicts me in an explicit manner.\n\nI request that you remove this content and any copies of it. Under the IT Rules, 2021, intermediaries are required to act on such complaints within 24 hours.\n\nI have preserved evidence of this content, including file hashes and timestamps.`;

  const takedowns: TakedownRequest[] = [
    {
      id: "td_ig", incidentId: "inc_grad", platformId: "instagram", url: "https://instagram.example/p/Cx81demo",
      reportedAccount: "@grad.pics.demo", referenceNumber: "IG-29481730", status: "removed",
      createdAt: ago(8, 5), updatedAt: ago(6), submittedAt: ago(8, 5),
      complaintText: complaint("Instagram", "https://instagram.example/p/Cx81demo"),
      history: [
        { at: ago(8, 5), status: "submitted", note: "Reported in-app as non-consensual intimate imagery." },
        { at: ago(7), status: "pending", note: "Received acknowledgement." },
        { at: ago(6), status: "removed", note: "Post removed. Account still active — reported separately." },
      ],
    },
    {
      id: "td_tg", incidentId: "inc_grad", platformId: "telegram", url: "https://tg.example/channel/1482",
      status: "pending", createdAt: ago(7), updatedAt: ago(7), submittedAt: ago(7), followUpAt: ago(0, 2),
      complaintText: complaint("Telegram", "https://tg.example/channel/1482"),
      history: [{ at: ago(7), status: "submitted", note: "Reported in-app and emailed abuse contact." }, { at: ago(6), status: "pending" }],
    },
    {
      id: "td_gs", incidentId: "inc_grad", platformId: "google_search", url: "https://search.example/images?q=graduation+demo",
      referenceNumber: "GSR-5530912", status: "submitted", createdAt: ago(2, 2), updatedAt: ago(2, 2), submittedAt: ago(2, 2),
      followUpAt: new Date(Date.now() + 5 * DAY).toISOString(),
      complaintText: complaint("Google", "https://search.example/images?q=graduation+demo"),
      history: [{ at: ago(2, 2), status: "submitted", note: "Removal request for explicit synthetic imagery." }],
    },
    {
      id: "td_threat", incidentId: "inc_threat", platformId: "instagram", url: "https://instagram.example/unknown.sender.demo",
      reportedAccount: "@unknown.sender.demo", status: "pending", createdAt: ago(3), updatedAt: ago(2), submittedAt: ago(3),
      followUpAt: new Date(Date.now() + 1 * DAY).toISOString(),
      complaintText:
        "This account is threatening to share intimate images of me unless I pay money (sextortion). I have preserved screenshots of the messages. Please disable this account and preserve its data for law enforcement.",
      history: [{ at: ago(3), status: "submitted", note: "Reported account for blackmail / sextortion." }, { at: ago(2), status: "pending" }],
    },
    {
      id: "td_profile", incidentId: "inc_profile", platformId: "instagram", url: "https://instagram.example/fake.profile.demo",
      reportedAccount: "@fake.profile.demo", referenceNumber: "IG-27718342", status: "removed",
      createdAt: ago(39), updatedAt: ago(36), submittedAt: ago(39),
      complaintText: "This profile is impersonating me using my photograph without consent.",
      history: [{ at: ago(39), status: "submitted" }, { at: ago(36), status: "removed", note: "Profile removed for impersonation." }],
    },
  ];
  s.takedowns = takedowns;

  /* ── Consent ledger (hash-chained, chronological) ── */
  const rawEntries: Omit<ConsentEntry, "hash" | "prevHash">[] = [
    { id: "cl_1", mediaId: "med_grad", at: ago(120), type: "declaration", declaration: consentGrad },
    { id: "cl_2", mediaId: "med_wedding", at: ago(96), type: "declaration", declaration: consentWedding },
    { id: "cl_3", mediaId: "med_headshot", at: ago(80), type: "declaration", declaration: consentHeadshot },
    { id: "cl_4", mediaId: "med_bday", at: ago(60), type: "declaration", declaration: consentVideo },
    {
      id: "cl_5", mediaId: "med_headshot", at: ago(40), type: "misuse_reported", declaration: consentHeadshot,
      incidentId: "inc_profile", note: "Used on a fake Instagram profile under a different name. I did not permit this.",
    },
    {
      id: "cl_6", mediaId: "med_grad", at: ago(9, 1), type: "misuse_reported", declaration: consentGrad,
      incidentId: "inc_grad", note: "An explicit edited version appeared on Telegram and Instagram. I never consented to editing or reposting.",
    },
  ];
  let prev = GENESIS_HASH;
  for (const raw of rawEntries) {
    const entry = { ...raw, prevHash: prev };
    const hash = await hashEntry(entry);
    s.consent.push({ ...entry, hash });
    prev = hash;
  }

  /* ── Timeline ── */
  const t = (incidentId: string | undefined, at: string, type: MockState["timeline"][number]["type"], title: string, detail?: string) =>
    s.timeline.push({ id: `evt_${s.timeline.length}`, incidentId, at, type, title, detail });

  t("inc_profile", ago(40), "created", "Incident created");
  t("inc_profile", ago(40), "evidence", "2 evidence items added");
  t("inc_profile", ago(40), "consent", "Misuse recorded in consent ledger", "LinkedIn headshot");
  t("inc_profile", ago(39), "takedown", "Takedown submitted to Instagram", "Ref. IG-27718342");
  t("inc_profile", ago(36), "takedown", "Instagram removed the fake profile");
  t("inc_profile", ago(35), "status", "Marked as resolved");

  t("inc_grad", ago(9, 2), "created", "Incident created");
  t("inc_grad", ago(9, 2), "evidence", "3 evidence items added", "Original, edited image, friend's message");
  t("inc_grad", ago(9, 1), "analysis", "Integrity analysis completed", "Several indicators of manipulation");
  t("inc_grad", ago(9, 1), "consent", "Misuse recorded in consent ledger", "Graduation portrait");
  t("inc_grad", ago(8, 6), "evidence", "Re-post by impersonating account added");
  t("inc_grad", ago(8, 5), "takedown", "Takedown submitted to Instagram", "Ref. IG-29481730");
  t("inc_grad", ago(8), "protection", "StopNCII case created for the original and edited image");
  t("inc_grad", ago(7), "takedown", "Takedown submitted to Telegram");
  t("inc_grad", ago(6), "takedown", "Instagram removed the post");
  t("inc_grad", ago(4), "recurrence", "Re-upload matched to this incident", "96% visual similarity — social.example");
  t("inc_grad", ago(2, 4), "discovery", "Exposure scan found 2 possible matches", "Waiting for your review");
  t("inc_grad", ago(2, 2), "takedown", "Removal requested from Google Search", "Ref. GSR-5530912");

  t("inc_threat", ago(3, 1), "created", "Incident created");
  t("inc_threat", ago(3, 1), "evidence", "3 evidence items added");
  t("inc_threat", ago(3), "takedown", "Sender's account reported to Instagram");
  t("inc_threat", ago(2, 5), "note", "Called 1930 — advised to file a complaint on cybercrime.gov.in and not to pay.");

  /* ── Discovery ── */
  s.scans = [
    {
      id: "scan_1",
      mediaIds: ["med_grad", "med_headshot", "med_bday"],
      startedAt: ago(2, 4),
      finishedAt: ago(2, 4),
      status: "complete",
      resultCount: 4,
      sourcesSearched: ["Reverse-image search API (demo)", "Public web index (demo)"],
    },
  ];
  s.results = [
    {
      id: "res_1", scanId: "scan_1", mediaId: "med_grad", url: "https://imgshare.example.com/a/9f2k",
      domain: "imgshare.example.com", pageTitle: "Untitled album", firstSeen: ago(3), similarity: 0.91,
      relationship: "near_duplicate", status: "needs_review",
    },
    {
      id: "res_2", scanId: "scan_1", mediaId: "med_grad", url: "https://forum.example.net/t/new-pics/1182",
      domain: "forum.example.net", pageTitle: "Thread: new pics", firstSeen: ago(5), similarity: 0.66,
      relationship: "modified_variant", status: "needs_review",
    },
    {
      id: "res_3", scanId: "scan_1", mediaId: "med_grad", url: "https://tg.example/channel/1482",
      domain: "tg.example", pageTitle: "Channel post #1482", firstSeen: ago(9), similarity: 0.65,
      relationship: "modified_variant", status: "confirmed", incidentId: "inc_grad",
    },
    {
      id: "res_4", scanId: "scan_1", mediaId: "med_headshot", url: "https://events.example.org/speakers/2291",
      domain: "events.example.org", pageTitle: "Speaker profile", firstSeen: ago(30), similarity: 0.97,
      relationship: "near_duplicate", status: "dismissed",
    },
  ];

  /* ── Recurrence ── */
  s.checks = [
    {
      id: "chk_1",
      at: ago(4),
      fileName: "reupload_social.jpg",
      blobKey: "seed:portrait-repost",
      fingerprint: fpCheck,
      sourceUrl: "https://social.example/u/grad.pics.demo/882",
      matches: [
        { refType: "evidence", refId: "ev_repost", incidentId: "inc_grad", label: "Re-post by impersonating Instagram account", blobKey: "seed:portrait-repost", similarity: 0.96, relationship: "near_duplicate" },
        { refType: "evidence", refId: "ev_edit", incidentId: "inc_grad", label: "Edited image from Telegram channel", blobKey: "seed:portrait-edit", similarity: 0.89, relationship: "near_duplicate" },
      ],
      status: "linked",
      linkedIncidentId: "inc_grad",
    },
  ];
  s.identifiers = [
    { id: "idn_1", type: "account", value: "@grad.pics.demo", platform: "Instagram", incidentIds: ["inc_grad"], firstSeen: ago(8, 8), lastSeen: ago(4), occurrences: 3 },
    { id: "idn_2", type: "url", value: "https://tg.example/channel/1482", platform: "Telegram", incidentIds: ["inc_grad"], firstSeen: ago(9, 5), lastSeen: ago(2, 4), occurrences: 2 },
    { id: "idn_3", type: "account", value: "@unknown.sender.demo", platform: "Instagram", incidentIds: ["inc_threat"], firstSeen: ago(3, 3), lastSeen: ago(3, 3), occurrences: 1 },
    { id: "idn_4", type: "account", value: "@fake.profile.demo", platform: "Instagram", incidentIds: ["inc_profile"], firstSeen: ago(41), lastSeen: ago(39), occurrences: 1 },
  ];

  /* ── Protection ── */
  s.protectionCases = [
    {
      id: "pc_1",
      service: "stopncii",
      mediaIds: ["med_grad"],
      createdAt: ago(8),
      caseNumber: "",
      note: "Hashed the original and the edited image on StopNCII. Case number and PIN kept offline.",
    },
  ];

  return s;
}
