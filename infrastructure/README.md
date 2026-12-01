# A1 Platform Infrastructure

Terraform-based AWS infrastructure for the A1 Platform microservices architecture.

## Structure

```
infrastructure/
├── modules/                    # Reusable Terraform modules
│   ├── vpc/                   # VPC, subnets, NAT gateways
│   ├── iam/                   # IAM roles and policies
│   ├── rds/                   # RDS PostgreSQL
│   ├── elasticache/           # ElastiCache Redis
│   ├── ecs/                   # ECS Fargate cluster and services
│   ├── alb/                   # Application Load Balancer
│   ├── s3/                    # S3 buckets
│   ├── cloudfront/            # CloudFront CDN
│   ├── security/              # Security groups and WAF
│   ├── monitoring/            # CloudWatch and alarms
│   └── secrets/               # Secrets Manager
├── environments/              # Environment-specific configs
│   ├── production/
│   ├── staging/
│   └── development/
├── .gitignore
└── README.md
```

## Prerequisites

- Terraform >= 1.5.0
- AWS CLI configured with appropriate credentials
- AWS account with billing enabled

## Usage

### Initialize Terraform

```bash
cd infrastructure/environments/production
terraform init
```

### Plan Changes

```bash
terraform plan -var-file="terraform.tfvars"
```

### Apply Changes

```bash
terraform apply -var-file="terraform.tfvars"
```

### Destroy Infrastructure

```bash
terraform destroy -var-file="terraform.tfvars"
```

## State Management

Terraform state is stored in S3 with DynamoDB locking to prevent concurrent modifications.

## Environments

- **production**: Production workload with high availability
- **staging**: Pre-production testing environment
- **development**: Development environment with minimal resources

## Security

- All data encrypted at rest and in transit
- IAM roles with least privilege
- Secrets stored in AWS Secrets Manager
- WAF enabled for production
- Security groups restrict network access
