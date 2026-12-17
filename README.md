<div align="center">
  <h1>Mathematics Initiatives in Nepal (MIN)</h1>
  <p>The official web platform, examination portal, and CMS for <strong>Mathematics Initiatives in Nepal (MIN / MIN Nepal)</strong> — a non-profit empowering every student in Nepal to become a mathmagician.</p>
  <p><a href="https://www.mathsinitiatives.org.np">www.mathsinitiatives.org.np</a></p>
</div>

## About the Project

**MIN** stands for **Mathematics Initiatives in Nepal** (also known as **MIN Nepal**). Founded in 2020 in Kathmandu and recognized among the **HundrED Top 100 Global Education Innovations (2025)**, MIN works to make mathematics accessible, engaging, and practical for every student in Nepal.

### Key Modules
- **Public Portal**: Mission, Vision, Programs, Timeline, Team directory, Photo Gallery, Events, Content Library, and Contact/Inquiries.
- **DMO Practice (`/dmopractice`)**: Free interactive **District Level Mathematics Olympiad (DMO)** mock sets with KaTeX math rendering, Desmos graphing calculator, and YouTube explanation links.
- **Real Exam Portal (`/exam/[slug]`)**: High-concurrency online examination system featuring:
  - Sharded micro-batching & 8-way Upstash Redis spillover queue with idempotent submission IDs
  - Cross-browser cooldown & timer persistence (`/api/exams/[slug]/start`)
  - Screen Wake Lock API (prevents idle desktop displays from sleeping), Desmos exam-safe mode, and categorized anti-cheat audit logging
  - Admin analytics dashboard (`/admin/exams`) with leaderboard, histograms, and automatic Repeat/Retake detection
- **Road to Olympiad (`/rto`)**: Study roadmap from DMO → PMO → NMO → IMO.
- **Certificate Verification (`/verify`)**: Public ID/QR verification for official MIN certificates.
- **Admin CMS (`/admin`)**: Role-based portal for managing content, exams, DMO practice sets, events, team, applications, emails, and site settings.
- **SEO & AEO**: Dynamic Open Graph/Twitter cards, `sitemap.xml`, `robots.txt`, `/.well-known/security.txt`, `/llms.txt`, `/llms-full.txt`, and structured `JSON-LD` (`NGO`, `EducationalOrganization`, `WebSite`, `LearningResource`, `FAQPage`, `BreadcrumbList`, `Article`, `Event`).

## Stack

- **Next.js 16** (App Router, React 19, Turbopack), deployed on **Vercel**
- **Tailwind CSS v4** & **Phosphor Icons**
- **Supabase** (PostgreSQL, Auth, Storage)
- **Upstash Redis** (Rate limiting, cross-browser exam locks, sharded submission spillover)
- **Cloudinary** (Image hosting), **Resend** (Transactional email), **KaTeX** & **Desmos**

## Getting Started

You need **Node.js 20.9 or newer** and access to a Supabase project.

```bash
git clone https://github.com/PixelPlatypus/MIN.git
cd MIN
npm install
cp .env.example .env.local   # fill in the keys
npm run dev                  # http://localhost:3000
```

To set up a fresh database, follow the [Supabase setup guide](./supabase/example_migration/README.md) and feature scripts in `./supabase/features/`.

Never commit `.env.local` or real keys — it is already git-ignored.

## Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): short description`

| Type | For |
|---|---|
| `feat:` | New features |
| `fix:` | Bug fixes |
| `perf:` | Performance improvements |
| `refactor:` | Code changes that don't change behaviour |
| `style:` | Formatting only |
| `docs:` | Documentation |
| `chore:` | Dependencies, config, tooling |

Example: `feat(exams): add cross-browser cooldown lock and retake detection`

## Pull Requests & Branch Protection

`main` and `MIN_v2` are protected branches. All contributors should work from feature branches:

1. Create a branch from the latest `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b your-name/short-description
   ```
2. Commit your work using the convention above.
3. Run `npm run build` and verify there are zero errors.
4. Push your branch and open a Pull Request against `main` (or `MIN_v2`). Include a clear summary and screenshots in light and dark mode for UI changes.
5. Wait for 1 maintainer approval before merging.

## Contributions Welcome

Anyone is welcome to contribute, from first-time coders to experienced developers. Open an issue or a pull request and someone from the MIN team will review it.

Thank you for helping more students in Nepal enjoy mathematics. 💙
