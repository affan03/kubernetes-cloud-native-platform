# Terraform Configuration for Notes App on Azure

This directory contains Terraform configurations to deploy the Notes application on Azure using:
- **Azure Kubernetes Service (AKS)** for container orchestration
- **Azure Database for PostgreSQL Flexible Server** for the database
- **Azure Container Registry (ACR)** for storing Docker images

## Prerequisites

1. **Azure CLI** installed and configured
   ```bash
   az login
   az account set --subscription "your-subscription-id"
   ```

2. **Terraform** installed (>= 1.0)
   ```bash
   terraform version
   ```

3. **kubectl** installed (for Kubernetes management)
   ```bash
   kubectl version --client
   ```

4. **Docker** installed (for building and pushing images)

## Quick Start

### 1. Configure Variables

Copy the example variables file and fill in your values:

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` with your values:
- PostgreSQL admin username and password
- Resource names
- Region/location
- Node count and VM sizes

### 2. Initialize Terraform

```bash
terraform init
```

### 3. Review the Plan

```bash
terraform plan
```

### 4. Apply the Configuration

```bash
terraform apply
```

This will create:
- Resource Group
- Virtual Network and Subnets
- Azure Database for PostgreSQL Flexible Server
- Azure Container Registry
- AKS Cluster
- All necessary networking and security components

### 5. Get AKS Credentials

```bash
az aks get-credentials --resource-group notes-app-rg-dev --name notes-aks-dev
```

Verify connection:
```bash
kubectl get nodes
```

## Building and Pushing Docker Images

### 1. Login to Azure Container Registry

```bash
# Get ACR login server from outputs
ACR_NAME=$(terraform output -raw acr_login_server | cut -d'.' -f1)

# Login to ACR
az acr login --name $ACR_NAME
```

### 2. Build and Push Backend Image

```bash
cd ../backend
docker build -t $ACR_NAME.azurecr.io/notes-backend:latest .
docker push $ACR_NAME.azurecr.io/notes-backend:latest
```

### 3. Build and Push Frontend Image

```bash
cd ../frontend
docker build -t $ACR_NAME.azurecr.io/notes-frontend:latest .
docker push $ACR_NAME.azurecr.io/notes-frontend:latest
```

## Deploying to Kubernetes

### 1. Create Namespace

```bash
kubectl apply -f k8s/namespace.yaml
```

### 2. Create PostgreSQL Secret

Update `k8s/postgres-secret.yaml.template` with your PostgreSQL credentials:

```bash
# Get PostgreSQL FQDN from Terraform outputs
POSTGRES_FQDN=$(terraform output -raw postgres_fqdn)

# Create secret (replace values)
cat > k8s/postgres-secret.yaml <<EOF
apiVersion: v1
kind: Secret
metadata:
  name: postgres-secret
  namespace: notes-app
type: Opaque
stringData:
  DB_HOST: "$POSTGRES_FQDN"
  DB_PORT: "5432"
  DB_NAME: "notes_db"
  DB_USER: "your-postgres-username"
  DB_PASSWORD: "your-postgres-password"
  JWT_SECRET: "$(openssl rand -base64 32)"
EOF

kubectl apply -f k8s/postgres-secret.yaml
```

### 3. Update Deployment Files

Replace placeholders in deployment files:

```bash
ACR_SERVER=$(terraform output -raw acr_login_server)

# Update backend deployment
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_SERVER|g" k8s/backend-deployment.yaml
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_SERVER|g" k8s/frontend-deployment.yaml
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_SERVER|g" k8s/job-migrate.yaml
```

### 4. Run Database Migrations

```bash
kubectl apply -f k8s/job-migrate.yaml

# Check migration status
kubectl get jobs -n notes-app
kubectl logs -n notes-app job/db-migrate
```

### 5. Deploy Backend

```bash
kubectl apply -f k8s/backend-deployment.yaml

# Check deployment status
kubectl get deployments -n notes-app
kubectl get pods -n notes-app
```

### 6. Deploy Frontend

```bash
kubectl apply -f k8s/frontend-deployment.yaml

