variable "environment" {
  description = "Environment name"
  type        = string
}

variable "upload_bucket_name" {
  description = "Name of the uploads bucket"
  type        = string
  default     = ""
}

variable "enable_versioning" {
  description = "Enable versioning on uploads bucket"
  type        = bool
  default     = true
}

variable "enable_encryption" {
  description = "Enable server-side encryption"
  type        = bool
  default     = true
}

variable "kms_key_arn" {
  description = "ARN of the KMS key for encryption"
  type        = string
  default     = ""
}

variable "block_public_access" {
  description = "Block public access to buckets"
  type        = bool
  default     = true
}

variable "create_cloudfront_oac" {
  description = "Create CloudFront Origin Access Control"
  type        = bool
  default     = true
}

variable "create_cloudfront_distribution" {
  description = "Create CloudFront distribution"
  type        = bool
  default     = true
}

variable "cloudfront_price_class" {
  description = "CloudFront price class"
  type        = string
  default     = "PriceClass_100"
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
