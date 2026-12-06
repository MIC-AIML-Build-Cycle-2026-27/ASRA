# Infrastructure & Deployment

Containerization, local development orchestration, and staging/production deployment configurations for ASRA.

## Planned Layout

```text
infra/
├── docker/       # Dockerfiles, local docker-compose.yml, sandbox base images (Anas, Pranav)
└── deploy/       # Staging and production deployment configs (Anas, Udarsh)
```

## Ownership

- **Anas Arfeen (`@Anasarfeen123`)**: Local `docker-compose`, CI/CD staging & production deployment, secrets/env config, Supabase Storage integration.
- **Pranav (`@Pranavcodes24x7`)**: Isolated experiment sandbox container image and resource/network hardening.
