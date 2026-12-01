output "alb_security_group_id" {
  description = "ALB security group ID"
  value       = aws_security_group.alb.id
}

output "ecs_tasks_security_group_id" {
  description = "ECS tasks security group ID"
  value       = aws_security_group.ecs_tasks.id
}

output "rds_security_group_id" {
  description = "RDS security group ID"
  value       = aws_security_group.rds.id
}

output "redis_security_group_id" {
  description = "Redis security group ID"
  value       = aws_security_group.redis.id
}

output "waf_web_acl_arn" {
  description = "WAF Web ACL ARN"
  value       = var.create_waf ? aws_wafv2_web_acl.main[0].arn : ""
}

output "waf_web_acl_id" {
  description = "WAF Web ACL ID"
  value       = var.create_waf ? aws_wafv2_web_acl.main[0].id : ""
}