# Get external IP
kubectl get service notes-frontend -n notes-app
```

### 7. (Optional) Configure Ingress

If you have a domain and want to use HTTPS:

1. Install NGINX Ingress Controller:
```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.8.1/deploy/static/provider/cloud/deploy.yaml
```

2. Install cert-manager for SSL certificates:
```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml
```

3. Update `k8s/ingress.yaml` with your domain
4. Apply ingress:
```bash
kubectl apply -f k8s/ingress.yaml
```

## Accessing the Application

### Get Frontend Service IP

```bash
kubectl get service notes-frontend -n notes-app
```

The `EXTERNAL-IP` will be available after a few minutes. Access the application at:
```
http://<EXTERNAL-IP>
```

## Monitoring and Logs

### View Pod Logs

```bash
# Backend logs
kubectl logs -n notes-app -l app=notes-backend --tail=100

# Frontend logs
kubectl logs -n notes-app -l app=notes-frontend --tail=100
```

### View Pod Status

```bash
kubectl get pods -n notes-app
kubectl describe pod <pod-name> -n notes-app
```

### Access Kubernetes Dashboard (Optional)

```bash
az aks browse --resource-group notes-app-rg-dev --name notes-aks-dev
```

## Scaling

### Scale AKS Node Pool

```bash
az aks scale --resource-group notes-app-rg-dev --name notes-aks-dev --node-count 3
```

### Scale Application Replicas

```bash
kubectl scale deployment notes-backend --replicas=3 -n notes-app
kubectl scale deployment notes-frontend --replicas=3 -n notes-app
```

## Updating the Application

### 1. Build New Images

```bash
# Build and push new images with version tags
docker build -t $ACR_NAME.azurecr.io/notes-backend:v1.1.0 ../backend
docker push $ACR_NAME.azurecr.io/notes-backend:v1.1.0
```

### 2. Update Deployment

```bash
kubectl set image deployment/notes-backend backend=$ACR_NAME.azurecr.io/notes-backend:v1.1.0 -n notes-app
kubectl rollout status deployment/notes-backend -n notes-app
```

## Troubleshooting

### Database Connection Issues

1. Check PostgreSQL is accessible:
```bash
# Get PostgreSQL FQDN
terraform output postgres_fqdn

# Test connection from a pod
kubectl run -it --rm debug --image=postgres:15 --restart=Never -- psql -h <postgres-fqdn> -U <username> -d notes_db
```

2. Verify firewall rules allow AKS subnet access

### Pod Not Starting

```bash
# Check pod events
kubectl describe pod <pod-name> -n notes-app

# Check pod logs
kubectl logs <pod-name> -n notes-app
```

### Image Pull Errors

Ensure AKS has access to ACR:
```bash
# Attach ACR to AKS
az aks update -n notes-aks-dev -g notes-app-rg-dev --attach-acr $ACR_NAME
```

## Cleanup

### Delete Kubernetes Resources

```bash
kubectl delete namespace notes-app
```

### Destroy Terraform Resources

```bash
terraform destroy
```

**Warning:** This will delete all resources including the database and all data!

## Cost Optimization

- Use `B_Standard_B1ms` for PostgreSQL in dev environments
- Use `Standard_B2s` for AKS nodes in dev
- Enable auto-scaling for production
- Use Azure Reserved Instances for production workloads
- Monitor costs in Azure Cost Management

## Security Best Practices

1. **Secrets Management**: Use Azure Key Vault for sensitive data
2. **Network Security**: Use private endpoints for PostgreSQL
3. **RBAC**: Enable Azure RBAC for AKS
4. **Pod Security**: Use Pod Security Standards
5. **Image Scanning**: Enable ACR image scanning
6. **TLS**: Always use HTTPS in production

## Additional Resources

- [Azure Kubernetes Service Documentation](https://docs.microsoft.com/azure/aks/)
- [Azure Database for PostgreSQL Documentation](https://docs.microsoft.com/azure/postgresql/)
- [Terraform Azure Provider Documentation](https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs)

