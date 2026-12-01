terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }
}

locals {
  module_path = "${path.module}/../../modules"
}

module "vpc" {
  source             = "${local.module_path}/vpc"
  environment        = var.environment
  vpc_cidr           = "10.1.0.0/16"
  availability_zones = ["us-east-1a", "us-east-1b", "us-east-1c"]
  enable_nat_gateway = true
  single_nat_gateway = true
  tags = {
    Project = "a1-platform"
  }
}

module "iam_ecs_task_execution" {
  source              = "${local.module_path}/iam"
  environment         = var.environment
  iam_role_name       = "a1-ecs-task-execution-${var.environment}"
  iam_role_description = "ECS Task Execution Role for A1 Platform"
  assume_role_policy  = data.aws_iam_policy_document.ecs_task_execution_assume_role.json
  policy_arns = [
    "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
  ]

  inline_policies = {
    ecs_task_execution = jsonencode({
      Version = "2012-10-17"
      Statement = [
        {
          Effect = "Allow"
          Action = [
            "ecr:GetAuthorizationToken",
            "ecr:BatchCheckLayerAvailability",
            "ecr:GetDownloadUrlForLayer",
            "ecr:BatchGetImage"
          ]
          Resource = "*"
        },
        {
          Effect = "Allow"
          Action = [
            "logs:CreateLogStream",
            "logs:PutLogEvents"
          ]
          Resource = "*"
        },
        {
          Effect = "Allow"
          Action = [
            "secretsmanager:GetSecretValue"
          ]
          Resource = "*"
        }
      ]
    })
  }
}

data "aws_iam_policy_document" "ecs_task_execution_assume_role" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

module "iam_ecs_task" {
  source              = "${local.module_path}/iam"
  environment         = var.environment
  iam_role_name       = "a1-ecs-task-${var.environment}"
  iam_role_description = "ECS Task Role for A1 Platform"
  assume_role_policy  = data.aws_iam_policy_document.ecs_task_assume_role.json

  inline_policies = {
    ecs_task = jsonencode({
      Version = "2012-10-17"
      Statement = [
        {
          Effect = "Allow"
          Action = [
            "logs:CreateLogStream",
            "logs:PutLogEvents"
          ]
          Resource = "*"
        }
      ]
    })
  }
}

data "aws_iam_policy_document" "ecs_task_assume_role" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

module "rds" {
  source                    = "${local.module_path}/rds"
  environment               = var.environment
  vpc_id                    = module.vpc.vpc_id
  private_subnet_ids        = module.vpc.private_subnet_ids
  db_instance_class         = "db.t3.micro"
  db_allocated_storage      = 20
  db_max_allocated_storage  = 100
  db_name                   = "a1platform_staging"
  db_username               = "a1admin"
  backup_retention_period   = 7
  allowed_security_group_ids = [module.security.ecs_tasks_security_group_id]
}

module "elasticache" {
  source                    = "${local.module_path}/elasticache"
  environment               = var.environment
  vpc_id                    = module.vpc.vpc_id
  private_subnet_ids        = module.vpc.private_subnet_ids
  redis_node_type           = "cache.t3.micro"
  redis_cluster_size        = 1
  allowed_security_group_ids = [module.security.ecs_tasks_security_group_id]
}

module "security" {
  source                         = "${local.module_path}/security"
  environment                    = var.environment
  vpc_id                         = module.vpc.vpc_id
  alb_security_group_id          = aws_security_group.alb.id
  ecs_tasks_security_group_id    = aws_security_group.ecs_tasks.id
  rds_security_group_id          = module.rds.db_security_group_id
  redis_security_group_id        = module.elasticache.redis_security_group_id
  create_waf                     = false
  waf_scope                      = "REGIONAL"
  rate_limit_requests            = 2000
}

module "secrets" {
  source      = "${local.module_path}/secrets"
  environment = var.environment
  cors_origin = "https://staging.a1platform.com"
  s3_bucket   = module.s3.uploads_bucket_id
}

module "s3" {
  source                    = "${local.module_path}/s3"
  environment               = var.environment
  enable_versioning         = true
  enable_encryption         = true
  create_cloudfront_oac     = true
  create_cloudfront_distribution = true
}

module "alb" {
  source                     = "${local.module_path}/alb"
  environment                = var.environment
  vpc_id                     = module.vpc.vpc_id
  public_subnet_ids          = module.vpc.public_subnet_ids
  alb_security_group_id      = module.security.alb_security_group_id
  create_https_listener      = false
  enable_deletion_protection = false
}

module "monitoring" {
  source               = "${local.module_path}/monitoring"
  environment          = var.environment
  alert_email          = var.alert_email
  alb_arn_suffix       = element(split("/", module.alb.alb_arn), 1)
  create_dashboard_alarms = true
}
