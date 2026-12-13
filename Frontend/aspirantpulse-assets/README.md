# AspirantPulse UI Asset Pack

Brand direction:
- Primary: #2563EB
- Secondary: #3B82F6
- Navy: #0F172A
- Cyan accent: #06B6D4
- Success: #22C55E
- Warning: #F59E0B
- Purple: #8B5CF6
- Recommended font: Inter

Folders:
- logo/ — AspirantPulse brand mark
- illustrations/ — lightweight SVG illustrations for dashboard/features
- icons/ — category icons
- organizations/ — reserved for official organization logos

## Important
Do not recreate or recolor official government/organization logos. For official government marks, use the UX4G Government Logos repository:
https://www.ux4g.gov.in/resources/logos

These assets are original AspirantPulse UI assets and are intended to be editable/scalable SVGs.

Recommended implementation:
- Source files live in `Frontend/aspirantpulse-assets/`; CRA serves copies from `public/aspirantpulse-assets/`.
- Import paths via `src/utils/brandAssets.js` (uses `PUBLIC_URL`).
- Hero banner uses `illustrations/hero-banner.png` (main dashboard artwork).
- Use SVG via `<img>`; keep illustrations decorative with `alt=""` and `aria-hidden` where appropriate.
