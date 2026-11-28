/**
 * Static reference content: platform reporting guides, India support resources
 * and StopNCII partners. In http mode these are served by the backend so they
 * can be updated without a frontend release; the mock serves them from here.
 *
 * ⚠️ Verify phone numbers, links and partner lists before any public demo —
 * services change their contact details and reporting flows over time.
 */
import type { PlatformGuide, ProtectionPartner, SupportResource } from "./types";

const IT_RULES_24H =
  "Under India's IT Rules, 2021, platforms are required to act within 24 hours on complaints about intimate or morphed images of a person.";

const GRIEVANCE =
  "If the report is ignored or rejected, write to the platform's Grievance Officer for India (listed on its legal / grievance page). If still unresolved, you can appeal to the Grievance Appellate Committee at gac.gov.in.";

export const PLATFORM_GUIDES: PlatformGuide[] = [
  {
    id: "instagram",
    name: "Instagram",
    category: "social",
    steps: [
      "Open the post, reel, story or profile and use the ⋯ menu → Report.",
      "Choose the option for nudity / sexual content or for sharing private images without consent. For a fake account, choose that it is pretending to be you.",
      "Save the confirmation from Support Requests (Settings → Help → Support requests) and note its reference.",
      "If the image is intimate, also create a StopNCII case so matching uploads can be detected.",
    ],
    formUrl: "https://help.instagram.com/",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: true,
  },
  {
    id: "facebook",
    name: "Facebook",
    category: "social",
    steps: [
      "Open the post or profile, select ⋯ → Find support or report.",
      "Pick the category for nudity or for sharing private images, or report the profile as pretending to be you.",
      "Track the report in the Support Inbox and copy its reference into MIRRORGARD.",
      "For intimate images, add a StopNCII case to help block re-uploads.",
    ],
    formUrl: "https://www.facebook.com/help/",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: true,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    category: "messaging",
    steps: [
      "Before reporting, screenshot the chat including the phone number, profile and timestamps — reporting may remove your access to messages.",
      "Open the chat → tap the contact or group name → Report. You can choose to block as well.",
      "WhatsApp cannot see message content; your report forwards the last few messages. Keep your own evidence in the vault.",
    ],
    formUrl: "https://faq.whatsapp.com/",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: false,
  },
  {
    id: "x",
    name: "X (Twitter)",
    category: "social",
    steps: [
      "Open the post → ⋯ → Report post, and choose the category for sensitive or private media shared without consent.",
      "For impersonation, report the profile and select that it is pretending to be you.",
      "Keep the confirmation email — it contains the case number.",
    ],
    formUrl: "https://help.x.com/en/forms",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: false,
  },
  {
    id: "youtube",
    name: "YouTube",
    category: "video",
    steps: [
      "Under the video, select ⋯ → Report, and choose the option for sexual content or for privacy.",
      "For a privacy complaint about a video showing you, use YouTube's privacy complaint process from the Help Centre.",
      "Record the timestamp(s) where you appear in the video.",
    ],
    formUrl: "https://support.google.com/youtube/answer/2802027",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: false,
  },
  {
    id: "telegram",
    name: "Telegram",
    category: "messaging",
    steps: [
      "Long-press the message (or open the channel/group profile) → Report, and choose the closest category.",
      "Copy the public link of the channel, group or message (t.me/…) into the takedown request.",
      "For public channels, you can also email abuse@telegram.org with the links and a short description.",
    ],
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: false,
  },
  {
    id: "snapchat",
    name: "Snapchat",
    category: "social",
    steps: [
      "Press and hold the Snap or Story, or open the profile, and tap Report.",
      "Choose the option for nudity or sexual content, or that the account is pretending to be you.",
      "If you can't report in-app, use the Safety Concern form in Snapchat Support.",
    ],
    formUrl: "https://help.snapchat.com/",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: false,
  },
  {
    id: "reddit",
    name: "Reddit",
    category: "social",
    steps: [
      "Use Report on the post and select the option for non-consensual intimate media.",
      "You can also file a report at reddit.com/report with the post links.",
      "Note the subreddit and username in the request.",
    ],
    formUrl: "https://www.reddit.com/report",
    escalation: GRIEVANCE,
    expectedResponse: IT_RULES_24H,
    stopNcii: true,
  },
  {
    id: "google_search",
    name: "Google Search results",
    category: "search",
    steps: [
      "Removing a page from Google Search doesn't delete it from the website — report it to the site too.",
      "Use Google's request to remove non-consensual explicit or intimate personal images from Search, which also covers fake (synthetic) explicit images.",
      "Add the image URLs and the search result page URLs. Google may ask you to confirm you are the person shown.",
    ],
    formUrl: "https://support.google.com/websearch/answer/6302812",
    escalation:
      "If the request is declined, you can resubmit with more detail. Report the source website through its own abuse contact as well.",
    expectedResponse: "Google reviews each request; timelines vary.",
    stopNcii: false,
  },
  {
    id: "website",
    name: "Other website / host",
    category: "other",
    steps: [
      "Look for a Report, Contact, DMCA or Abuse link on the site.",
      "If there's none, the site's hosting provider usually has an abuse email — the domain's WHOIS record can point you to it.",
      "Send a short, factual complaint with the exact URLs and ask for removal; keep a copy of what you sent.",
    ],
    escalation:
      "You can also report the URL to the National Cyber Crime Reporting Portal (cybercrime.gov.in), which can request removal from intermediaries.",
    expectedResponse: "Varies by host. Follow up after 48–72 hours if there is no response.",
    stopNcii: false,
  },
];

