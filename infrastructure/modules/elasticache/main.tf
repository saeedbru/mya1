locals {
  tags = merge(
    {
      Name        = "a1-${var.environment}-redis"
      Environment = var.environment
      Terraform   = "true"
    },
    var.tags
  )
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "a1-${var.environment}-cache-subnet"
  subnet_ids = var.private_subnet_ids

  tags = local.tags
}

resource "aws_cloudwatch_log_group" "redis" {
  count = var.create_redis_log_group ? 1 : 0

  name              = "/aws/elasticache/a1-${var.environment}-redis"
  retention_in_days = 30

  tags = local.tags
}

resource "aws_security_group" "redis" {
  name_prefix = "a1-${var.environment}-redis-"
  description = "Security group for ElastiCache Redis"
  vpc_id      = var.vpc_id

  dynamic "ingress" {
    for_each = var.allowed_security_group_ids
    content {
      from_port       = 6379
      to_port         = 6379
      protocol        = "tcp"
      security_groups = [ingress.value]
    }
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(local.tags, {
    Name = "a1-${var.environment}-redis-sg"
  })
}

resource "aws_elasticache_replication_group" "main" {
  replication_group_id         = "a1-${var.environment}-redis"
  description                  = "Redis cluster for A1 Platform"
  engine                       = "redis"
  engine_version               = "7.1"
  node_type                    = var.redis_node_type
  number_cache_clusters        = var.redis_cluster_size
  parameter_group_name         = "default.redis7"
  port                         = 6379

  subnet_group_name  = aws_elasticache_subnet_group.main.name
  security_group_ids = [aws_security_group.redis.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true

  auto_minor_version_upgrade = true
  multi_az_enabled          = var.environment != "development"

  dynamic "log_delivery_configuration" {
    for_each = var.create_redis_log_group ? [1] : []
    content {
      destination      = aws_cloudwatch_log_group.redis[0].name
      destination_type = "cloudwatch-logs"
      log_format       = "text"
      log_type         = "slow-log"
    }
  }

  tags = local.tags
}
