variable "environment" {
  description = "Environment name"
  type        = string
}

variable "jwt_secret" {
  description = "JWT secret"
  type        = string
  sensitive   = true
}

variable "mfa_secret" {
  description = "MFA secret"
  type        = string
  sensitive   = true
}

variable "email_api_key" {
  description = "Email API key"
  type        = string
  sensitive   = true
  default     = ""
}

variable "sms_api_key" {
  description = "SMS API key"
  type        = string
  sensitive   = true
  default     = ""
}

variable "cors_origin" {
  description = "CORS origin"
  type        = string
  default     = ""
}

variable "s3_bucket" {
  description = "S3 bucket name for uploads"
  type        = string
  default     = ""
}

variable "enable_rotation" {
  description = "Enable automatic secret rotation"
  type        = bool
  default     = false
}

variable "rotation_lambda_arn" {
  description = "ARN of the Lambda function for secret rotation"
  type        = string
  default     = ""
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
