# Quick Start Guide - Deploy Notes App to Azure

This is a simplified guide to get your Notes application running on Azure AKS.

## Prerequisites Checklist

- [ ] Azure account with active subscription
- [ ] Azure CLI installed (`az --version`)
- [ ] Terraform installed (`terraform version`)
- [ ] kubectl installed (`kubectl version --client`)
- [ ] Docker installed (`docker --version`)

## Step 1: Login to Azure

```bash
az login
az account set --subscription "your-subscription-id"
```

## Step 2: Configure Terraform

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` and set:
- `postgres_admin_username` - Choose a username
- `postgres_admin_password` - Choose a strong password (save this!)
- `location` - Your preferred Azure region

## Step 3: Deploy Infrastructure

```bash
terraform init
terraform plan
terraform apply
```

Type `yes` when prompted. This will take 10-15 minutes.

## Step 4: Get AKS Credentials

```bash
RESOURCE_GROUP=$(terraform output -raw resource_group_name)
AKS_NAME=$(terraform output -raw aks_cluster_name)
az aks get-credentials --resource-group $RESOURCE_GROUP --name $AKS_NAME
```

## Step 5: Build and Push Images

```bash
# Get ACR name
ACR_NAME=$(terraform output -raw acr_login_server | cut -d'.' -f1)

# Login to ACR
az acr login --name $ACR_NAME

# Build and push backend
cd ../backend
docker build -t $ACR_NAME.azurecr.io/notes-backend:latest .
docker push $ACR_NAME.azurecr.io/notes-backend:latest

# Build and push frontend
cd ../frontend
docker build -t $ACR_NAME.azurecr.io/notes-frontend:latest .
docker push $ACR_NAME.azurecr.io/notes-frontend:latest
```

## Step 6: Create Kubernetes Secrets

```bash
cd ../terraform

# Get PostgreSQL details
POSTGRES_FQDN=$(terraform output -raw postgres_fqdn)
POSTGRES_USER=$(grep postgres_admin_username terraform.tfvars | cut -d'"' -f2)
read -sp "Enter PostgreSQL password: " POSTGRES_PASS
echo ""

# Generate JWT secret
JWT_SECRET=$(openssl rand -base64 32)

# Create secret
kubectl create namespace notes-app
kubectl create secret generic postgres-secret \
  --from-literal=DB_HOST="$POSTGRES_FQDN" \
  --from-literal=DB_PORT="5432" \
  --from-literal=DB_NAME="notes_db" \
  --from-literal=DB_USER="$POSTGRES_USER" \
  --from-literal=DB_PASSWORD="$POSTGRES_PASS" \
  --from-literal=JWT_SECRET="$JWT_SECRET" \
  -n notes-app
```

## Step 7: Update and Deploy Kubernetes Manifests

```bash
# Update ACR server in manifests
ACR_SERVER=$(terraform output -raw acr_login_server)
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_SERVER|g" k8s/*.yaml

# Apply namespace
kubectl apply -f k8s/namespace.yaml

# Run database migrations
kubectl apply -f k8s/job-migrate.yaml
kubectl wait --for=condition=complete --timeout=300s job/db-migrate -n notes-app
kubectl logs -n notes-app job/db-migrate

# Deploy backend
kubectl apply -f k8s/backend-deployment.yaml

# Deploy frontend
kubectl apply -f k8s/frontend-deployment.yaml
```

## Step 8: Get Application URL

```bash
kubectl get service notes-frontend -n notes-app
```

Wait for the `EXTERNAL-IP` to be assigned (may take 2-5 minutes), then access:
```
http://<EXTERNAL-IP>
```

## Verify Deployment

```bash
# Check all pods are running
kubectl get pods -n notes-app

# Check services
kubectl get services -n notes-app

# View backend logs
kubectl logs -n notes-app -l app=notes-backend --tail=50

# View frontend logs
kubectl logs -n notes-app -l app=notes-frontend --tail=50
```

## Troubleshooting

### Pods not starting
```bash
kubectl describe pod <pod-name> -n notes-app
kubectl logs <pod-name> -n notes-app
```

### Database connection issues
```bash
# Check PostgreSQL is accessible
kubectl run -it --rm debug --image=postgres:15 --restart=Never -- \
  psql -h $POSTGRES_FQDN -U $POSTGRES_USER -d notes_db
```

### Image pull errors
```bash
# Attach ACR to AKS
az aks update -n $AKS_NAME -g $RESOURCE_GROUP --attach-acr $ACR_NAME
```

## Cleanup

To delete everything:
```bash
kubectl delete namespace notes-app
terraform destroy
```

## Next Steps

- Set up custom domain with Ingress
- Configure SSL/TLS certificates
- Set up monitoring and logging
- Configure auto-scaling
- Set up CI/CD pipeline

