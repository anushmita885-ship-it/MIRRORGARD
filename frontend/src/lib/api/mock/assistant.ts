/**
 * Scripted stand-in for the LLM-backed Victim Response Assistant.
 * The real assistant follows the same rules: it never contacts anyone, never
 * shares evidence, and always points to human support in a crisis.
 */
import type { AssistantAction } from "../types";

interface Reply {
  content: string;
  actions?: AssistantAction[];
}

const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

const CRISIS = [
  "suicide", "kill myself", "end my life", "want to die", "self harm", "self-harm", "hurt myself", "no reason to live",
];

export function assistantReply(input: string): Reply {
  const t = input.toLowerCase();

  if (has(t, CRISIS)) {
    return {
      content: [
        "I'm really sorry you're carrying this. What's happening to you is not your fault, and you don't have to get through it alone.",
        "**If you might act on these thoughts, please call 112 now** or go to the nearest hospital.",
        "You can talk to someone right now, for free:",
        "- **Tele-MANAS — 14416** (24×7, in your language)",
        "- **iCall — 9152987821** (Mon–Sat, 10 am – 8 pm)",
        "If you can, tell one person you trust what's going on. Your case will still be here when you're ready to come back to it.",
      ].join("\n"),
      actions: [{ label: "All support contacts", href: "/resources" }],
    };
  }

  if (has(t, ["under 18", "minor", "i'm 16", "i am 16", "i'm 17", "i am 17", "i'm 15", "school", "child", "my daughter", "my son"])) {
    return {
      content: [
        "Thank you for telling me. When the person in the images is under 18, there are dedicated routes — and some steps are different.",
        "- **Don't upload or forward the images**, even as evidence. Save the links, usernames and screenshots of conversations instead.",
        "- Use **Take It Down** (takeitdown.ncmec.org) — it creates a fingerprint on your device so participating platforms can remove matches.",
        "- Report on **cybercrime.gov.in** (child-related crime section) or call **1930**.",
        "- **Childline 1098** can support the young person directly.",
        "A trusted adult can help with each of these steps.",
      ].join("\n"),
      actions: [
        { label: "Support contacts", href: "/resources" },
        { label: "Protection options", href: "/protect" },
      ],
    };
  }

  if (has(t, ["blackmail", "sextortion", "threat", "pay", "money", "upi", "demand", "expose me", "leak", "send to my family"])) {
    return {
      content: [
        "This is called sextortion, and it is a crime. It is not your fault — the person threatening you is the one doing something wrong.",
        "**What helps most right now:**",
        "- **Don't pay and don't send anything more.** Paying usually leads to more demands.",
        "- **Save evidence before you block:** screenshots of the messages, the profile, usernames, phone numbers, UPI IDs and dates. Add them to an incident here.",
        "- **Stop replying.** Once your evidence is saved, block and report the account on the platform.",
        "- **Report it:** call **1930** or file a complaint on **cybercrime.gov.in**. If you feel physically unsafe, call **112**.",
        "- If intimate images exist, a **StopNCII** case can help stop them being uploaded to participating platforms.",
        "I won't contact the person or share anything on your behalf — you stay in control of every step.",
      ].join("\n"),
      actions: [
        { label: "Start a sextortion incident", href: "/incidents/new?type=sextortion" },
        { label: "Protect my images", href: "/protect" },
        { label: "Support contacts", href: "/resources" },
      ],
    };
  }

  if (has(t, ["deepfake", "fake image", "fake photo", "morphed", "edited", "manipulated", "ai generated", "ai-generated", "nude", "explicit"])) {
    return {
      content: [
        "I'm sorry this happened. An edited or AI-generated image of you is a violation, whether or not it looks real.",
        "**Suggested next steps:**",
        "1. **Create an incident** and upload the suspected image plus your original photo if you have it.",
        "2. Run it through the **Integrity Lab** — it compares the two and lists explainable indicators. It can't give a guaranteed verdict, but it helps you describe what was changed.",
        "3. Record in the **Consent Ledger** where the original was shared and what you allowed.",
        "4. Use the **Takedown Assistant** to prepare a report for each platform where it appears. Under India's IT Rules, platforms must act on morphed or intimate images within 24 hours of a complaint.",
        "5. Report to **cybercrime.gov.in** — your exported evidence report can be attached.",
      ].join("\n"),
      actions: [
        { label: "New incident", href: "/incidents/new?type=deepfake" },
        { label: "Open Integrity Lab", href: "/lab" },
        { label: "Takedown Assistant", href: "/takedowns" },
      ],
    };
  }

  if (has(t, ["fake profile", "fake account", "impersonat", "pretending to be me", "using my photos", "using my name"])) {
    return {
      content: [
        "Impersonation can be stopped quickly on most platforms.",
        "- **Save the profile URL and screenshots** of the profile and any messages it sent — then add them to an incident.",
        "- **Report the profile as impersonation** from the profile's menu. Some platforms ask for ID; you can share it directly with the platform, never with the account.",
        "- **Ask friends to report it too** and warn them not to engage.",
        "- Add the account handle to the **Reupload Tracker** so you can recognise it if it appears again.",
      ].join("\n"),
      actions: [
        { label: "New incident", href: "/incidents/new?type=impersonation" },
        { label: "Reupload Tracker", href: "/recurrence" },
      ],
    };
  }

  if (has(t, ["hacked", "password", "secure", "account security", "2fa", "two-factor", "login", "someone logged in"])) {
    return {
      content: [
        "**A quick account-security checklist:**",
        "- Change passwords for email first, then social media — use a different password for each.",
        "- Turn on **two-step verification** (an authenticator app is stronger than SMS).",
        "- Review **logged-in devices** and sign out of anything you don't recognise.",
        "- Check recovery email and phone number haven't been changed.",
        "- Remove third-party apps you don't use, and review who can see your photos and tag you.",
        "- On your phone, check for unknown apps and that screen-lock is on.",
      ].join("\n"),
    };
  }

  if (has(t, ["police", "fir", "complaint", "legal", "law", "lawyer", "court", "report to"])) {
    return {
      content: [
        "**Reporting channels in India:**",
        "- **cybercrime.gov.in** — file online; the women/child-related section covers explicit and morphed content.",
        "- **1930** — national cyber crime helpline.",
        "- Your **local police station or cyber cell** — you can ask them to register an FIR.",
        "**Bring:** your exported evidence report (hashes and timestamps), screenshots with URLs and usernames, and your own account of events.",
        "Laws that are often relevant include the IT Act (sections 66C, 66E, 67, 67A) and the Bharatiya Nyaya Sanhita provisions on voyeurism, stalking, extortion and criminal intimidation. This is general information, not legal advice — **NALSA (15100)** offers free legal aid.",
      ].join("\n"),
      actions: [{ label: "Export an evidence report", href: "/incidents" }],
    };
  }

  if (has(t, ["remove", "takedown", "take down", "delete the post", "get it down"])) {
    return {
      content: [
        "The **Takedown Assistant** walks you through each platform:",
        "- It gives platform-specific steps and a pre-written complaint you can edit and copy.",
        "- You submit it yourself, then record the reference number here.",
        "- It reminds you to follow up, and shows how to escalate to a Grievance Officer and the Grievance Appellate Committee.",
      ].join("\n"),
      actions: [{ label: "Open Takedown Assistant", href: "/takedowns" }],
    };
  }

  if (has(t, ["scared", "anxious", "panic", "can't sleep", "ashamed", "embarrassed", "alone", "overwhelmed"])) {
    return {
      content: [
        "What you're feeling makes complete sense — this is a lot to carry, and none of it is your fault.",
        "You don't need to do everything today. Saving evidence is the one step that can't wait; the rest can happen at your pace.",
        "If you'd like to talk to someone: **Tele-MANAS 14416** (24×7) or **iCall 9152987821**.",
      ].join("\n"),
      actions: [{ label: "Support contacts", href: "/resources" }],
    };
  }

  return {
    content: [
      "I can help you work out next steps. You can ask me about:",
      "- Someone threatening to share images unless you pay",
      "- A fake or edited image of you",
      "- A fake profile using your photos",
      "- Getting content removed from a platform",
      "- Reporting to the police or cyber cell",
      "- Securing your accounts",
      "I give general guidance, not legal advice, and I never contact anyone on your behalf.",
    ].join("\n"),
  };
}
