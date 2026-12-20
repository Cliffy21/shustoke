# Local infrastructure

Start PostgreSQL, Redis and MinIO:

```powershell
docker compose up -d postgres redis minio
```

The Compose stack is a development default. Production secrets and managed services must not use these sample credentials.
