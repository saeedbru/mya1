variable "environment" {
  description = "Environment name"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID"
  type        = string
}

variable "alb_security_group_id" {
  description = "Security group ID for the ALB"
  type        = string
}

variable "ecs_tasks_security_group_id" {
  description = "Security group ID for ECS tasks"
  type        = string
}

variable "rds_security_group_id" {
  description = "Security group ID for RDS"
  type        = string
}

variable "redis_security_group_id" {
  description = "Security group ID for Redis"
  type        = string
}

variable "ecs_task_port_range" {
  description = "Port range for ECS tasks"
  type        = string
  default     = "3000-3005"
}

variable "db_port" {
  description = "Database port"
  type        = number
  default     = 5432
}

variable "create_waf" {
  description = "Create WAF Web ACL"
  type        = bool
  default     = false
}

variable "waf_scope" {
  description = "WAF scope (REGIONAL or CLOUDFRONT)"
  type        = string
  default     = "REGIONAL"
}

variable "rate_limit_requests" {
  description = "Rate limit requests per 5 minutes per IP"
  type        = number
  default     = 2000
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
