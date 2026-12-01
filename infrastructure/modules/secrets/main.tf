locals {
  tags = merge(
    {
      Name        = "a1-${var.environment}-app-secrets"
      Environment = var.environment
      Terraform   = "true"
    },
    var.tags
  )
}

resource "random_string" "jwt_secret" {
  length  = 64
  special = false
}

resource "random_string" "mfa_secret" {
  length  = 32
  special = false
}

resource "aws_secretsmanager_secret" "app_secrets" {
  name = "a1-${var.environment}/app/secrets"

  tags = merge(local.tags, {
    Name = "a1-${var.environment}-app-secrets"
  })
}

resource "aws_secretsmanager_secret_version" "app_secrets" {
  secret_id     = aws_secretsmanager_secret.app_secrets.id
  secret_string = jsonencode({
    JWT_SECRET              = var.jwt_secret != "" ? var.jwt_secret : random_string.jwt_secret.result
    MFA_SECRET              = var.mfa_secret != "" ? var.mfa_secret : random_string.mfa_secret.result
    EMAIL_API_KEY           = var.email_api_key
    SMS_API_KEY             = var.sms_api_key
    S3_BUCKET               = var.s3_bucket
    CORS_ORIGIN             = var.cors_origin
  })
}

resource "aws_secretsmanager_secret_rotation" "app_secrets" {
  count           = var.enable_rotation && var.rotation_lambda_arn != "" ? 1 : 0
  secret_id       = aws_secretsmanager_secret.app_secrets.id
  rotation_lambda_arn = var.rotation_lambda_arn

  rotation_rules {
    automatically_after_days = 30
  }
}
