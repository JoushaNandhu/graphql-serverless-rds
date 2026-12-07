# Backup and Rollback Guide

## 1. RDS Backup and Recovery

- **Instance:** `database-1` (`postgres` 18.3, `db.t4g.micro`, encrypted at rest).
- **Automated Backups:** Currently `BackupRetentionPeriod = 1` day. Increase to `7` days for production retention.
- **Manual Snapshot before Schema Changes:**
  ```powershell
  aws rds create-db-snapshot `
    --db-instance-identifier database-1 `
    --db-snapshot-identifier "pre-migration-$(Get-Date -Format yyyyMMdd-HHmm)" `
    --region ap-south-1
  ```
- **Migration Safety:** [backend/db/schema.sql](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/backend/db/schema.sql) uses idempotent `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `ON CONFLICT (id) DO NOTHING`.

## 2. ECS Service Rollback

Each deployment registers a new revision of `devops-assessment-backend` (currently revision `5`) and pushes an immutable `<github.sha>` image tag to ECR.

```powershell
.\scripts\rollback.ps1 -Target ecs -Revision 4
```

## 3. ECR Image Retention

[infrastructure/ecr-lifecycle-policy.json](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/infrastructure/ecr-lifecycle-policy.json) retains the last `10` images in `grp-test-api-ap1-ecr-bk-01` for fast rollback while expiring older images.

## 4. Lambda Rollback

The CI/CD workflow publishes numbered versions (`--publish`) on every deployment. List versions and point traffic or re-deploy a known-good artifact:

```powershell
.\scripts\rollback.ps1 -Target lambda -FunctionName devops-assessment-graphql-mutation -Version 1
```

## 5. S3 Frontend Rollback

Enable S3 bucket versioning via [scripts/setup-monitoring-and-safety.ps1](file:///c:/Users/nandh/.gemini/antigravity/scratch/graphql-serverless-rds/scripts/setup-monitoring-and-safety.ps1), then inspect or restore prior object versions:

```powershell
.\scripts\rollback.ps1 -Target s3-list
```
