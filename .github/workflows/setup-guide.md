# GitHub Actions Setup Guide

Complete step-by-step guide to set up CI/CD with GitHub Actions.

## Prerequisites

- GitHub repository
- Azure subscription
- Azure CLI installed locally

## Step 1: Create Azure Service Principal

```bash
# Login to Azure
az login

# Set subscription
az account set --subscription "your-subscription-id"

# Create service principal
az ad sp create-for-rbac \
  --name "github-actions-notes-app" \
  --role contributor \
  --scopes /subscriptions/$(az account show --query id -o tsv) \
  --sdk-auth
```

Copy the JSON output - you'll need it for the `AZURE_CREDENTIALS` secret.

## Step 2: Add GitHub Secrets

Go to your repository: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Add these secrets:

### Required for Terraform

1. **AZURE_CREDENTIALS**
   - Paste the JSON from Step 1

2. **POSTGRES_ADMIN_USERNAME**
   - Example: `postgresadmin`

3. **POSTGRES_ADMIN_PASSWORD**
   - Strong password (save it!)

### Required for Deployment (add after first Terraform apply)

4. **ACR_NAME**
   - Get from: `terraform output acr_login_server`

5. **AKS_RESOURCE_GROUP**
   - Get from: `terraform output resource_group_name`

6. **AKS_CLUSTER_NAME**
   - Get from: `terraform output aks_cluster_name`

7. **POSTGRES_FQDN**
   - Get from: `terraform output postgres_fqdn`

8. **JWT_SECRET**
   - Generate: `openssl rand -base64 32`

## Step 3: Initial Infrastructure Deployment

### Option A: Manual Terraform (First Time)

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars

terraform init
terraform plan
terraform apply
```

### Option B: GitHub Actions (Recommended)

1. Push code to repository
2. Go to **Actions** tab
3. Select **Terraform Infrastructure**
4. Click **Run workflow**
5. Select action: `apply`
6. Click **Run workflow**

Wait for completion (~15-20 minutes).

## Step 4: Get Outputs and Update Secrets

After Terraform completes:

```bash
# If you ran Terraform locally
terraform output

# If you ran via GitHub Actions
# Check the workflow output or run locally:
cd terraform
terraform init
terraform output
```

Update GitHub secrets with:
- `ACR_NAME` (from `acr_login_server`)
- `AKS_RESOURCE_GROUP` (from `resource_group_name`)
- `AKS_CLUSTER_NAME` (from `aks_cluster_name`)
- `POSTGRES_FQDN` (from `postgres_fqdn`)

## Step 5: Build and Push Images

1. Go to **Actions** → **Build and Push Docker Images**
2. Click **Run workflow**
3. Select `both` for image
4. Click **Run workflow**

This builds and pushes both backend and frontend images to ACR.

## Step 6: Deploy Application

1. Go to **Actions** → **Deploy to Kubernetes**
2. Click **Run workflow**
3. Options:
   - Run migrations: `true` (first time)
   - Image tag: `latest`
4. Click **Run workflow**

## Step 7: Verify Deployment

```bash
# Get AKS credentials
az aks get-credentials \
  --resource-group <resource-group> \
  --name <aks-cluster-name>

# Check pods
kubectl get pods -n notes-app

# Get frontend URL
kubectl get service notes-frontend -n notes-app
```

## Automated Workflow (After Setup)

Once set up, the workflows run automatically:

1. **Push to main**:
   - Code changes → Images built → App deployed
   - Terraform changes → Infrastructure updated

2. **Create PR**:
   - CI checks run
   - Terraform plan created
   - Images built for testing

## Troubleshooting

### "Secret not found" errors

- Verify all secrets are added
- Check secret names match exactly
- Ensure secrets are in the correct repository

### "Authentication failed" errors

- Verify `AZURE_CREDENTIALS` is valid JSON
- Check service principal permissions
- Ensure subscription ID is correct

### "Image pull failed" errors

- Verify `ACR_NAME` secret is set
- Check ACR exists: `az acr list`
- Ensure AKS has ACR access

### Deployment fails

- Check all deployment secrets are set
- Verify AKS cluster exists and is accessible
- Review workflow logs for specific errors

## Next Steps

- Set up branch protection rules
- Configure environment protection
- Add notification webhooks
- Set up monitoring and alerts

