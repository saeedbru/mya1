variable "environment" {
  description = "Environment name"
  type        = string
}

variable "iam_role_name" {
  description = "Name of the IAM role"
  type        = string
}

variable "iam_role_description" {
  description = "Description of the IAM role"
  type        = string
  default     = "IAM role for A1 Platform"
}

variable "assume_role_policy" {
  description = "IAM assume role policy JSON"
  type        = string
}

variable "policy_arns" {
  description = "List of policy ARNs to attach to the role"
  type        = list(string)
  default     = []
}

variable "inline_policies" {
  description = "Map of inline policy names to policy JSON"
  type        = map(string)
  default     = {}
}

variable "tags" {
  description = "Additional tags"
  type        = map(string)
  default     = {}
}
