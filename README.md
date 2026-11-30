# PayloadCMS + Dub Plugin

A Payload CMS plugin that integrates with Dub to automatically create and manage shortlinks, tags and analytics for your published content.

[![npm version](https://img.shields.io/npm/v/@rubixstudios/payload-dub.svg)](https://www.npmjs.com/package/@rubixstudios/payload-dub)
![Release](https://github.com/rubix-studios-pty-ltd/payload-dub/actions/workflows/release.yml/badge.svg)

Dub is an open-source link attribution platform for short links, conversion tracking and affiliate programs.

Create a free Dub account: [Dub](https://refer.dub.co/rubixstudios)

<img width="1912" height="914" alt="Link Analytics Dashboard" src="https://github.com/user-attachments/assets/a465f62a-6d9d-440d-a693-b0a10f9e9cdc" />

## Compatibility

| Payload CMS | Plugin version | Release branch | npm dist-tag |
| ----------- | -------------- | -------------- | ------------ |
| v4          | 3.x            | `main`         | `latest`     |
| v3          | 1.x            | `payload-v3`   | `payload-v3` |

## Installation

```sh
pnpm add @rubixstudios/payload-dub
```

For Payload CMS v3:

```sh
pnpm add @rubixstudios/payload-dub@payload-v3
```

## Configuration

The following configuration targets the Payload v4 release.

```tsx
// payload.config.ts
import { buildConfig } from 'payload/config'
import { payloadDub } from '@rubixstudios/payload-dub'

export default buildConfig({
  plugins: [
    payloadDub({
      dubApiKey: process.env.DUB_API_KEY!,
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
      collections: [
        { docs: 'posts', slugOverride: 'post' },
        { docs: 'insights', slugOverride: 'insight' },
        'news',
      ],
      // Optional configuration
      baseUrl: process.env.DUB_BASE_URL,
      domain: 'mycustomdomain.com',
      tenantId: '12345',
      isPro: false,
      namespace: 'my-app',
      onDelete: 'delete',
      onUnpublish: 'retain',
      autoBackfill: true,
      uniqueSources: true,
      dubCollection: {
        overrides: {
          admin: { group: 'Marketing' },
        },
      },
      dubTagCollection: {
        overrides: {
          admin: { group: 'Marketing' },
        },
      },
      dubAnalytics: {
        overrides: {
          admin: { group: 'Marketing' },
        },
      },
    }),
  ],
})
```

## Features

- **Shortlinks**: Automatically creates and updates links for published documents.
- **Folders**: Organizes links into Dub folders (Pro).
- **Tags**: Manages Dub tags directly within Payload.
- **Analytics**: Integrated link performance and campaign reporting, with advanced reporting (Pro).
- **Synchronization**: Tracks link operations and supports recovery from failed requests.
- **Access control**: Restricts management to authenticated admin users by default and verifies configured tenant ownership.

## Notes

- Draft saves do not create or update shortlinks.
- Shortlinks are deleted when source documents are deleted and retained on unpublish by default. Configure `onDelete` and `onUnpublish` with `retain` or `delete` to change this behavior.
- Configure a stable `namespace` when multiple installations share a Dub workspace. Existing external IDs remain unchanged.
- Collection and analytics overrides support custom access policies and admin settings. Preserve system-managed fields and hooks when overriding fields or hooks.

## Synchronization

Failed link operations are recorded in the generated links collection. Save the published source document again to retry synchronization, or use the authenticated endpoint:

```http
POST /api/dubLinks/{id}/retry
```

Use the Payload link document ID and the configured links collection slug. The endpoint respects admin authentication and collection access policies. Retries use the stored operation; save the source document again if its content has changed.

Failed direct deletions retain the local record for retry. Payload and Dub transactions are independent, so remote state may require reconciliation after a local transaction failure.

## Upgrading

MongoDB automatically backfills missing source keys during initialization without contacting Dub. No configuration changes are required under normal upgrade conditions. Duplicate mappings and conflicting indexes must be resolved before continuing.

Existing SQL installations require a schema migration and source-key backfill before enforcing uniqueness. Temporarily set `uniqueSources: false` while preparing the migration, resolve duplicates, backfill source keys, then restore uniqueness and verify the database index.

Back up the database and pause writes during upgrades. See [BACKFILL.md](BACKFILL.md) for additional migration guidance.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support or inquiries:

- LinkedIn: [rubixvi](https://www.linkedin.com/in/rubixvi/)
- Website: [Rubix Studios](https://rubixstudios.com.au)

## Author

Rubix Studios  
[https://rubixstudios.com.au](https://rubixstudios.com.au)
