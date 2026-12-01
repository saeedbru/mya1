variable "environment" {
  description = "Environment name"
  type        = string
}

variable "alert_email" {
  description = "Email address for alerts"
  type        = string
  default     = ""
}

variable "ecs_log_group_name" {
  description = "ECS log group name"
  type        = string
  default     = "/ecs/a1"
}

variable "enable_container_insights" {
  description = "Enable container insights"
  type        = bool
  default     = true
}

variable "alb_arn_suffix" {
  description = "ALB ARN suffix for alarm dimensions"
  type        = string
  default     = ""
}

variable "create_dashboard_alarms" {
  description = "Create standard alarms"
  type        = bool
  default     = true
}

variable "error_rate_threshold" {
  description = "Error rate threshold for alarm"
  type        = number
  default     = 10
}

variable "latency_threshold" {
  description = "Latency threshold in seconds for alarm"
  type        = number
  default     = 2
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
