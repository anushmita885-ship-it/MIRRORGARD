MIRRORGARD

AI-Assisted Digital Image Abuse Prevention, Containment & Response Platform

Tagline: Your image. Your identity. Your control.

1. The problem

With the rise of generative AI, women are increasingly vulnerable to:

- AI-generated explicit images and deepfakes.
- Non-consensual image manipulation and circulation.
- Fake profiles and identity impersonation.
- Image-based blackmail and sextortion.
- Repeated uploads of manipulated images across different platforms.
- Threatening messages and online harassment involving personal photographs.

Existing solutions provide deepfake detection, image hashing or reporting mechanisms, but victims often have to navigate multiple services to protect themselves, request content removal and preserve evidence.

2. Our solution

MIRRORGARD is a privacy-first platform that helps women respond to image-based digital abuse through AI-assisted image analysis, image fingerprinting, incident tracking, removal assistance and secure evidence management.

Our objective is not just to detect manipulated images. It is to help victims prevent further circulation where possible, respond to existing abuse and regain control over the response process.

3. Core features

A. Image Integrity Lab

- Analyse suspected manipulated or AI-generated images.
- Examine image metadata and visual inconsistencies.
- Compare original and suspected manipulated images.
- Provide explainable indicators rather than claiming a guaranteed deepfake verdict.

B. Image DNA – Image Fingerprinting & Lineage Intelligence

- Generate SHA-256 hashes for exact file verification.
- Generate perceptual hashes to identify visually similar image variants.
- Use pretrained image embeddings for more advanced similarity comparisons.
- Build an Image Lineage Map showing possible relationships between original and manipulated images.
- Help recognise potential reuploads even when images have been resized, compressed or slightly modified.

C. Consent Context Ledger

- Allow users to record where an original image was shared.
- Record the intended context and permitted use as declared by the user.
- Maintain timestamped records of reported misuse and changes to consent declarations.
- Keep the victim's account of events connected to the relevant evidence.

This is a record of user declarations, not independent legal proof of consent or ownership.

D. Image Protection & Prevention

- Help victims understand and access existing image-protection services such as StopNCII.
- Prepare relevant image variants and guide users through supported protection workflows.
- Explain which platforms participate in available hash-matching systems.
- Provide privacy-conscious image-protection guidance.

Important: MIRRORGARD cannot independently block images across the entire internet. Prevention depends on participating platforms and their policies.

E. Smart Takedown Assistant

- Identify where suspected abusive content has been reported.
- Generate platform-specific reporting instructions.
- Prepare complaint descriptions and supporting evidence.
- Track removal requests and their reference numbers.
- Record whether content was removed, rejected or remains pending.
- Provide follow-up guidance.

F. Reupload & Recurrence Tracker

- Compare newly submitted suspicious images against previously documented image variants.
- Flag possible matches for human review.
- Connect recurring incidents to the original case.
- Track reported URLs and repeated account identifiers.
- Generate updated evidence packages for repeated abuse.

This is user-submitted or authorised-source monitoring, not unrestricted social-media scraping.

G. Secure Evidence Vault

- Securely store original images, suspected manipulated images, screenshots, messages and URLs.
- Generate file hashes to help verify file integrity.
- Maintain timestamps and an evidence-handling audit history.
- Provide encrypted storage and user-controlled deletion.
- Allow victims to export selected evidence.

H. Victim Response Assistant

- Help victims understand the nature of the reported abuse.
- Provide guidance for image blackmail and sextortion.
- Suggest account-security measures.
- Provide relevant reporting and support resources.
- Generate structured incident reports for platforms and authorities.

The assistant must never automatically contact suspected perpetrators or share evidence without explicit consent.

4. Our unique selling proposition

MIRRORGARD combines five connected capabilities:

1. Image Lineage Intelligence: Understand possible relationships between original and manipulated image variants.
2. Consent Context Ledger: Preserve the victim's own documented account of how an image was intended to be used.
3. Protection Integration: Help users access existing image-hashing and prevention mechanisms.
4. Smart Response Orchestration: Organise takedown requests, follow-ups and recurring incidents.
5. Victim-Controlled Evidence Management: Keep evidence organised, protected and exportable.

We are not claiming to have invented deepfake detection or image hashing. Our proposed differentiation is the integrated, victim-centred workflow connecting these capabilities.

5. Example user journey

Imagine a woman discovers that someone has created an explicit AI-generated image using her photograph.

1. She opens MIRRORGARD and creates a private incident.
2. She uploads her original photograph, the suspected manipulated image and relevant screenshots.
3. Image Integrity Lab examines the suspicious image.
4. Image DNA compares the files and creates possible image relationships.
5. The Consent Context Ledger records her account of the original image's intended use and the suspected misuse.
6. MIRRORGARD helps her access available image-protection mechanisms.
7. Smart Takedown Assistant helps prepare reports for the platforms where the image appears.
8. The Reupload Tracker helps her compare newly reported variants with previous evidence.
9. All relevant information is organised into a secure incident timeline.
10. She exports an evidence report and receives guidance on appropriate cybercrime reporting channels.

The outcome: The victim has a structured way to seek prevention, request removal, track responses and preserve evidence instead of managing everything separately.

6. Proposed technology stack

Layer| Technology
Frontend| React + TypeScript
Backend| Python + FastAPI
Image processing| OpenCV + Pillow
Exact hashing| SHA-256
Image similarity| Perceptual hashing + pretrained embeddings
AI analysis| Pretrained image models + LLM
Database| PostgreSQL
File storage| Encrypted object storage
Incident visualisation| React Flow
Report generation| Python PDF generation

We do not need to train a new deepfake model from scratch. We can use existing models and focus on building the integrated response system.

7. Two-developer team division

Developer 1 – AI, image processing and backend

- FastAPI backend.
- Image upload and processing.
- Metadata extraction.
- SHA-256 and perceptual hashing.
- Image similarity and lineage analysis.
- Database, secure storage and report generation.
- AI integration.

Developer 2 – Frontend and user experience

- React + TypeScript dashboard.
- Image upload and comparison interface.
- Consent Context Ledger.
- Image Lineage Map.
- Incident timeline.
- Takedown tracking dashboard.
- Evidence report interface.

Both developers will work on integration, testing, privacy and the final demonstration.

8. What we should actually build for the hackathon

We should not attempt to implement every feature fully.

Our minimum viable product should contain:

1. Image upload and evidence preservation.
2. Image fingerprint generation.
3. Original-versus-suspected-image comparison.
4. A visual Image Lineage Map.
5. Consent Context Ledger.
6. Takedown guidance and manual request tracking.
7. Incident timeline and PDF evidence report.

Future scope: Authorised platform integrations, automated recurrence monitoring, wider hash-network integrations and advanced image-forensics models.

9. Privacy and safety

- User consent before processing sensitive evidence.
- Encryption for stored files and sensitive records.
- No public exposure of uploaded images.
- No automatic sharing with third parties.
- User-controlled deletion.
- No unrestricted social-media scraping.
- No claims of guaranteed deepfake detection.
- No identification or tracking of suspected perpetrators.
- Additional safeguarding for minors and sensitive imagery.

10. Our final pitch

MIRRORGARD is an AI-assisted digital protection platform designed to help women facing non-consensual image manipulation, deepfakes and image-based blackmail.

By combining image lineage intelligence, consent-context records, existing image-protection mechanisms, takedown assistance, recurrence tracking and secure digital evidence management, MIRRORGARD aims to make the response to image-based abuse more organised, accessible and victim-controlled.

We don't just want to tell a woman that her image has been misused. We want to help her take the next steps to protect herself.
