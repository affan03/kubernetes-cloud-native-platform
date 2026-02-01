#!/bin/bash

set -e

echo "🚀 Starting deployment process..."

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

command -v terraform >/dev/null 2>&1 || { echo "Terraform is required but not installed. Aborting." >&2; exit 1; }
command -v az >/dev/null 2>&1 || { echo "Azure CLI is required but not installed. Aborting." >&2; exit 1; }
command -v kubectl >/dev/null 2>&1 || { echo "kubectl is required but not installed. Aborting." >&2; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "Docker is required but not installed. Aborting." >&2; exit 1; }

echo -e "${GREEN}✓ All prerequisites met${NC}"

# Check if terraform.tfvars exists
if [ ! -f "terraform.tfvars" ]; then
    echo -e "${YELLOW}terraform.tfvars not found. Creating from example...${NC}"
    cp terraform.tfvars.example terraform.tfvars
    echo -e "${YELLOW}Please edit terraform.tfvars with your values before continuing${NC}"
    exit 1
fi

# Initialize Terraform
echo -e "${YELLOW}Initializing Terraform...${NC}"
terraform init

# Plan
echo -e "${YELLOW}Running Terraform plan...${NC}"
terraform plan -out=tfplan

# Ask for confirmation
read -p "Do you want to apply these changes? (yes/no): " -r
if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
    echo "Deployment cancelled."
    exit 1
fi

# Apply
echo -e "${YELLOW}Applying Terraform configuration...${NC}"
terraform apply tfplan
rm -f tfplan

# Get outputs
echo -e "${YELLOW}Getting Terraform outputs...${NC}"
RESOURCE_GROUP=$(terraform output -raw resource_group_name)
AKS_NAME=$(terraform output -raw aks_cluster_name)
ACR_NAME=$(terraform output -raw acr_login_server | cut -d'.' -f1)
POSTGRES_FQDN=$(terraform output -raw postgres_fqdn)

echo -e "${GREEN}✓ Infrastructure created${NC}"

# Get AKS credentials
echo -e "${YELLOW}Configuring kubectl...${NC}"
az aks get-credentials --resource-group "$RESOURCE_GROUP" --name "$AKS_NAME" --overwrite-existing

# Login to ACR
echo -e "${YELLOW}Logging into Azure Container Registry...${NC}"
az acr login --name "$ACR_NAME"

# Build and push images
echo -e "${YELLOW}Building and pushing Docker images...${NC}"

echo "Building backend..."
cd ../backend
docker build -t "$ACR_NAME.azurecr.io/notes-backend:latest" .
docker push "$ACR_NAME.azurecr.io/notes-backend:latest"

echo "Building frontend..."
cd ../frontend
docker build -t "$ACR_NAME.azurecr.io/notes-frontend:latest" .
docker push "$ACR_NAME.azurecr.io/notes-frontend:latest"

cd ../terraform

echo -e "${GREEN}✓ Images built and pushed${NC}"

# Create namespace
echo -e "${YELLOW}Creating Kubernetes namespace...${NC}"
kubectl apply -f k8s/namespace.yaml

# Create secret
echo -e "${YELLOW}Creating PostgreSQL secret...${NC}"
read -sp "Enter PostgreSQL admin password: " POSTGRES_PASSWORD
echo ""
read -p "Enter PostgreSQL admin username (default: from tfvars): " POSTGRES_USERNAME
POSTGRES_USERNAME=${POSTGRES_USERNAME:-$(grep postgres_admin_username terraform.tfvars | cut -d'"' -f2)}

read -sp "Enter JWT secret (or press Enter to generate): " JWT_SECRET
if [ -z "$JWT_SECRET" ]; then
    JWT_SECRET=$(openssl rand -base64 32)
fi
echo ""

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
  DB_USER: "$POSTGRES_USERNAME"
  DB_PASSWORD: "$POSTGRES_PASSWORD"
  JWT_SECRET: "$JWT_SECRET"
EOF

kubectl apply -f k8s/postgres-secret.yaml

# Update deployment files with ACR server
echo -e "${YELLOW}Updating deployment files...${NC}"
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_NAME.azurecr.io|g" k8s/backend-deployment.yaml
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_NAME.azurecr.io|g" k8s/frontend-deployment.yaml
sed -i.bak "s|REPLACE_WITH_ACR_LOGIN_SERVER|$ACR_NAME.azurecr.io|g" k8s/job-migrate.yaml

# Run migrations
echo -e "${YELLOW}Running database migrations...${NC}"
kubectl apply -f k8s/job-migrate.yaml
echo "Waiting for migration to complete..."
kubectl wait --for=condition=complete --timeout=300s job/db-migrate -n notes-app || true
kubectl logs -n notes-app job/db-migrate

# Deploy backend
echo -e "${YELLOW}Deploying backend...${NC}"
kubectl apply -f k8s/backend-deployment.yaml
kubectl rollout status deployment/notes-backend -n notes-app

# Deploy frontend
echo -e "${YELLOW}Deploying frontend...${NC}"
kubectl apply -f k8s/frontend-deployment.yaml
kubectl rollout status deployment/notes-frontend -n notes-app

# Get service IP
echo -e "${GREEN}✓ Deployment complete!${NC}"
echo ""
echo "Getting service information..."
kubectl get service notes-frontend -n notes-app

echo ""
echo -e "${GREEN}🎉 Deployment successful!${NC}"
echo ""
echo "Next steps:"
echo "1. Wait for the LoadBalancer to get an external IP (may take a few minutes)"
echo "2. Access the application at: http://<EXTERNAL-IP>"
echo "3. Check pod status: kubectl get pods -n notes-app"
echo "4. View logs: kubectl logs -n notes-app -l app=notes-backend"

