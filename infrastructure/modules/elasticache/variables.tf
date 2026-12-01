variable "environment" {
  description = "Environment name"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID"
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for ElastiCache subnet group"
  type        = list(string)
}

variable "redis_node_type" {
  description = "ElastiCache Redis node type"
  type        = string
  default     = "cache.t3.micro"
}

variable "redis_cluster_size" {
  description = "Number of cache nodes"
  type        = number
  default     = 1
}

variable "allowed_security_group_ids" {
  description = "Security groups allowed to access Redis"
  type        = list(string)
  default     = []
}

variable "create_redis_log_group" {
  description = "Create CloudWatch log group for Redis"
  type        = bool
  default     = true
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
