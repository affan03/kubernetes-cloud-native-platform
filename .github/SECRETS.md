# Required GitHub Secrets

This document lists all the GitHub Secrets you need to configure in your repository settings for the CI/CD workflows to work.

## How to Add Secrets

1. Go to your GitHub repository
2. Navigate to **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret**
4. Add each secret listed below

## Required Secrets

### Azure Credentials

**`AZURE_CREDENTIALS`** (Required)
- Description: Service Principal credentials for Azure authentication
- Format: JSON
- How to create:
  ```bash
  az ad sp create-for-rbac --name "github-actions-sp" \
    --role contributor \
    --scopes /subscriptions/{subscription-id} \
    --sdk-auth
  ```
- Example:
  ```json
  {
    "clientId": "xxx",
    "clientSecret": "xxx",
    "subscriptionId": "xxx",
    "tenantId": "xxx"
  }
  ```

### PostgreSQL Database

**`POSTGRES_ADMIN_USERNAME`** (Required)
- Description: PostgreSQL administrator username
- Example: `postgresadmin`

**`POSTGRES_ADMIN_PASSWORD`** (Required)
- Description: PostgreSQL administrator password
- Example: `YourSecurePassword123!@#`
- Note: Use a strong password

**`POSTGRES_FQDN`** (Required for deployment)
- Description: PostgreSQL fully qualified domain name
- Example: `notes-postgres-dev-abc123.postgres.database.azure.com`
- Note: Get this from Terraform outputs after first deployment

### Azure Container Registry

**`ACR_NAME`** (Required)
- Description: Azure Container Registry login server URL
- Example: `notesacr123.azurecr.io`
- Note: Get this from Terraform outputs after first deployment

### Azure Kubernetes Service

**`AKS_RESOURCE_GROUP`** (Required for deployment)
- Description: Resource group name where AKS is deployed
- Example: `notes-app-rg-dev`
- Note: Get this from Terraform outputs

**`AKS_CLUSTER_NAME`** (Required for deployment)
- Description: AKS cluster name
- Example: `notes-aks-dev`
- Note: Get this from Terraform outputs

### Application Secrets

**`JWT_SECRET`** (Required for deployment)
- Description: Secret key for JWT token signing
- How to generate:
  ```bash
  openssl rand -base64 32
  ```
- Example: `aBc123XyZ456...` (32+ character random string)

## Optional Secrets

### GitHub Token (for PR comments)

**`GITHUB_TOKEN`** (Optional)
- Description: Automatically provided by GitHub Actions
- Used for: Commenting on PRs with Terraform plan output
- Note: Usually doesn't need to be set manually

## Initial Setup Workflow

### Step 1: Create Azure Service Principal

```bash
# Login to Azure
az login

# Set your subscription
az account set --subscription "your-subscription-id"

# Create service principal
az ad sp create-for-rbac --name "github-actions-notes-app" \
  --role contributor \
  --scopes /subscriptions/$(az account show --query id -o tsv) \
  --sdk-auth > azure-credentials.json
```

Copy the contents of `azure-credentials.json` to the `AZURE_CREDENTIALS` secret.

### Step 2: Deploy Infrastructure First

Before setting up deployment secrets, you need to deploy the infrastructure:

1. Manually run Terraform apply (or use workflow_dispatch)
2. Get outputs:
   ```bash
   terraform output
   ```
3. Add the following secrets from outputs:
   - `ACR_NAME` - from `acr_login_server` output
   - `AKS_RESOURCE_GROUP` - from `resource_group_name` output
   - `AKS_CLUSTER_NAME` - from `aks_cluster_name` output
   - `POSTGRES_FQDN` - from `postgres_fqdn` output

### Step 3: Generate JWT Secret

```bash
openssl rand -base64 32
```

Add this to `JWT_SECRET` secret.

## Verification

After adding all secrets, you can verify by:

1. Running the Terraform workflow manually (workflow_dispatch)
2. Checking workflow logs for authentication errors
3. Verifying deployments succeed

## Security Best Practices

1. **Never commit secrets** to the repository
2. **Rotate secrets regularly** (especially passwords and JWT secrets)
3. **Use least privilege** for service principals
4. **Enable secret scanning** in GitHub
5. **Use environment-specific secrets** for different environments
6. **Review secret access logs** regularly

## Troubleshooting

### Authentication Errors

If you see authentication errors:
- Verify `AZURE_CREDENTIALS` is valid JSON
- Check service principal has correct permissions
- Ensure subscription ID matches

### Missing Secrets Errors

If workflows fail with "secret not found":
- Verify all required secrets are added
- Check secret names match exactly (case-sensitive)
- Ensure secrets are added to the correct repository/environment

### Deployment Failures

If deployments fail:
- Verify `POSTGRES_FQDN` is correct
- Check `ACR_NAME` includes full URL (e.g., `registry.azurecr.io`)
- Ensure AKS cluster exists and is accessible

