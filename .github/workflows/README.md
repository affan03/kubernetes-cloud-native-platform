# GitHub Actions Workflows

This directory contains CI/CD workflows for automated infrastructure and application deployment.

## Workflow Overview

### 1. **CI Workflow** (`ci.yml`)
- **Triggers**: Pull requests and pushes to main/develop
- **Purpose**: Code quality checks
- **Jobs**:
  - Lint backend code
  - Lint frontend code
  - Validate Terraform configuration
  - Security scanning

### 2. **Terraform Workflow** (`terraform.yml`)
- **Triggers**: 
  - Changes to `terraform/` directory
  - Manual dispatch (plan/apply/destroy)
- **Purpose**: Infrastructure as Code deployment
- **Jobs**:
  - **Plan**: On PRs, creates plan and comments on PR
  - **Apply**: On main branch, applies infrastructure changes
  - **Destroy**: Manual workflow to destroy infrastructure

### 3. **Build and Push Workflow** (`build-push.yml`)
- **Triggers**: 
  - Changes to `backend/` or `frontend/` directories
  - Manual dispatch
- **Purpose**: Build and push Docker images to ACR
- **Jobs**:
  - Build backend image
  - Build frontend image
  - Multi-tagging (branch, PR, SHA, latest)

### 4. **Deploy Workflow** (`deploy.yml`)
- **Triggers**: 
  - Changes to `terraform/k8s/` on main branch
  - Manual dispatch
- **Purpose**: Deploy application to AKS
- **Jobs**:
  - Run database migrations
  - Deploy backend
  - Deploy frontend
  - Health checks

## Workflow Flow

```
┌─────────────┐
│   Code Push │
└──────┬──────┘
       │
       ├───► CI Workflow (Lint/Test)
       │
       ├───► Terraform Workflow (if terraform/ changed)
       │     └───► Plan (PR) or Apply (main)
       │
       ├───► Build-Push Workflow (if code changed)
       │     └───► Build & Push Images to ACR
       │
       └───► Deploy Workflow (if k8s/ changed or manual)
             └───► Deploy to AKS
```

## Usage

### Automatic Deployment

1. **Push to main branch**:
   - Terraform changes → Infrastructure updated
   - Code changes → Images built and pushed
   - K8s manifest changes → Application deployed

2. **Create Pull Request**:
   - CI checks run
   - Terraform plan created and commented on PR
   - Images built for testing

### Manual Deployment

1. **Deploy Infrastructure**:
   - Go to Actions → Terraform Infrastructure
   - Click "Run workflow"
   - Select action: `apply`

2. **Build Images**:
   - Go to Actions → Build and Push Docker Images
   - Click "Run workflow"
   - Select image: `both`, `backend`, or `frontend`

3. **Deploy Application**:
   - Go to Actions → Deploy to Kubernetes
   - Click "Run workflow"
   - Configure options:
     - Run migrations: true/false
     - Image tag: `latest` or specific tag

## Required Secrets

See [SECRETS.md](../.github/SECRETS.md) for complete list of required GitHub secrets.

## Environment Protection

The `production` environment is used for:
- Terraform apply
- Application deployment

You can configure:
- Required reviewers
- Deployment branches
- Wait timers

Go to: **Settings** → **Environments** → **production**

## Workflow Status Badges

Add to your README:

```markdown
![Terraform](https://github.com/your-org/your-repo/workflows/Terraform%20Infrastructure/badge.svg)
![Build](https://github.com/your-org/your-repo/workflows/Build%20and%20Push%20Docker%20Images/badge.svg)
![Deploy](https://github.com/your-org/your-repo/workflows/Deploy%20to%20Kubernetes/badge.svg)
```

## Troubleshooting

### Workflow Fails on Authentication

- Verify `AZURE_CREDENTIALS` secret is set correctly
- Check service principal has required permissions

### Images Not Building

- Verify `ACR_NAME` secret is set
- Check ACR exists and is accessible
- Ensure Azure login step succeeds

### Deployment Fails

- Verify all deployment secrets are set (see SECRETS.md)
- Check AKS cluster is accessible
- Review deployment logs in workflow output

### Terraform Plan Shows Changes When None Expected

- Check if variables changed
- Verify backend state is up to date
- Review plan output in PR comments

## Best Practices

1. **Always review Terraform plans** before applying
2. **Use feature branches** for development
3. **Tag releases** for production deployments
4. **Monitor workflow runs** for failures
5. **Keep secrets updated** and rotated regularly
6. **Use environment protection** for production

## Customization

### Change Trigger Paths

Edit the `paths:` section in workflow files:

```yaml
paths:
  - 'backend/**'  # Triggers on backend changes
  - 'terraform/**'  # Triggers on terraform changes
```

### Add Notifications

Add notification steps:

```yaml
- name: Notify on failure
  if: failure()
  uses: 8398a7/action-slack@v3
  with:
    status: ${{ job.status }}
    text: 'Deployment failed!'
```

### Add Approval Gates

Configure environment protection rules in GitHub repository settings.

