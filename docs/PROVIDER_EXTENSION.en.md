# Extending storage providers

[中文](PROVIDER_EXTENSION.md)

OSS Assistant ships with Qiniu Kodo, Alibaba Cloud OSS, Tencent Cloud COS, Huawei Cloud OBS, Baidu Cloud BOS, Volcengine TOS, AWS S3, Kingsoft Cloud KS3, NetEase Cloud NOS, Upyun USS, China Mobile Ecloud EOS, JD Cloud OSS, UCloud US3 and S3-compatible storage. This document explains how to add a built-in provider and the current limits of third-party runtime plugins.

## Architecture

Provider metadata and main-process implementations are separate:

| Location                                | Responsibility                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/shared/providers.ts`               | Single metadata source: labels, regions, field visibility/required, S3 capabilities |
| `src/shared/types/storage.ts`           | `STORAGE_PROVIDER_IDS` and the `StorageProvider` union                              |
| `src/main/providers/base-provider.ts`   | Main-process `StorageProvider` interface                                            |
| `src/main/providers/registry.ts`        | Factory registry from provider id to implementation                                 |
| `src/main/services/storage-service.ts`  | Resolves providers, handles connections, buckets and objects                        |
| `src/main/services/transfer-service.ts` | Resolves providers, handles upload/download/delete                                  |

The account form, help dialog and region select all read `PROVIDERS`; do not add a second provider list. `StorageService` and `TransferService` share one `createProviderRegistry()` result.

## Adding a built-in provider

1. Add the id to `STORAGE_PROVIDER_IDS` in `src/shared/types/storage.ts`.
2. Add a descriptor in `src/shared/providers.ts` with label/guide keys, regions, default region and field capabilities.
3. Implement the `StorageProvider` interface under `src/main/providers/` (see `s3-provider.ts`).
4. Register the factory in `PROVIDER_FACTORIES` in `src/main/providers/registry.ts`.
5. Add `providerMyCloud` and `guideMyCloudFields` messages in `src/renderer/src/lib/i18n.ts`.
6. Add tests for the registry, descriptor capabilities, account form save and provider behavior.

TypeScript requires every id to have a descriptor and a factory, so a missing registration fails at compile time.

## S3-compatible services

For services that speak S3 but are not built in, use **S3 compatible**:

- Enter the endpoint (required) and credentials.
- Enable **Use path-style access** when the service requires it (common for MinIO).
- The region list is the built-in S3 list; custom regions would require changing the descriptor to support `customRegions`.

This path requires no source changes, but all S3-compatible services share the same `S3Provider`.

## Third-party runtime plugins

Runtime loading of third-party provider plugins is **not supported**. Provider code runs in the Electron main process and can access the network, credentials and local files, so arbitrary plugins would have the same privileges as the app. There is also no plugin manifest, permission model, version compatibility or signature verification yet.

Before adding runtime plugins, the project needs:

1. A plugin manifest (id, version, compatible app versions, permissions).
2. An isolated process/sandbox instead of executing unsigned code in the main process.
3. A capability and error-code contract.
4. Plugin signing, source verification and install/disable UI.

Until then, add providers through source pull requests.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
E2E_MOCK_CLOUD=1 pnpm test:e2e
```

At minimum, cover registry creation, field visibility/required, account save/edit, connection errors, and one object listing/upload path.