export const SUPPORT_RESOURCES: SupportResource[] = [
  {
    id: "emergency",
    name: "Emergency Response (ERSS)",
    description: "If you are in immediate danger or someone is threatening to hurt you.",
    category: "emergency",
    phone: "112",
    hours: "24×7",
  },
  {
    id: "cyber-helpline",
    name: "National Cyber Crime Helpline",
    description: "Report cybercrime, including image abuse, sextortion and financial blackmail, and get help registering a complaint.",
    category: "cybercrime",
    phone: "1930",
    hours: "24×7",
  },
  {
    id: "cyber-portal",
    name: "National Cyber Crime Reporting Portal",
    description: "File an online complaint. The women- and child-related crime section can be used to report sexually explicit or morphed content.",
    category: "cybercrime",
    url: "https://cybercrime.gov.in",
  },
  {
    id: "women-helpline",
    name: "Women Helpline",
    description: "Support, referral to One Stop Centres (Sakhi), police and legal aid.",
    category: "women",
    phone: "181",
    hours: "24×7",
  },
  {
    id: "ncw",
    name: "National Commission for Women — Helpline",
    description: "Guidance and complaint support for women facing violence or harassment, including online.",
    category: "women",
    phone: "7827170170",
    url: "https://ncw.nic.in",
    hours: "24×7",
  },
  {
    id: "tele-manas",
    name: "Tele-MANAS",
    description: "Free national mental-health helpline. Talk to a counsellor in your language.",
    category: "mental_health",
    phone: "14416",
    hours: "24×7",
  },
  {
    id: "icall",
    name: "iCall (TISS)",
    description: "Free, confidential psychosocial counselling by trained professionals.",
    category: "mental_health",
    phone: "9152987821",
    hours: "Mon–Sat, 10 am – 8 pm",
  },
  {
    id: "nalsa",
    name: "NALSA Legal Aid",
    description: "Free legal services helpline from the National Legal Services Authority.",
    category: "legal",
    phone: "15100",
  },
  {
    id: "childline",
    name: "Childline",
    description: "For anyone under 18, or an adult worried about a child.",
    category: "child",
    phone: "1098",
    hours: "24×7",
  },
  {
    id: "takeitdown",
    name: "Take It Down",
    description: "For images taken when you were under 18. Creates a hash on your device so participating platforms can remove matches.",
    category: "child",
    url: "https://takeitdown.ncmec.org",
  },
  {
    id: "stopncii",
    name: "StopNCII.org",
    description: "For adults (18+). Creates hashes of intimate images on your device so participating platforms can detect and remove them.",
    category: "protection",
    url: "https://stopncii.org",
  },
];

/** Illustrative — confirm the current list at stopncii.org before relying on it. */
export const STOPNCII_PARTNERS: ProtectionPartner[] = [
  { name: "Facebook", category: "Social" },
  { name: "Instagram", category: "Social" },
  { name: "Threads", category: "Social" },
  { name: "TikTok", category: "Video" },
  { name: "Reddit", category: "Community" },
  { name: "Bumble", category: "Dating" },
  { name: "OnlyFans", category: "Creator" },
  { name: "Microsoft Bing", category: "Search" },
];
