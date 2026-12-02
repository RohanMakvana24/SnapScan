# Social Media Management (Phase 04)

## Overview

Businesses can attach ordered, verified social media and website links (`SocialLink`) to their SnapScan profile without exposing unvalidated or unsafe URLs.

## Supported Platforms

- `INSTAGRAM` (`instagram.com`)
- `FACEBOOK` (`facebook.com`, `fb.com`)
- `YOUTUBE` (`youtube.com`, `youtu.be`)
- `WHATSAPP` (`wa.me/<digits>`, `api.whatsapp.com`, `whatsapp.com`)
- `THREADS` (`threads.net`)
- `LINKEDIN` (`linkedin.com`)
- `X` (`x.com`, `twitter.com`)
- `WEBSITE` (valid `https://`, or `http://localhost` in local dev)
- `OTHER` (valid `https://`, or `http://localhost` in local dev)

## Security & Validation

- Rejects `javascript:`, `data:`, `vbscript:`, and `file:` schemes.
- Enforces platform domain allowlists for major social networks to prevent phishing or misrouted URLs.
- Supports `isActive` enable/disable toggles and drag-and-drop / keyboard Up/Down reordering (`PATCH /social-links/reorder`).
- Business Owners can inspect their configured links and mobile preview read-only at `/dashboard/social-media`.
- Public menu responses (`GET /api/v1/public/businesses/:slug/menu`) return active social links only when `MenuSettings.showSocialLinks` is `true`.

