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
  vpc_cidr           = var.vpc_cidr
  availability_zones = var.availability_zones
  enable_nat_gateway = true
  single_nat_gateway = false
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
        },
        {
          Effect = "Allow"
          Action = [
            "s3:GetObject",
            "s3:PutObject"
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
  db_instance_class         = var.db_instance_class
  db_allocated_storage      = var.db_allocated_storage
  db_max_allocated_storage  = var.db_max_allocated_storage
  db_name                   = "a1platform"
  db_username               = "a1admin"
  backup_retention_period   = 30
  allowed_security_group_ids = [module.security.ecs_tasks_security_group_id]
}

module "elasticache" {
  source                    = "${local.module_path}/elasticache"
  environment               = var.environment
  vpc_id                    = module.vpc.vpc_id
  private_subnet_ids        = module.vpc.private_subnet_ids
  redis_node_type           = var.redis_node_type
  redis_cluster_size        = var.redis_cluster_size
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
  create_waf                     = true
  waf_scope                      = "REGIONAL"
  rate_limit_requests            = 2000
}

module "secrets" {
  source       = "${local.module_path}/secrets"
  environment  = var.environment
  jwt_secret   = var.jwt_secret
  mfa_secret   = var.mfa_secret
  cors_origin  = var.cors_origin
  s3_bucket    = module.s3.uploads_bucket_id
}

module "s3" {
  source               = "${local.module_path}/s3"
  environment          = var.environment
  enable_versioning    = true
  enable_encryption    = true
  create_cloudfront_oac = true
  create_cloudfront_distribution = true
}

module "cloudfront" {
  source                       = "${local.module_path}/cloudfront"
  environment                  = var.environment
  uploads_bucket_domain_name   = module.s3.uploads_bucket_domain_name
  uploads_bucket_regional_domain_name = module.s3.uploads_bucket_regional_domain_name
  uploads_bucket_id            = module.s3.uploads_bucket_id
  cloudfront_oac_id            = module.s3.cloudfront_oac_id
  create_cloudfront_oac        = true
  create_cloudfront_distribution = true
  cloudfront_price_class       = "PriceClass_100"
}

module "alb" {
  source                       = "${local.module_path}/alb"
  environment                  = var.environment
  vpc_id                       = module.vpc.vpc_id
  public_subnet_ids            = module.vpc.public_subnet_ids
  alb_security_group_id        = module.security.alb_security_group_id
  create_https_listener        = var.certificate_arn != ""
  certificate_arn              = var.certificate_arn
  enable_deletion_protection   = true
}

module "monitoring" {
  source               = "${local.module_path}/monitoring"
  environment          = var.environment
  alert_email          = var.alert_email
  alb_arn_suffix       = element(split("/", module.alb.alb_arn), 1)
  create_dashboard_alarms = true
}

module "ecs_auth_service" {
  source                        = "${local.module_path}/ecs"
  environment                   = var.environment
  vpc_id                        = module.vpc.vpc_id
  private_subnet_ids            = module.vpc.private_subnet_ids
  public_subnet_ids             = module.vpc.public_subnet_ids
  alb_security_group_id         = module.security.alb_security_group_id
  ecs_tasks_security_group_id   = module.security.ecs_tasks_security_group_id
  ecs_task_execution_role_arn   = module.iam_ecs_task_execution.role_arn
  ecs_task_role_arn             = module.iam_ecs_task.role_arn
  db_endpoint                   = module.rds.db_instance_endpoint
  db_name                       = module.rds.db_name
  db_username                   = "a1admin"
  db_password_secret_arn        = module.rds.db_password_secret_arn
  redis_primary_endpoint        = module.elasticache.redis_primary_endpoint_address
  app_secrets_arn               = module.secrets.app_secrets_arn
  jwt_secret                    = var.jwt_secret
  ecr_repository_url            = var.ecr_repository_url
  container_port                = 3001
  cpu                           = "512"
  memory                        = "512"
  desired_count                 = 2
  health_check_path             = "/health"
  service_name                  = "auth-service"
  container_name                = "auth-service"
  path_pattern                  = "/api/auth/*"
  priority                      = 10
  aws_region                    = var.aws_region
  log_group_name                = module.monitoring.ecs_log_group_name
}

module "ecs_core_api" {
  source                        = "${local.module_path}/ecs"
  environment                   = var.environment
  vpc_id                        = module.vpc.vpc_id
  private_subnet_ids            = module.vpc.private_subnet_ids
  public_subnet_ids             = module.vpc.public_subnet_ids
  alb_security_group_id         = module.security.alb_security_group_id
  ecs_tasks_security_group_id   = module.security.ecs_tasks_security_group_id
  ecs_task_execution_role_arn   = module.iam_ecs_task_execution.role_arn
  ecs_task_role_arn             = module.iam_ecs_task.role_arn
  db_endpoint                   = module.rds.db_instance_endpoint
  db_name                       = module.rds.db_name
  db_username                   = "a1admin"
  db_password_secret_arn        = module.rds.db_password_secret_arn
  redis_primary_endpoint        = module.elasticache.redis_primary_endpoint_address
  app_secrets_arn               = module.secrets.app_secrets_arn
  jwt_secret                    = var.jwt_secret
  ecr_repository_url            = var.ecr_repository_url
  container_port                = 3002
  cpu                           = "768"
  memory                        = "1024"
  desired_count                 = 2
  health_check_path             = "/health"
  service_name                  = "core-api"
  container_name                = "core-api"
  path_pattern                  = "/api/*"
  priority                      = 20
  aws_region                    = var.aws_region
  log_group_name                = module.monitoring.ecs_log_group_name
}

module "ecs_media_service" {
  source                        = "${local.module_path}/ecs"
  environment                   = var.environment
  vpc_id                        = module.vpc.vpc_id
  private_subnet_ids            = module.vpc.private_subnet_ids
  public_subnet_ids             = module.vpc.public_subnet_ids
  alb_security_group_id         = module.security.alb_security_group_id
  ecs_tasks_security_group_id   = module.security.ecs_tasks_security_group_id
  ecs_task_execution_role_arn   = module.iam_ecs_task_execution.role_arn
  ecs_task_role_arn             = module.iam_ecs_task.role_arn
  db_endpoint                   = module.rds.db_instance_endpoint
  db_name                       = module.rds.db_name
  db_username                   = "a1admin"
  db_password_secret_arn        = module.rds.db_password_secret_arn
  redis_primary_endpoint        = module.elasticache.redis_primary_endpoint_address
  app_secrets_arn               = module.secrets.app_secrets_arn
  jwt_secret                    = var.jwt_secret
  ecr_repository_url            = var.ecr_repository_url
  container_port                = 3003
  cpu                           = "1024"
  memory                        = "1024"
  desired_count                 = 1
  health_check_path             = "/health"
  service_name                  = "media-service"
  container_name                = "media-service"
  path_pattern                  = "/api/media/*"
  priority                      = 30
  aws_region                    = var.aws_region
  log_group_name                = module.monitoring.ecs_log_group_name
}
