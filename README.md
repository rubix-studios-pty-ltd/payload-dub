# PayloadCMS + Dub Plugin

A Payload CMS plugin that integrates with Dub to automatically create and manage shortlinks for your content.
This plugin synchronizes your Payload collections with Dub, automatically managing shortlinks, destination URLs, tags and link lifecycle events for published documents.

[![npm version](https://img.shields.io/npm/v/@rubixstudios/payload-dub.svg)](https://www.npmjs.com/package/@rubixstudios/payload-dub)
![Release](https://github.com/rubix-studios-pty-ltd/payload-dub/actions/workflows/release.yml/badge.svg)

Dub is the modern, open-source link attribution platform for short links, conversion tracking, and affiliate programs.

Create a free Dub account: [Dub](https://refer.dub.co/rubixstudios)

<img width="1912" height="914" alt="Link Analytics Dashboard" src="https://github.com/user-attachments/assets/a465f62a-6d9d-440d-a693-b0a10f9e9cdc" />

## Compatibility

The plugin maintains two release lines, with Payload CMS v4 as the primary release and Payload CMS v3 maintained separately.

| Payload CMS | Plugin version | Release branch | npm dist-tag |
| ----------- | -------------- | -------------- | ------------ |
| v4          | 3.x            | `main`         | `latest`     |
| v3          | 1.x            | `payload-v3`   | `payload-v3` |

Install the release matching your Payload version. The `latest` tag targets Payload v4 after the v4 release is published.

## Installation

```sh
pnpm add @rubixstudios/payload-dub
```

```typescript
// payload.config.ts
import { buildConfig } from 'payload/config'
import { payloadDub } from '@rubixstudios/payload-dub'

export default buildConfig({
  plugins: [
    payloadDub({
      baseUrl: process.env.DUB_BASE_URL, // Optional: self hosted Dub url
      collections: [
        { docs: 'posts', slugOverride: 'post' }, // Custom slug used for folder and shortlinks
        { docs: 'insights', slugOverride: 'insight' }, // Custom slug only
        { docs: 'news' }, // Default behavior
      ],
      dubApiKey: process.env.DUB_API_KEY!,
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
      domain: 'mycustomdomain.com', // Optional: assign a custom domain
      tenantId: '12345', // Optional: tenant identifier for workspace
      isPro: false, // Optional: enable Pro features

      onDelete: 'delete', // Optional: delete shortlinks when source documents are deleted
      onUnpublish: 'retain', // Optional: retain shortlinks when documents are unpublished

      // Optional: overrides of dubCollection
      dubCollection: {
        overrides: {
          access: {
            read: ({ req }) => !!req.user,
            create: ({ req }) => !!req.user,
          },
          admin: {
            group: 'Marketing',
            defaultColumns: ['shortLink', 'externalId'],
          },
        },
      },
      dubTagCollection: {
        overrides: {
          access: {
            read: ({ req }) => !!req.user,
          },
          admin: {
            group: 'Marketing',
            defaultColumns: ['name', 'color'],
          },
        },
      },
      dubAnalytics: {
        overrides: {
          access: {
            read: ({ req }) => !!req.user,
          },
          admin: {
            group: 'Marketing',
          },
        },
      },
    }),
  ],
})
```

## Notes

The plugin applies the following default behaviour:

- Link and tag collections are accessible to users authenticated through the configured Payload admin user collection.
- Analytics are restricted to authenticated admin users and are read-only.
- System-managed fields are protected against direct API modifications.
- Shortlinks are automatically removed when their source documents are deleted.
- Shortlinks are retained when their source documents are unpublished.
- Draft saves do not create or update shortlinks.
- Access controls, collection fields and admin configurations can be customized through overrides.

Set `onDelete` and `onUnpublish` to either `retain` or `delete` to customize shortlink lifecycle behaviour.

Existing installations using a SQL database adapter must generate and apply a migration for the new destination URL field.

## Features

- **Automation**: Generates and updates shortlinks when documents are published or their slugs change.
- **Folders**: Organizes collections into Dub folders (Pro).
- **Tags**: Creates, updates and removes Dub tags directly within Payload.
- **Analytics**: Provides an integrated dashboard for link performance and campaign attribution, with advanced reporting (Pro).
- **Synchronization**: Synchronizes shortlinks, destination URLs and tags between Payload and Dub.
- **Lifecycle Management**: Configurable shortlink retention and deletion when source documents are unpublished or deleted.
- **Tenant Isolation**: Validates tenant ownership before modifying or deleting managed shortlinks.
- **Configuration**: Supports custom domains, collection slugs, self-hosted Dub instances and collection overrides.
- **Access Control**: Provides restricted collection access, protected system fields and customizable access policies.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support or inquiries:

- LinkedIn: [rubixvi](https://www.linkedin.com/in/rubixvi/)
- Website: [Rubix Studios](https://rubixstudios.com.au)

## Author

Rubix Studios  
[https://rubixstudios.com.au](https://rubixstudios.com.au)
