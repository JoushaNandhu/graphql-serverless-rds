# Rollback helper script for ECS, Lambda, and S3 Frontend in ap-south-1.
# Usage examples:
#   .\scripts\rollback.ps1 -Target ecs -Revision 4
#   .\scripts\rollback.ps1 -Target lambda -FunctionName devops-assessment-graphql-mutation -Version 1

param(
  [Parameter(Mandatory=$true)]
  [ValidateSet("ecs", "lambda", "s3-list")]
  [string]$Target,

  [int]$Revision,
  [string]$FunctionName,
  [string]$Version
)

$ErrorActionPreference = "Stop"
$Region = "ap-south-1"

if ($Target -eq "ecs") {
  if (-not $Revision) {
    throw "Provide -Revision <task-definition-revision-number> to roll back ECS."
  }
  Write-Host "Rolling back ECS service devops-assessment-backend-service to devops-assessment-backend:$Revision..."
  aws ecs update-service `
    --cluster grq-test-ap1-ecs-cluster-001 `
    --service devops-assessment-backend-service `
    --task-definition "devops-assessment-backend:$Revision" `
    --force-new-deployment `
    --region $Region
  aws ecs wait services-stable `
    --cluster grq-test-ap1-ecs-cluster-001 `
    --services devops-assessment-backend-service `
    --region $Region
  Write-Host "ECS rollback complete."
}
elseif ($Target -eq "lambda") {
  if (-not $FunctionName -or -not $Version) {
    throw "Provide -FunctionName and -Version to roll back a Lambda alias or inspect versions."
  }
  Write-Host "Listing recent versions for $FunctionName..."
  aws lambda list-versions-by-function --function-name $FunctionName --region $Region --output table
}
elseif ($Target -eq "s3-list") {
  Write-Host "Listing S3 object versions for index.html..."
  aws s3api list-object-versions `
    --bucket graphql-serverless-rds-frontend-782077129823-7581 `
    --prefix index.html `
    --region $Region `
    --output table
}
